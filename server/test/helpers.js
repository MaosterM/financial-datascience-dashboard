import pino from 'pino';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

/** A logger that writes nothing, so test output stays readable. */
export const silentLogger = pino({ level: 'silent' });

/** Test settings go through the same validation as the real ones. */
export const testConfig = loadConfig({
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://not-used-by-the-app',
});

export function buildApp() {
  return createApp({ config: testConfig, logger: silentLogger });
}
