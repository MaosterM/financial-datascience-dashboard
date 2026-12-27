import argon2 from 'argon2';
import { Router } from 'express';
import { z } from 'zod';
import { ACCESS_TOKEN_SECONDS, signAccessToken } from '../auth/access-token.js';
import { Code, Email, Password } from '../auth/fields.js';
import { findUserWithPassword } from '../auth/passwords.js';
import { endSession, refreshSession, startSession } from '../auth/sessions.js';
import { AppError } from '../errors.js';
import { notLoggedIn, requireAuth, requireCode } from '../middleware/auth.js';
import {
  codeLimiter,
  passwordLimiter,
  signUpLimiter,
} from '../middleware/rate-limit.js';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/user.js';
import { createTwoFactorRouter } from './two-factor.js';

const DUPLICATE_KEY = 11000;

const RegisterBody = z.object({
  email: Email,
  // Length only, no rules about symbols or capitals: NIST SP 800-63B-4, 3.1.1.2
  password: Password.min(15, {
    error: 'Use at least 15 characters; a few random words work well',
  }),
});

const LoginBody = z.object({
  email: Email,
  password: Password,
  code: Code.optional(),
});

/** Built per app, because every app needs its own rate-limit counts. */
export function createAuthRouter(config) {
  const router = Router();

  // Shared by every route that takes a password or a code. Otherwise each
  // route would give an attacker a fresh set of guesses.
  const limitPasswords = passwordLimiter();
  const checkCode = [codeLimiter(), requireCode(config)];

  const cookieOptions = {
    httpOnly: true, // scripts cannot read it, so an XSS bug cannot steal it
    sameSite: 'strict', // not sent with requests that other websites start
    secure: config.nodeEnv === 'production', // HTTPS only
  };

  /** Set the cookies of a login. An access token always, a refresh token if new. */
  async function setLoginCookies(res, user, { token, expiresAt }) {
    res.cookie('access_token', await signAccessToken(user, config), {
      ...cookieOptions,
      maxAge: ACCESS_TOKEN_SECONDS * 1000,
    });
    if (token) {
      res.cookie('refresh_token', token, {
        ...cookieOptions,
        path: '/auth', // the only routes that need it
        expires: expiresAt,
      });
    }
  }

  function clearLoginCookies(res) {
    res.clearCookie('access_token', cookieOptions);
    res.clearCookie('refresh_token', { ...cookieOptions, path: '/auth' });
  }

  // These responses are personal, so no browser or proxy may keep a copy.
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post(
    '/register',
    signUpLimiter(),
    validateBody(RegisterBody),
    async (req, res) => {
      const { email, password } = req.body;
      const passwordHash = await argon2.hash(password);

      try {
        const user = await User.create({ email, passwordHash });
        res.status(201).json({ user });
      } catch (error) {
        // Let the unique index decide. Looking first and inserting second
        // would let two sign-ups at the same moment both succeed.
        if (error.code === DUPLICATE_KEY) {
          throw new AppError(409, 'email_taken', 'Email is already registered');
        }
        throw error;
      }
    },
  );

  router.post(
    '/login',
    limitPasswords,
    validateBody(LoginBody),
    async (req, res, next) => {
      const { email, password } = req.body;
      req.account = await findUserWithPassword({ email }, password);
      if (!req.account) {
        // Do not say which of the two is wrong.
        throw new AppError(
          401,
          'wrong_credentials',
          'Email or password is incorrect',
        );
      }

      next();
    },
    checkCode,
    async (req, res) => {
      const user = req.account;
      await endSession(req.cookies.refresh_token);
      await setLoginCookies(res, user, await startSession(user));
      res.json({ user });
    },
  );

  router.post('/refresh', async (req, res) => {
    const session = await refreshSession(req.cookies.refresh_token, req.log);
    const user = session && (await User.findById(session.user));
    if (!user) {
      clearLoginCookies(res);
      throw notLoggedIn();
    }

    await setLoginCookies(res, user, session);
    res.json({ user });
  });

  router.get('/me', requireAuth(config), async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) throw notLoggedIn();

    res.json({ user });
  });

  router.post('/logout', async (req, res) => {
    await endSession(req.cookies.refresh_token);
    clearLoginCookies(res);
    res.sendStatus(204);
  });

  router.use(
    '/2fa',
    requireAuth(config),
    createTwoFactorRouter(config, { limitPasswords, checkCode }),
  );

  return router;
}
