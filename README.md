# Fallibull

[![CI](https://github.com/MaosterM/financial-datascience-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/MaosterM/financial-datascience-dashboard/actions/workflows/ci.yml)

A full-stack market analyzer for stocks, FX and crypto, with probabilistic
FX forecasts that are evaluated honestly against a random-walk baseline.

The name joins *fallible* and *bull*: every forecast can be wrong, and the
app will show when pure chance would have done better.

## Status

This project is being rebuilt from scratch. Phases 1 and 2 are complete: the
server lets people create an account, log in, stay logged in and turn on
two-factor login. **Phase 3 (the Angular client) is in progress:** so far the
client has its navigation, a light and a dark theme, and a page for each
planned area that says when it comes. Automated tests run on every pull
request.

Changing or resetting a password is not possible yet, and there is no ML
service.

## Planned stack

Built so far: the Node.js and Express server, connected to MongoDB with
Mongoose, and the start of the Angular client. Everything else is planned.

- **Client:** Angular, TypeScript, RxJS, lightweight-charts, D3
- **Server:** Node.js, Express, MongoDB with Mongoose, WebSockets
- **ML service:** Python, FastAPI, pandas, statsmodels, scikit-learn
- **Tooling:** Docker Compose, GitHub Actions

## Repository layout

| Path | Purpose |
|---|---|
| `client/` | Angular client: navigation, themes and a page for each planned area |
| `server/` | Express server: health check and accounts |
| `ml/` | FastAPI service for models and backtests (planned, empty) |
| `.env.example` | The environment variables the server needs, with placeholder values |
| `.github/workflows/ci.yml` | Lint, format check and tests for the client and the server on every pull request |
| `docs/adr/` | [Decision records](docs/adr/README.md): why the project is built the way it is |

## Getting started

You need Node.js 24.15 or later and a MongoDB database. The free tier of
[MongoDB Atlas](https://www.mongodb.com/atlas) is enough for development.

```bash
git clone https://github.com/MaosterM/financial-datascience-dashboard.git
cd financial-datascience-dashboard
cp .env.example .env
```

### Set up the database

1. Create a free Atlas account and a **Free** cluster.
2. Under **Database Access**, add a database user with a password.
3. Under **Network Access**, add your current IP address.
4. Under **Connect → Drivers**, copy the connection string.
5. In `.env`, set `MONGODB_URI` to that string. Replace `<db_password>`
   with the user's password, and add the database name `market-analyzer`
   before the `?`:

   ```text
   mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/market-analyzer?retryWrites=true&w=majority
   ```

### Set the secrets

Run this command twice, and put the results in `.env`:

```bash
node -p "require('crypto').randomBytes(32).toString('hex')"
```

- `JWT_SECRET` signs the login cookies.
- `TWO_FACTOR_KEY` encrypts the two-factor secrets in the database. Keep a
  copy: if it is lost, codes from authenticator apps stop working.

`.env` holds your secrets. It is ignored by git: never commit it.

### Run the server

```bash
cd server
npm install
npm run dev
```

The server reads `../.env`, connects to MongoDB, then listens on port 3000.
Check it from a second terminal:

```bash
curl http://localhost:3000/health
```

It returns `200` with `"database":"connected"`. If the database connection
drops, it returns `503` with `"status":"degraded"`.

In Windows PowerShell, use `curl.exe` instead. There, `curl` is an alias
for `Invoke-WebRequest` and shows a security prompt.

To use another port, change `PORT` in `.env`.

### Run the client

In another terminal:

```bash
cd client
npm install
npm start
```

Open <http://localhost:4200>. The page reloads by itself when a file changes.
The client does not talk to the server yet.

## API

Requests and responses are JSON.

| Route | What it does |
|---|---|
| `GET /health` | Report whether the server and its database are up |
| `POST /auth/register` | Create an account from an `email` and a `password` of 15 to 128 characters |
| `POST /auth/login` | Log in with `email`, `password` and, with two-factor login, `code`; sets the login cookies |
| `POST /auth/refresh` | Get new login cookies; call it when another route answers `401 not_logged_in` |
| `POST /auth/logout` | Log out: end the session and remove the cookies |
| `GET /auth/me` | The logged-in user, or `401 not_logged_in` |
| `POST /auth/2fa/setup` | Get a secret for an authenticator app; needs the `password` |
| `POST /auth/2fa/enable` | Turn on two-factor login with a first `code`; returns 10 recovery codes, once |
| `POST /auth/2fa/disable` | Turn it off; needs the `password` and a `code` |

A `401` from login means one of three things, told apart by `error.code`:
`wrong_credentials`, `code_required` (ask for the two-factor code and send
everything again) or `wrong_code`. A recovery code can take the place of a
`code` at login and to turn two-factor login off.

Every account has a role, `user` or `admin`. No route needs `admin` yet, and
the API cannot change a role: edit it in the database.

## Development

The server and the client are separate npm projects. These commands work in
both `server/` and `client/`:

| Command | What it does |
|---|---|
| `npm run format` | Rewrite files in Prettier's style |
| `npm run format:check` | Report off-style files without changing them |
| `npm run lint` | Report likely mistakes, such as unused variables |
| `npm test` | Run the automated tests once |

### Server

`npm run dev` starts the server in watch mode, `npm start` without it.

Tests live in `server/test/` and run with Jest and Supertest. They import the
Express app directly and send it requests in memory, so no server needs to be
running. Database tests start a temporary MongoDB with
`mongodb-memory-server`, so they need no Atlas account. `npm install`
downloads that MongoDB binary once.

Jest prints an `ExperimentalWarning` about VM Modules on every run: that is
Node's support for ES modules in Jest, and it is expected.

### Client

`npm start` starts Angular's development server, and `npm run build` writes
the finished site to `client/dist/`.

Tests sit next to the code they test, in files that end in `.spec.ts`. They
run with [Vitest](https://vitest.dev) in Node, on a simulated page (jsdom).
`npx ng test` keeps running and repeats them after every change.

`client/src/styles.css` holds the colours of both themes and the sizes that
pages share ([why](docs/adr/0006-own-css-with-design-tokens.md)).
`client/src/app/areas/areas.ts` lists the areas that are still to come: the
navigation, the overview and their pages all follow from it.

### Logs and errors

The server logs with [pino](https://getpino.io): readable lines in
development, one JSON object per line otherwise. Set `LOG_LEVEL` in `.env` to
see more (`debug`) or less (`warn`). Cookie and authorization headers are
always replaced with `[redacted]`.

Every response has an `X-Request-Id` header. Errors use one shape:

```json
{ "error": { "code": "not_found", "message": "Route not found", "requestId": "…" } }
```

Unexpected errors return `500` with a generic message; the full error is only
in the server log, under the same request id.

### Security

- **Headers:** [helmet](https://helmet.js.org) sets them on every
  response, including errors.
- **One client:** in a browser, only the site at `CLIENT_ORIGIN` can read
  responses (CORS) or send requests that change something. Other websites get
  `403 origin_not_allowed`. Tools such as curl send no `Origin` header and
  are not affected.
- **Passwords:** stored as Argon2id hashes
  ([why](docs/adr/0003-argon2id-for-passwords.md)).
- **Logins:** scripts cannot read the login cookies, and browsers do not send
  them with requests that other websites start. A login lasts up to 30 days
  and ends early if a used refresh token comes back
  ([why](docs/adr/0004-cookie-logins-with-refresh-tokens.md)).
- **Two-factor login:** optional, with codes from an authenticator app
  ([why](docs/adr/0005-authenticator-app-codes.md)).
- **Rate limits:** 300 requests a minute per IP address. In 15 minutes, 10
  sign-ups and 10 wrong passwords per IP address, and 5 wrong two-factor
  codes per account. After that the answer is `429` with a `Retry-After`
  header. `/health` is not limited. The counts are kept in memory and use the
  address that connects, so they assume one server process without a proxy in
  front of it.

## Disclaimer

Forecasts in this project are learning tools. They are not financial
advice and not trading signals. No real money is involved.

## Legacy prototype

The original Next.js prototype used only mock data. It is archived at the
tag `legacy-nextjs`:

```bash
git checkout legacy-nextjs
```

## License

MIT. See [LICENSE](LICENSE).
