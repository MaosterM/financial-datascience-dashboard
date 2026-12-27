import { SignJWT } from 'jose';
import request from 'supertest';
import { User } from '../src/models/user.js';
import { buildApp, cookiesFrom, testConfig, useTestDb } from './helpers.js';

const alice = {
  email: 'alice@example.com',
  password: 'correct horse battery staple',
};
const wrong = { ...alice, password: 'wrong horse battery staple' };
const stranger = { ...alice, email: 'nobody@example.com' };

useTestDb();

let app;
beforeEach(async () => {
  app = buildApp();
  await request(app).post('/auth/register').send(alice).expect(201);
});

const logIn = (body = alice) => request(app).post('/auth/login').send(body);
const cookiesOf = (res) => res.headers['set-cookie'] ?? [];

describe('POST /auth/login', () => {
  it('returns the user and sets a cookie that scripts cannot read', async () => {
    const res = await logIn();

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(alice.email);
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const [cookie] = cookiesOf(res);
    expect(cookie).toMatch(/^access_token=/);
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/; SameSite=Strict/);
    expect(cookie).toMatch(/; Max-Age=900;/);
  });

  it('sends the cookie over HTTPS only in production', async () => {
    const [cookieInTest] = cookiesOf(await logIn());
    app = buildApp({ nodeEnv: 'production' });
    const [cookieInProduction] = cookiesOf(await logIn());

    expect(cookieInTest).not.toMatch(/; Secure/);
    expect(cookieInProduction).toMatch(/; Secure/);
  });

  it('accepts the email in any capitals', async () => {
    const res = await logIn({ ...alice, email: 'Alice@EXAMPLE.com' });

    expect(res.status).toBe(200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrongPassword = await logIn(wrong);
    const unknownEmail = await logIn(stranger);

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({
        code: 'wrong_credentials',
        message: 'Email or password is incorrect',
        requestId: expect.any(String),
      });
      expect(cookiesOf(res)).toEqual([]);
    }
  });

  it('takes as long for an unknown email as for a wrong password', async () => {
    const times = { wrong: [], unknown: [] };
    for (let i = 0; i < 3; i += 1) {
      for (const [name, body] of [
        ['wrong', wrong],
        ['unknown', stranger],
      ]) {
        const start = performance.now();
        await logIn(body);
        times[name].push(performance.now() - start);
      }
    }
    const median = (values) => values.sort((a, b) => a - b)[1];

    // Without the decoy hash an unknown email answers about 20 times faster.
    expect(median(times.unknown)).toBeGreaterThan(median(times.wrong) / 2);
  });

  it('blocks an address after 10 failed logins; successful ones are free', async () => {
    expect((await logIn(alice)).status).toBe(200);

    const failures = await Promise.all(
      Array.from({ length: 10 }, () => logIn(wrong)),
    );
    expect(failures.map((res) => res.status)).toEqual(Array(10).fill(401));

    // Blocked even with the right password, or guessing would still pay off.
    expect((await logIn(alice)).status).toBe(429);
  });
});

describe('GET /auth/me', () => {
  const me = (cookie) => {
    const req = request(app).get('/auth/me');
    return cookie ? req.set('Cookie', cookie) : req;
  };
  const tokenFor = async (claims, { secret, expires = '1h' } = {}) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime(expires)
      .sign(Buffer.from(secret ?? testConfig.jwtSecret));

  it('returns the logged-in user, and is never cached', async () => {
    const browser = request.agent(app);
    await browser.post('/auth/login').send(alice);
    const res = await browser.get('/auth/me');

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(alice.email);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('answers 401 without a cookie', async () => {
    const res = await me();

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('not_logged_in');
  });

  it('answers 401 for forged, altered and expired tokens', async () => {
    const { id } = await User.findOne({ email: alice.email });
    const { access_token: real } = cookiesFrom(await logIn());
    const encode = (value) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');

    const forgeries = {
      'signed with another secret': await tokenFor(
        { sub: id, role: 'admin' },
        { secret: 'another-secret-that-is-long-enough' },
      ),
      'without a signature': `${encode({ alg: 'none' })}.${encode({ sub: id, role: 'admin' })}.`,
      expired: await tokenFor({ sub: id, role: 'user' }, { expires: '-1s' }),
      'with another payload': real
        .replace('access_token=', '')
        .replace(/\.[^.]+\./, `.${encode({ sub: id, role: 'admin' })}.`),
      'not a token at all': 'hello',
      'a JSON cookie': 'j:{"$ne":null}',
    };

    for (const [name, token] of Object.entries(forgeries)) {
      const res = await me(`access_token=${encodeURIComponent(token)}`);
      expect({ name, status: res.status }).toEqual({ name, status: 401 });
    }
  });

  it('answers 401 when the account no longer exists', async () => {
    const browser = request.agent(app);
    await browser.post('/auth/login').send(alice);
    await User.deleteOne({ email: alice.email });

    expect((await browser.get('/auth/me')).status).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('ends the login', async () => {
    const browser = request.agent(app);
    await browser.post('/auth/login').send(alice);
    expect((await browser.get('/auth/me')).status).toBe(200);

    expect((await browser.post('/auth/logout')).status).toBe(204);
    expect((await browser.get('/auth/me')).status).toBe(401);
  });

  it('succeeds when nobody is logged in', async () => {
    expect((await request(app).post('/auth/logout')).status).toBe(204);
  });
});
