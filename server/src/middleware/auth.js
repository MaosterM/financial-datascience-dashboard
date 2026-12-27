import { readAccessToken } from '../auth/access-token.js';
import { useCode, wrongCode } from '../auth/two-factor.js';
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

/**
 * If the account uses two-factor login, check the code in the body as well.
 * Use it after a step that checked the password and set req.account.
 */
export function requireCode(config) {
  return async (req, res, next) => {
    const { account, body } = req;
    if (!account.twoFactorEnabled) return next();

    if (!body.code) {
      throw new AppError(
        401,
        'code_required',
        'Enter the code from your authenticator app',
      );
    }
    if (!(await useCode(account, body.code, config.twoFactorKey))) {
      // Worth a look in the log: someone else may know this password.
      req.log.warn(
        { userId: account.id },
        'Right password but wrong two-factor code',
      );
      throw wrongCode();
    }
    next();
  };
}
