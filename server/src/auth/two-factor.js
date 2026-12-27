import { createHash, randomBytes } from 'node:crypto';
import { trusted } from 'mongoose';
import { AppError } from '../errors.js';
import { User } from '../models/user.js';
import { decrypt, encrypt } from './encryption.js';
import { matchingStep, toBase32 } from './totp.js';

const RECOVERY_CODES = 10;

// A fast hash is enough: 80 random bits cannot be guessed.
const hash = (code) => createHash('sha256').update(code).digest('base64url');

// "Not true" rather than "false": older accounts do not have the field.
const notEnabled = () => trusted({ $ne: true });

/** Update a user only if a condition still holds. Returns whether it did. */
async function updateIf(userId, condition, update) {
  const { matchedCount } = await User.updateOne(
    { _id: userId, ...condition },
    update,
  );
  return matchedCount === 1;
}

export function wrongCode() {
  return new AppError(
    401,
    'wrong_code',
    'The code is incorrect or has already been used',
  );
}

/**
 * Save a new secret and return it as text for an authenticator app. Logging
 * in does not change until confirmSetup. Returns null if two-factor is on.
 */
export async function startSetup(userId, key) {
  const secret = randomBytes(20);
  const saved = await updateIf(
    userId,
    { twoFactorEnabled: notEnabled() },
    { twoFactor: { secret: encrypt(secret, key) } },
  );

  return saved ? toBase32(secret) : null;
}

/**
 * Turn two-factor on once a code proves that the app has the secret. Returns
 * the recovery codes, or null if there is no set-up waiting to be confirmed.
 */
export async function confirmSetup(userId, code, key) {
  const user = await User.findById(userId).select('+twoFactor');
  const secret = user?.twoFactor?.secret;
  if (!secret || user.twoFactorEnabled) return null;

  const step = matchingStep(code, decrypt(secret, key));
  if (step === null) throw wrongCode();

  const recoveryCodes = Array.from({ length: RECOVERY_CODES }, () =>
    toBase32(randomBytes(10)),
  );
  // Of two requests at the same moment only one may win. Otherwise the codes
  // in the first answer would already be replaced by those in the second.
  const saved = await updateIf(
    userId,
    { twoFactorEnabled: notEnabled(), 'twoFactor.secret': secret },
    {
      twoFactorEnabled: true,
      'twoFactor.lastStep': step,
      'twoFactor.recoveryCodes': recoveryCodes.map(hash),
    },
  );

  return saved
    ? recoveryCodes.map((text) => text.match(/.{4}/g).join('-'))
    : null;
}

/**
 * Check a code and use it up. Both happen in one database step, so a code
 * cannot work twice, not even at the same moment.
 */
export async function useCode(user, code, key) {
  // Anything but six digits is a recovery code. Those need no key, so they
  // still work if the key of the app secrets is lost.
  if (!/^\d{6}$/.test(code)) {
    const used = { 'twoFactor.recoveryCodes': hash(code) };
    return updateIf(user.id, used, { $pull: used });
  }

  const step = matchingStep(code, decrypt(user.twoFactor.secret, key));
  if (step === null) return false;
  return updateIf(
    user.id,
    { 'twoFactor.lastStep': trusted({ $lt: step }) },
    { 'twoFactor.lastStep': step },
  );
}

/** Turn two-factor off and forget its secrets. */
export async function turnOff(userId) {
  await User.updateOne(
    { _id: userId },
    { twoFactorEnabled: false, $unset: { twoFactor: 1 } },
  );
}
