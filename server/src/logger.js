import { randomUUID } from 'node:crypto';
import pino from 'pino';
import { pinoHttp } from 'pino-http';

/**
 * One logger for the whole server. Logs are JSON lines, one event per line,
 * so a log service can search them. In development they are made readable
 * with pino-pretty instead.
 */
export function createLogger({ nodeEnv, logLevel }) {
  return pino({
    level: logLevel,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
      ],
      censor: '[redacted]',
    },
    ...(nodeEnv === 'development' && {
      transport: { target: 'pino-pretty' },
    }),
  });
}

/**
 * Middleware that gives every request an id, logs one line when the response
 * finishes, and exposes `req.log` so handlers log with that id attached.
 */
export function requestLogger(logger) {
  return pinoHttp({
    logger,
    genReqId(req, res) {
      const id = randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
  });
}
