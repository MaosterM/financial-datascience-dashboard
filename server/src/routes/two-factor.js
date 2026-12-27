import { Router } from 'express';
import { z } from 'zod';
import { Code, Password } from '../auth/fields.js';
import { findUserWithPassword } from '../auth/passwords.js';
import { endOtherSessions } from '../auth/sessions.js';
import { otpauthUri } from '../auth/totp.js';
import { confirmSetup, startSetup, turnOff } from '../auth/two-factor.js';
import { AppError } from '../errors.js';
import { validateBody } from '../middleware/validate.js';

const SetupBody = z.object({ password: Password });
const EnableBody = z.object({ code: Code });
const DisableBody = z.object({ password: Password, code: Code.optional() });

/** Routes to turn two-factor login on and off. All of them need a login. */
export function createTwoFactorRouter(config, { limitPasswords, checkCode }) {
  const router = Router();

  // Being logged in is not enough here: it could be an unlocked laptop.
  const checkPassword = async (req, res, next) => {
    const { password } = req.body;
    req.account = await findUserWithPassword({ _id: req.user.id }, password);
    if (!req.account) {
      throw new AppError(401, 'wrong_password', 'Password is incorrect');
    }
    next();
  };

  router.post(
    '/setup',
    limitPasswords,
    validateBody(SetupBody),
    checkPassword,
    async (req, res) => {
      const { id, email } = req.account;
      const secret = await startSetup(id, config.twoFactorKey);
      if (!secret) {
        throw new AppError(
          409,
          'two_factor_already_on',
          'Two-factor login is already on',
        );
      }

      res.json({ secret, uri: otpauthUri(email, secret) });
    },
  );

  router.post('/enable', validateBody(EnableBody), async (req, res) => {
    const { id } = req.user;
    const recoveryCodes = await confirmSetup(
      id,
      req.body.code,
      config.twoFactorKey,
    );
    if (!recoveryCodes) {
      throw new AppError(
        409,
        'two_factor_not_set_up',
        'Start the two-factor set-up first',
      );
    }

    await endOtherSessions(id, req.cookies.refresh_token);
    res.json({ recoveryCodes });
  });

  router.post(
    '/disable',
    limitPasswords,
    validateBody(DisableBody),
    checkPassword,
    checkCode,
    async (req, res) => {
      await turnOff(req.account.id);
      res.sendStatus(204);
    },
  );

  return router;
}
