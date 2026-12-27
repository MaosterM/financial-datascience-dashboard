import request from 'supertest';
import { buildApp, testConfig } from './helpers.js';

const { clientOrigin } = testConfig;

describe('security headers', () => {
  it('forbid loading or framing anything, because the API only sends JSON', async () => {
    const res = await request(buildApp()).get('/health');

    expect(res.headers['content-security-policy']).toBe(
      "default-src 'none';frame-ancestors 'none'",
    );
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toMatch(/^max-age=\d+/);
  });

  it('are also set on error responses', async () => {
    const res = await request(buildApp()).get('/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('do not reveal that the server runs Express', async () => {
    const res = await request(buildApp()).get('/health');

    expect(res.headers).not.toHaveProperty('x-powered-by');
  });
});

describe('CORS', () => {
  it('lets the client read responses and send cookies', async () => {
    const res = await request(buildApp())
      .get('/health')
      .set('Origin', clientOrigin);

    expect(res.headers['access-control-allow-origin']).toBe(clientOrigin);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('approves the preflight a browser sends before a JSON POST', async () => {
    const res = await request(buildApp())
      .options('/does-not-exist')
      .set('Origin', clientOrigin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-headers']).toBe('content-type');
  });

  it('gives no permission to any other origin', async () => {
    const res = await request(buildApp())
      .get('/health')
      .set('Origin', 'https://evil.example');

    expect(res.headers).not.toHaveProperty('access-control-allow-origin');
  });
});

describe('requests from other websites', () => {
  it('cannot change anything, even though CORS alone would let them arrive', async () => {
    const res = await request(buildApp())
      .post('/does-not-exist')
      .set('Origin', 'https://evil.example');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('origin_not_allowed');
  });
});

describe('the general rate limit', () => {
  let server;

  beforeAll(() => {
    server = buildApp().listen(0);
  });

  afterAll(() => new Promise((resolve) => server.close(resolve)));

  it('answers 429 in the usual error shape after 300 requests in a minute', async () => {
    for (let sent = 0; sent < 300; sent += 50) {
      await Promise.all(
        Array.from({ length: 50 }, () => request(server).get('/nothing-here')),
      );
    }

    const res = await request(server).get('/nothing-here');

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('too_many_requests');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('never applies to /health, so a monitor is not locked out', async () => {
    const res = await request(server).get('/health');

    expect(res.status).not.toBe(429);
  });
});
