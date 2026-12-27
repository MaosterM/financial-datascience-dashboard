import { z } from 'zod';

/** The body fields that several account routes share. */
export const Email = z
  .string({ error: 'Enter a valid email address' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Enter a valid email address' }).max(254));

// NFC gives a letter such as é the same bytes on every keyboard.
export const Password = z
  .string({ error: 'Enter a password' })
  .normalize('NFC')
  .max(128, { error: 'Use at most 128 characters' });

/** A two-factor or recovery code, however the user spaced it. */
export const Code = z
  .string({ error: 'Enter a code' })
  .max(40, { error: 'Enter a code' })
  .transform((code) => code.replace(/[\s-]/g, '').toUpperCase());
