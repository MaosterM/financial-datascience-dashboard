import express from 'express';
import pino from 'pino';
import request from 'supertest';
import { requestLogger } from '../src/logger.js';
import { errorHandler } from '../src/middleware/errors.js';
import { rejectForeignOrigins } from '../src/middleware/origin.js';

const CLIENT = 'https://app.example.com';

/** A tiny app with one route that changes something, and a count of its runs. */
function appWithTransfers() {
  const app = express();
  let transfers = 0;
  app.use(requestLogger(pino({ level: 'silent' })));
  app.use(rejectForeignOrigins(CLIENT));
  app.get('/transfers', (req, res) => res.json({ transfers }));
  app.post('/transfers', (req, res) => {
    transfers += 1;
    res.status(201).json({ transfers });
  });
  app.use(errorHandler);
  return { app, count: () => transfers };
}

describe('rejectForeignOrigins', () => {
  it('stops a POST from another website before the route runs', async () => {
    const { app, count } = appWithTransfers();
    const res = await request(app)
      .post('/transfers')
      .set('Origin', 'https://evil.example');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('origin_not_allowed');
    expect(count()).toBe(0);
  });

  it.each([
    ['a look-alike domain', 'https://app.example.com.evil.example'],
    ['the same host over plain HTTP', 'http://app.example.com'],
    ['a sandboxed page, which sends the word null', 'null'],
  ])('stops a POST from %s', async (_, origin) => {
    const { app, count } = appWithTransfers();
    const res = await request(app).post('/transfers').set('Origin', origin);

    expect(res.status).toBe(403);
    expect(count()).toBe(0);
  });

  it('lets the client POST', async () => {
    const { app } = appWithTransfers();
    const res = await request(app).post('/transfers').set('Origin', CLIENT);

    expect(res.status).toBe(201);
  });

  it('lets other websites GET, because reading changes nothing', async () => {
    const { app } = appWithTransfers();
    const res = await request(app)
      .get('/transfers')
      .set('Origin', 'https://evil.example');

    expect(res.status).toBe(200);
  });

  it('lets a request without an Origin header through, such as curl', async () => {
    const { app } = appWithTransfers();
    const res = await request(app).post('/transfers');

    expect(res.status).toBe(201);
  });
});
