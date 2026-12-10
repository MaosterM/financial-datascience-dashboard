# 0002: MongoDB Atlas for development, mongodb-memory-server for tests

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The server stores its data in MongoDB. The original plan ran MongoDB in
Docker on the development PC, but the Docker Desktop engine does not start
on that machine. Tests must run without any account or secret, both locally
and in GitHub Actions.

## Decision

- **Development:** a free MongoDB Atlas cluster. Its connection string lives
  only in the developer's own `.env`.
- **Tests:** `mongodb-memory-server`, which starts a real, temporary MongoDB
  process for each test run and deletes it afterwards.

## Options considered

| Option | For | Against |
|---|---|---|
| **Atlas + memory server** (chosen) | Nothing to install; tests need no secrets; same in CI | Development needs internet; free tier limits |
| Docker on the development PC | Matches the planned Docker Compose set-up | The Docker engine does not start on that PC |
| Mocking the database in tests | Fast, no binary download | Hides real query and connection mistakes |

## Consequences

- The free Atlas cluster allows 512 MB of storage and about 100 operations a
  second (as of December 2026). The candle cache planned for Phase 4 may
  outgrow it; revisit this decision then.
- `npm install` downloads a MongoDB binary of a few hundred MB for the tests.
- Docker Compose is revisited in Phase 11, for deployment.
