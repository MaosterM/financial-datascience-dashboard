# 0005: Authenticator app codes for two-factor login

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

People reuse passwords, and passwords leak from other sites. A second factor
keeps an account closed to someone who only has the password. The project
cannot send email or text messages, and it has no client yet.

## Decision

Offer optional two-factor login with time-based codes (TOTP, RFC 6238) from
an authenticator app.

- The code generator is a few lines on top of Node's `crypto`, without a
  package. The tests check it against the examples printed in the RFC.
- The secret that the app shares with the server is stored encrypted
  (AES-256-GCM). The key, `TWO_FACTOR_KEY`, lives outside the database.
- A code works once. After 5 wrong codes an account accepts none for 15
  minutes.
- Turning it on gives 10 recovery codes for a lost phone. Each works once,
  and the database holds only their hashes.
- Turning it on or off needs the password again. Turning it on also logs out
  all other browsers.

## Options considered

| Option | For | Against |
|---|---|---|
| **Authenticator app** (chosen) | Free; works offline; many apps support it | A fake login page can still ask for the code |
| Passkeys (WebAuthn) | Cannot be tricked by a fake page | Need a client to build and test against; look at them again once it exists |
| Codes by text message | No app to install | Costs money; phone numbers can be hijacked |
| A TOTP package | Less code of our own | One more dependency, for about 30 lines that rarely change |

## Consequences

- Keep a copy of `TWO_FACTOR_KEY` somewhere safe. Without it no app code
  works; only recovery codes still do. It cannot be replaced without turning
  two-factor login off for everyone who uses it.
- Someone who loses both the phone and the recovery codes needs help: set
  `twoFactorEnabled` to `false` for them in the database.
- The server's clock has to be right to within about 30 seconds.
- A wrong code after a right password is logged as a warning, because it can
  mean that someone else knows the password.
