import { AppError } from '../errors.js';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/**
 * Stop other websites from changing anything with a visitor's cookies (CSRF).
 *
 * CORS is not enough: it stops another site from reading our answer, but the
 * request still arrives and runs. Browsers always send an Origin header with
 * a request that changes something, and a page cannot fake it, so compare it.
 */
export function rejectForeignOrigins(clientOrigin) {
  return (req, res, next) => {
    const origin = req.get('Origin');

    // No header means no browser (curl, another server), so there are no
    // cookies to abuse. SameSite cookies cover browsers too old to send it.
    if (
      !SAFE_METHODS.includes(req.method) &&
      origin &&
      origin !== clientOrigin
    ) {
      throw new AppError(
        403,
        'origin_not_allowed',
        'Requests from this origin are not allowed',
      );
    }

    next();
  };
}
