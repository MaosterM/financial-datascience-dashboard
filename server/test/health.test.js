import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { buildApp } from './helpers.js';
import { connectDb, disconnectDb } from '../src/db.js';

const app = buildApp();

describe('GET /health without a database connection', () => {
  it('responds 503 with status degraded', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.database).toBe('disconnected');
  });
});

describe('GET /health with a database connection', () => {
  let mongo;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await connectDb(mongo.getUri());
  }, 60_000);

  afterAll(async () => {
    await disconnectDb();
    await mongo.stop();
  });

  it('responds 200 with JSON', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  it('reports status ok and database connected', async () => {
    const res = await request(app).get('/health');

    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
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
