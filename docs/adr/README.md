# Architecture decision records

Each file here records one decision that shapes the project: the situation,
what we chose, the options we turned down, and what the choice costs us.
A decision record is never edited to change its meaning. If a decision is
reversed, a new record replaces it and the old one is marked as superseded.

| Number | Decision | Status |
|---|---|---|
| [0001](0001-jest-for-server-tests.md) | Jest and Supertest for server tests | Accepted |
| [0002](0002-atlas-and-memory-server.md) | MongoDB Atlas for development, mongodb-memory-server for tests | Accepted |
| [0003](0003-argon2id-for-passwords.md) | Argon2id for passwords | Accepted |
| [0004](0004-cookie-logins-with-refresh-tokens.md) | Cookie logins with a short JWT and a rotating refresh token | Accepted |
| [0005](0005-authenticator-app-codes.md) | Authenticator app codes for two-factor login | Accepted |
| [0006](0006-own-css-with-design-tokens.md) | Our own CSS with design tokens, no component library | Accepted |
