# 0001: Jest and Supertest for server tests

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The server needs automated tests that CI can run on every pull request.
The server uses ES modules (`"type": "module"`). The project brief names
Jest and Supertest for the server.

## Decision

Use Jest as the test runner and Supertest to send HTTP requests to the
Express app in memory. Run Jest through Node with the
`--experimental-vm-modules` flag so it can load ES modules.

## Options considered

| Option | For | Against |
|---|---|---|
| **Jest** (chosen) | Most widely used in Node projects; the brief names it; rich matchers | ES module support still needs an experimental Node flag; more dependencies |
| `node:test` | Built into Node, no dependencies, native ES modules | Fewer matchers and less familiar tooling |
| Vitest | Native ES modules, fast | The Angular client will use it, but the brief names Jest for the server |

## Consequences

- Every test run prints an `ExperimentalWarning` about VM Modules. It is expected.
- `npm audit` reports moderate findings inside Jest's coverage tooling. They
  are dev-only and never ship with the server.
- If the experimental flag causes failures in a future Node release, move the
  server tests to Vitest. The test files would need almost no changes.
