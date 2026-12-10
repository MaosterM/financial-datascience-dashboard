import express from 'express';
import pino from 'pino';
import request from 'supertest';
import { AppError } from '../src/errors.js';
import { requestLogger } from '../src/logger.js';
import { errorHandler, notFound } from '../src/middleware/errors.js';
import { buildApp } from './helpers.js';

/** A logger that keeps each log line in memory so tests can read it. */
function memoryLogger() {
  const lines = [];
  const logger = pino(
    { level: 'error' },
    { write: (line) => lines.push(JSON.parse(line)) },
  );
  return { logger, lines };
}

/** A tiny app with routes that fail on purpose, wired like the real one. */
function appWithFailingRoutes(logger) {
  const app = express();
  app.use(requestLogger(logger));
  app.get('/expected', () => {
    throw new AppError(409, 'email_taken', 'Email is already registered', {
      field: 'email',
    });
  });
  app.get('/bug', () => {
    throw new Error('database password is hunter2');
  });
  app.get('/async-bug', async () => {
    await Promise.resolve();
    throw new Error('failed after await');
  });
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

describe('unknown routes', () => {
  it('respond 404 with a JSON error and the request id', async () => {
    const res = await request(buildApp()).get('/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });
});

describe('request ids', () => {
  it('are different for every request', async () => {
    const app = buildApp();
    const first = await request(app).get('/does-not-exist');
    const second = await request(app).get('/does-not-exist');

    expect(first.headers['x-request-id']).not.toBe(
      second.headers['x-request-id'],
    );
  });
});

describe('malformed JSON bodies', () => {
  it('are rejected with 400 invalid_json', async () => {
    const res = await request(buildApp())
      .post('/health')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_json');
  });
});

describe('errorHandler', () => {
  it('sends an AppError with its own status, code, message and details', async () => {
    const { logger } = memoryLogger();
    const res = await request(appWithFailingRoutes(logger)).get('/expected');

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'email_taken',
      message: 'Email is already registered',
      details: { field: 'email' },
    });
  });

  it('hides the details of an unexpected error from the client', async () => {
    const { logger } = memoryLogger();
    const res = await request(appWithFailingRoutes(logger)).get('/bug');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('internal_error');
    expect(res.body.error.message).toBe('Something went wrong');
    expect(res.text).not.toContain('hunter2');
    expect(res.text).not.toContain('at ');
  });

  it('logs the unexpected error in full, with the request id', async () => {
    const { logger, lines } = memoryLogger();
    const res = await request(appWithFailingRoutes(logger)).get('/bug');

    const logged = lines.find((line) => line.msg === 'Unhandled error');
    expect(logged.err.message).toBe('database password is hunter2');
    expect(logged.err.stack).toContain('Error');
    expect(logged.req.id).toBe(res.body.error.requestId);
  });

  it('catches errors thrown after an await in async handlers', async () => {
    const { logger } = memoryLogger();
    const res = await request(appWithFailingRoutes(logger)).get('/async-bug');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('internal_error');
  });
});
