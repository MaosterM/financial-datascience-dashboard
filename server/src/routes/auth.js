import argon2 from 'argon2';
import { Router } from 'express';
import { z } from 'zod';
import { Email, Password } from '../auth/fields.js';
import { AppError } from '../errors.js';
import { signUpLimiter } from '../middleware/rate-limit.js';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/user.js';

const DUPLICATE_KEY = 11000;

const RegisterBody = z.object({
  email: Email,
  // Length only, no rules about symbols or capitals: NIST SP 800-63B-4, 3.1.1.2
  password: Password.min(15, {
    error: 'Use at least 15 characters; a few random words work well',
  }),
});

/** Built per app, because every app needs its own rate-limit counts. */
export function createAuthRouter() {
  const router = Router();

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

  return router;
}
