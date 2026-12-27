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

/** Slow down password guessing. Only failed attempts count. */
export function passwordLimiter() {
  return limiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
  });
}
