import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { User } from '../models/user.js';

const decoyHash = argon2.hash(randomBytes(32));

/**
 * Find a user and check their password. Returns null if either is wrong.
 *
 * An unknown user costs as much time as a wrong password, because the decoy
 * is checked instead. Otherwise the faster answer would reveal which emails
 * have an account.
 */
export async function findUserWithPassword(filter, password) {
  const user = await User.findOne(filter).select('+passwordHash +twoFactor');
  const hash = user?.passwordHash ?? (await decoyHash);

  return (await argon2.verify(hash, password)) ? user : null;
}
