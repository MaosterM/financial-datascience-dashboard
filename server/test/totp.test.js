import { codeAt, matchingStep, toBase32 } from '../src/auth/totp.js';

// The secret and the codes come from RFC 6238, appendix B. The RFC lists 8
// digits; ours are the last 6 of them.
const secret = Buffer.from('12345678901234567890');

describe('codeAt', () => {
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1111111111, '050471'],
    [1234567890, '005924'],
    [2000000000, '279037'],
    [20000000000, '353130'],
  ])('matches the RFC at %i seconds', (seconds, code) => {
    expect(codeAt(Math.floor(seconds / 30), secret)).toBe(code);
  });
});

describe('matchingStep', () => {
  const step = 1000;
  const now = step * 30 * 1000 + 15_000; // halfway through the step

  it.each([-1, 0, 1])('accepts a code from %i steps away', (offset) => {
    const code = codeAt(step + offset, secret);

    expect(matchingStep(code, secret, now)).toBe(step + offset);
  });

  it.each([-2, 2])('refuses a code from %i steps away', (offset) => {
    const code = codeAt(step + offset, secret);

    expect(matchingStep(code, secret, now)).toBeNull();
  });

  it.each(['', '00000', 'ABCDEF'])('refuses %p', (code) => {
    expect(matchingStep(code, secret, now)).toBeNull();
  });
});

describe('toBase32', () => {
  // RFC 4648, section 10, without the "=" padding that apps do not need.
  it.each([
    ['f', 'MY'],
    ['fo', 'MZXQ'],
    ['foo', 'MZXW6'],
    ['foob', 'MZXW6YQ'],
    ['fooba', 'MZXW6YTB'],
    ['foobar', 'MZXW6YTBOI'],
  ])('turns %p into %p', (text, expected) => {
    expect(toBase32(Buffer.from(text))).toBe(expected);
  });
});
