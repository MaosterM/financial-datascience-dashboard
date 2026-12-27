import { randomBytes } from 'node:crypto';
import { decrypt, encrypt } from '../src/auth/encryption.js';

const key = randomBytes(32);
const secret = Buffer.from('a two-factor secret');

describe('encrypt and decrypt', () => {
  it('give the original back', () => {
    expect(decrypt(encrypt(secret, key), key)).toEqual(secret);
  });

  it('never produce the same text twice, even for the same secret', () => {
    expect(encrypt(secret, key)).not.toBe(encrypt(secret, key));
  });

  it('refuse another key', () => {
    expect(() => decrypt(encrypt(secret, key), randomBytes(32))).toThrow();
  });

  it('refuse text that was changed, wherever the change is', () => {
    const bytes = Buffer.from(encrypt(secret, key), 'base64');

    for (let i = 0; i < bytes.length; i += 1) {
      const changed = Buffer.from(bytes);
      changed[i] ^= 1;
      expect(() => decrypt(changed.toString('base64'), key)).toThrow();
    }
  });
});
