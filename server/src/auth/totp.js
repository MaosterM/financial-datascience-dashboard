import { createHmac } from 'node:crypto';

const STEP_MS = 30 * 1000;
const ISSUER = 'Market Analyzer';
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * The 6-digit code for one 30-second step (RFC 6238 and RFC 4226, 5.3).
 * The app and the server compute it separately, from the secret they share.
 */
export function codeAt(step, secret) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', secret).update(counter).digest();

  // The last 4 bits pick which 4 bytes become the number; drop its sign bit.
  const number = mac.readUInt32BE(mac.at(-1) & 0xf) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, '0');
}

/**
 * Return the step a code belongs to, or null if it is wrong. One step early
 * or late is fine, because clocks differ and typing takes time.
 */
export function matchingStep(code, secret, now = Date.now()) {
  const current = Math.floor(now / STEP_MS);
  const steps = [current, current - 1, current + 1];
  return steps.find((step) => codeAt(step, secret) === code) ?? null;
}

/** Turn bytes into the letters and digits that authenticator apps accept. */
export function toBase32(bytes) {
  const bits = [...bytes]
    .map((byte) => byte.toString(2).padStart(8, '0'))
    .join('');
  return bits
    .match(/.{1,5}/g)
    .map((group) => BASE32[parseInt(group.padEnd(5, '0'), 2)])
    .join('');
}

/** The link behind the QR code that an authenticator app scans. */
export function otpauthUri(email, base32Secret) {
  const label = encodeURIComponent(`${ISSUER}:${email}`);
  const issuer = encodeURIComponent(ISSUER);
  return `otpauth://totp/${label}?secret=${base32Secret}&issuer=${issuer}`;
}
