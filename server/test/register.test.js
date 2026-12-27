import mongoose from 'mongoose';
import request from 'supertest';
import { buildApp, useTestDb } from './helpers.js';

const alice = {
  email: 'alice@example.com',
  password: 'correct horse battery staple',
};

describe('POST /auth/register', () => {
  useTestDb();

  let app;
  beforeEach(() => {
    app = buildApp();
  });

  const register = (body) => request(app).post('/auth/register').send(body);
  const storedUsers = () =>
    mongoose.connection.collection('users').find().toArray();

  it('creates an account and returns only its public fields', async () => {
    const res = await register(alice);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      user: {
        id: expect.any(String),
        email: 'alice@example.com',
        role: 'user',
        twoFactorEnabled: false,
        createdAt: expect.any(String),
      },
    });
  });

  it('stores an argon2id hash, never the password', async () => {
    await register(alice);

    const [user] = await storedUsers();
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    expect(JSON.stringify(user)).not.toContain(alice.password);
  });

  it('treats an email with other capitals and spaces as the same account', async () => {
    await register(alice);
    const res = await register({ ...alice, email: ' ALICE@Example.com ' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('email_taken');
    expect(await storedUsers()).toHaveLength(1);
  });

  it('lets only one of several simultaneous sign-ups win', async () => {
    const results = await Promise.all([
      register(alice),
      register(alice),
      register(alice),
    ]);

    expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409]);
    expect(await storedUsers()).toHaveLength(1);
  });

  it('ignores a role sent by the client', async () => {
    const res = await register({ ...alice, role: 'admin' });

    expect(res.body.user.role).toBe('user');
    expect((await storedUsers())[0].role).toBe('user');
  });

  it('reports every invalid field at once, under its own name', async () => {
    const res = await register({ email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('validation_failed');
    expect(res.body.error.details).toEqual({
      email: ['Enter a valid email address'],
      password: ['Use at least 15 characters; a few random words work well'],
    });
  });

  it.each([
    ['no body', undefined],
    ['a list', [alice]],
    ['a MongoDB operator as the email', { ...alice, email: { $ne: null } }],
  ])('rejects %s', async (_, body) => {
    const res = await register(body);

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('validation_failed');
    expect(await storedUsers()).toHaveLength(0);
  });

  it('refuses very long passwords, because hashing them costs time', async () => {
    const res = await register({ ...alice, password: 'x'.repeat(129) });

    expect(res.status).toBe(422);
    expect(res.body.error.details.password).toEqual([
      'Use at most 128 characters',
    ]);
  });

  it('allows 10 sign-ups per address in 15 minutes', async () => {
    const first10 = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        register({ ...alice, email: `user${i}@example.com` }),
      ),
    );
    expect(first10.map((res) => res.status)).toEqual(Array(10).fill(201));

    const res = await register({ ...alice, email: 'one-more@example.com' });
    expect(res.status).toBe(429);
  });
});
