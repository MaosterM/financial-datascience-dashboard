import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

// AES-256-GCM. Its tag makes decrypting fail if the text was changed.
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

/** Encrypt bytes to text: a random start value, the tag, then the data. */
export function encrypt(bytes, key) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const data = Buffer.concat([cipher.update(bytes), cipher.final()]);

  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

/** Get the bytes back. Throws if the key is wrong or the text was changed. */
export function decrypt(text, key) {
  const bytes = Buffer.from(text, 'base64');
  const iv = bytes.subarray(0, IV_BYTES);
  const tag = bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const data = bytes.subarray(IV_BYTES + TAG_BYTES);

  const decipher = createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_BYTES,
  }).setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}
