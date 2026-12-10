import pino from 'pino';
import { createApp } from '../src/app.js';

/** A logger that writes nothing, so test output stays readable. */
export const silentLogger = pino({ level: 'silent' });

export function buildApp() {
  return createApp({ logger: silentLogger });
}
