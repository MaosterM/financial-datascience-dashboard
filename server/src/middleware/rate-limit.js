import { rateLimit } from 'express-rate-limit';
import { AppError } from '../errors.js';

// shortcut: counts live in this process's memory and use the address that
// connects. Move them to Redis before running more than one server. Set "trust
// proxy" before putting a proxy in front, or all visitors share one count.
function limiter(options) {
  return rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(req, res, next) {
      next(
        new AppError(
          429,
          'too_many_requests',
          'Too many requests, try again later',
        ),
      );
    },
    ...options,
  });
}

/** For every route: far above normal use, low enough to blunt a flood. */
export function generalLimiter() {
  return limiter({ windowMs: 60 * 1000, limit: 300 });
}

/** Hashing a password is slow on purpose, so new accounts are rationed. */
export function signUpLimiter() {
  return limiter({ windowMs: 15 * 60 * 1000, limit: 10 });
}

/** Slow down password guessing. Only wrong passwords count. */
export function passwordLimiter() {
  return limiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    // Set once the password is right, even if a code is still missing.
    requestWasSuccessful: (req) => Boolean(req.account),
  });
}

/**
 * Slow down guessing two-factor codes. This one counts per account, because
 * a million codes can be tried from many addresses. It cannot be used to lock
 * a stranger out: only someone with the right password gets this far.
 */
export function codeLimiter() {
  return limiter({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => req.account.id,
    skip: (req) => !req.account.twoFactorEnabled || !req.body.code,
  });
}
