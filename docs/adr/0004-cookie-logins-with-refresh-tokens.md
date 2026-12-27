# 0004: Cookie logins with a short JWT and a rotating refresh token

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

After logging in, the browser must prove who it is on every request. The
client will be a single-page Angular app, which other scripts could attack
from inside the page (XSS) and other websites from outside (CSRF). A login
should last for weeks, yet it must be possible to end one at once.

## Decision

A login sets two cookies. Both are `httpOnly` and `SameSite=Strict`, and need
HTTPS in production.

- **Access token:** a JWT signed with `JWT_SECRET`, valid for 15 minutes. It
  is checked without asking the database.
- **Refresh token:** a random value, valid for 30 days after logging in. The
  database stores a hash of it in a `sessions` document. `POST /auth/refresh`
  swaps it for a new pair. Refreshing does not move the 30-day limit, the
  longest that NIST SP 800-63B-4 recommends.

Each refresh token works once. If an old one comes back, someone has a copy,
so the whole session ends (RFC 9700, section 4.14.2). There is one exception:
for 10 seconds, the previous token still gets a new access token, because two
tabs can refresh at the same moment.

Against CSRF, requests that change something are also refused when their
`Origin` header names another website.

## Options considered

| Option | For | Against |
|---|---|---|
| **JWT and refresh token in cookies** (chosen) | Fast checks; a login can be ended; scripts cannot read it | Two tokens to handle; the client must refresh |
| One session id in a cookie | Simplest; ends at once | A database lookup on every request |
| JWT in `localStorage` | No CSRF risk | Any XSS bug can steal the login |
| One long-lived JWT | No database at all | Cannot be ended before it expires |

## Consequences

- Logging out ends the session at once, but an access token that was copied
  before keeps working until its 15 minutes are over. The same goes for a
  changed role.
- Changing `JWT_SECRET` ends no sessions: browsers get a new access token at
  their next refresh.
- `SameSite=Strict` works when the client and the API share a site, such as
  `app.example.com` and `api.example.com`, or two ports on localhost. Hosting
  them on unrelated domains would need another approach.
- If the answer to a refresh gets lost on the way, the browser still holds
  the old token, and the user has to log in again later.
