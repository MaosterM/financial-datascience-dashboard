import { readAccessToken } from '../auth/access-token.js';
import { AppError } from '../errors.js';

export function notLoggedIn() {
  return new AppError(401, 'not_logged_in', 'Log in to continue');
}

/** Let only logged-in users through, and put { id, role } in req.user. */
export function requireAuth(config) {
  return async (req, res, next) => {
    const user = await readAccessToken(req.cookies.access_token, config);
    if (!user) throw notLoggedIn();

    req.user = user;
    next();
  };
}

/** Let only users with this role through. Use it after requireAuth. */
export function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      throw new AppError(403, 'forbidden', 'Your account cannot do this');
    }
    next();
  };
}
