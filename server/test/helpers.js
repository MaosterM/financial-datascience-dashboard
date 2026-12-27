import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import pino from 'pino';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { connectDb, disconnectDb } from '../src/db.js';

/** A logger that writes nothing, so test output stays readable. */
export const silentLogger = pino({ level: 'silent' });

/** A logger that keeps each log line in memory so tests can read it. */
export function memoryLogger() {
  const lines = [];
  const logger = pino(
    { level: 'warn' },
    { write: (line) => lines.push(JSON.parse(line)) },
  );
  return { logger, lines };
}

/** Test settings go through the same validation as the real ones. */
export const testConfig = loadConfig({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://not-used-by-the-app',
  JWT_SECRET: 'only-for-tests-and-long-enough-to-pass',
});

/** A new app has new rate-limit counts, so build one per test that needs it. */
export function buildApp(settings, logger = silentLogger) {
  return createApp({ config: { ...testConfig, ...settings }, logger });
}

/** The cookies a response sets, as { name: 'name=value' }. */
export function cookiesFrom(res) {
  const headers = res.headers['set-cookie'] ?? [];
  return Object.fromEntries(
    headers.map((header) => {
      const [pair] = header.split(';');
      return [pair.split('=')[0], pair];
    }),
  );
}

/** The address of a new, empty database. All tests share one MongoDB. */
export function newDatabaseUri() {
  return process.env.TEST_MONGODB_URI + randomUUID();
}

/** Give the tests in this describe block a database, emptied after each. */
export function useTestDb() {
  beforeAll(() => connectDb(newDatabaseUri()));

  // Delete documents rather than the database, which would drop the indexes.
  afterEach(() =>
    Promise.all(
      Object.values(mongoose.models).map((model) => model.deleteMany()),
    ),
  );

  afterAll(() => disconnectDb());
}
