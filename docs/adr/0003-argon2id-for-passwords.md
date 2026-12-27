# 0003: Argon2id for passwords

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

Accounts need passwords, and databases leak. What we store must let the
server check a password but make guessing it from a leaked copy very slow.

## Decision

- Hash passwords with Argon2id, using the `argon2` package and its default
  settings: 64 MiB of memory, 3 passes, 4 lanes. That is the second
  recommended option in RFC 9106.
- Accept passwords of 15 to 128 characters, with no rules about symbols or
  capitals. NIST SP 800-63B-4 asks for 15 when a password can be the only
  factor, and forbids such rules.

## Options considered

| Option | For | Against |
|---|---|---|
| **Argon2id with `argon2`** (chosen) | OWASP's first choice; the salt and settings are stored inside each hash; prebuilt for Windows and Linux | A native package; needs memory for every hash |
| scrypt from `node:crypto` | Built into Node; OWASP's fallback choice | We would write the salt handling and storage format ourselves |
| bcrypt | The most widely used | Ignores everything after 72 bytes; needs little memory, so graphics cards guess faster |

## Consequences

- One hash takes about 0.1 seconds on the development PC. Node runs at most
  four at once, which peaks at about 256 MB of extra memory. On a smaller
  host, lower `memoryCost`; existing hashes keep working.
- Registering a known email answers `409 email_taken`, so a stranger can find
  out that an address has an account. Hiding that needs confirmation emails,
  and the project cannot send email yet. The sign-up limit slows down anyone
  who tries many addresses.
- Nobody checks yet that an email address belongs to the person who registers
  it. That needs confirmation emails too.
- NIST also asks for a check against passwords known from leaks. It is not
  built, because it needs an outside service or a large list.
