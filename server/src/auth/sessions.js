import { createHash, randomBytes } from 'node:crypto';
import { trusted } from 'mongoose';
import { Session } from '../models/session.js';

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const GRACE_MS = 10 * 1000;

// A refresh token is "<session id>.<secret>". The database keeps only a hash
// of the secret. A fast hash is enough: 256 random bits cannot be guessed.
const newSecret = () => randomBytes(32).toString('base64url');
const hash = (secret) =>
  createHash('sha256').update(secret).digest('base64url');
const parse = (token) => {
  // Not always text: cookie-parser turns "j:{...}" into an object.
  const [id, secret = ''] = (typeof token === 'string' ? token : '').split('.');
  return { id, secret };
};

/** Start a session and return its first refresh token. */
export async function startSession(user) {
  const secret = newSecret();
  const { id, expiresAt } = await Session.create({
    user,
    tokenHash: hash(secret),
    expiresAt: Date.now() + SESSION_MS,
  });

  return { token: `${id}.${secret}`, expiresAt };
}

/**
 * Swap a refresh token for the next one. Returns null if the session is over.
 *
 * Every token works once. If someone copied it, both they and the owner will
 * use it sooner or later. The second use shows that a copy exists but not who
 * holds it, so the whole session ends (RFC 9700, 4.14.2).
 */
export async function refreshSession(token, log) {
  const { id, secret } = parse(token);
  const next = newSecret();
  const now = Date.now();
  // trusted: sanitizeFilter would otherwise treat $gt as untrusted input.
  const active = { _id: id, expiresAt: trusted({ $gt: now }) };

  // Check and swap in one step, so only one of several requests can win.
  const swapped = await Session.findOneAndUpdate(
    { ...active, tokenHash: hash(secret) },
    { tokenHash: hash(next), previousTokenHash: hash(secret), rotatedAt: now },
  );
  if (swapped) {
    const { user, expiresAt } = swapped;
    return { user, token: `${id}.${next}`, expiresAt };
  }

  const session = await Session.findOne(active);
  if (!session) return null;

  // Two tabs can refresh at the same moment. The slower one is not a thief,
  // and needs no token: the browser already got the next one from the other.
  if (
    session.previousTokenHash === hash(secret) &&
    now - session.rotatedAt < GRACE_MS
  ) {
    return { user: session.user };
  }

  await session.deleteOne();
  log.warn(
    { userId: String(session.user) },
    'Old refresh token used: session ended',
  );
  return null;
}

/** End the session a refresh token belongs to, if there is one. */
export async function endSession(token) {
  await Session.deleteOne({ _id: parse(token).id });
}

/** End all sessions of a user except the one this refresh token belongs to. */
export async function endOtherSessions(userId, token) {
  await Session.deleteMany({
    user: userId,
    _id: trusted({ $ne: parse(token).id }),
  });
}
