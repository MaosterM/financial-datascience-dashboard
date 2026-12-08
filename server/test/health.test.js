import request from 'supertest';
import app from '../src/app.js';

describe('GET /health', () => {
  it('responds 200 with JSON', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  it('reports status ok', async () => {
    const res = await request(app).get('/health');

    expect(res.body.status).toBe('ok');
  });

  it('reports process uptime in seconds as a non-negative number', async () => {
    const res = await request(app).get('/health');

    expect(typeof res.body.uptime).toBe('number');
    expect(res.body.uptime).toBeGreaterThanOrEqual(0);
  });
});

describe('unknown routes', () => {
  it('respond 404', async () => {
    const res = await request(app).get('/does-not-exist');

    expect(res.status).toBe(404);
  });
});
