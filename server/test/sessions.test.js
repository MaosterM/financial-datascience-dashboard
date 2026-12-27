import { decodeJwt } from 'jose';
import mongoose from 'mongoose';
import request from 'supertest';
import { Session } from '../src/models/session.js';
import { User } from '../src/models/user.js';
import { buildApp, cookiesFrom, memoryLogger, useTestDb } from './helpers.js';

const alice = {
  email: 'alice@example.com',
  password: 'correct horse battery staple',
};

useTestDb();

let app;
beforeEach(async () => {
  app = buildApp();
  await request(app).post('/auth/register').send(alice).expect(201);
});

const logIn = () => request(app).post('/auth/login').send(alice).expect(200);
/** Refresh with exactly this cookie, as a thief with a copy would. */
const refresh = (cookie = '') =>
  request(app).post('/auth/refresh').set('Cookie', cookie);
/** Pretend the last refresh was this long ago. */
const pretendRefreshedAgo = (ms) =>
  Session.updateOne({}, { rotatedAt: new Date(Date.now() - ms) });

describe('logging in', () => {
  it('sets a refresh cookie that lasts 30 days and only goes to /auth', async () => {
    const res = await logIn();
    const header = res.headers['set-cookie'].find((cookie) =>
      cookie.startsWith('refresh_token='),
    );

    expect(header).toMatch(/; Path=\/auth;/);
    expect(header).toMatch(/; HttpOnly/);
    expect(header).toMatch(/; SameSite=Strict/);
    const days =
      (new Date(header.match(/Expires=([^;]+)/)[1]) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);
  });

  it('stores only a hash of the token', async () => {
    const { refresh_token: cookie } = cookiesFrom(await logIn());
    const secret = cookie.split('.')[1];
    const stored = await mongoose.connection.collection('sessions').findOne();

    expect(secret).toHaveLength(43);
    expect(JSON.stringify(stored)).not.toContain(secret);
  });

  it('ends the session this browser had before', async () => {
    const browser = request.agent(app);
    const first = cookiesFrom(await browser.post('/auth/login').send(alice));
    await browser.post('/auth/login').send(alice).expect(200);

    expect((await refresh(first.refresh_token)).status).toBe(401);
    expect(await Session.countDocuments()).toBe(1);
  });
});

describe('POST /auth/refresh', () => {
  it('keeps a user logged in after the access token is gone', async () => {
    const login = cookiesFrom(await logIn());
    const res = await refresh(login.refresh_token);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(alice.email);

    const { access_token: access, refresh_token: next } = cookiesFrom(res);
    expect(next).not.toBe(login.refresh_token);
    await request(app).get('/auth/me').set('Cookie', access).expect(200);
    await refresh(next).expect(200);
  });

  it('ends the whole session when an old token comes back', async () => {
    const { logger, lines } = memoryLogger();
    app = buildApp({}, logger);
    const stolen = cookiesFrom(await logIn()).refresh_token;
    const current = cookiesFrom(await refresh(stolen)).refresh_token;
    await pretendRefreshedAgo(11_000);

    const replay = await refresh(stolen);
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('not_logged_in');
    // The server cannot know which of the two is the thief, so both are out.
    expect((await refresh(current)).status).toBe(401);

    const { id } = await User.findOne({ email: alice.email });
    expect(lines).toContainEqual(
      expect.objectContaining({
        msg: 'Old refresh token used: session ended',
        userId: id,
      }),
    );
  });

  it('lets two tabs refresh at the same moment', async () => {
    const { refresh_token: shared } = cookiesFrom(await logIn());
    const tabs = await Promise.all([refresh(shared), refresh(shared)]);

    expect(tabs.map((res) => res.status)).toEqual([200, 200]);
    // Both get in, but only one gets the next refresh token.
    const next = tabs
      .map((res) => cookiesFrom(res).refresh_token)
      .filter(Boolean);
    expect(next).toHaveLength(1);
    expect((await refresh(next[0])).status).toBe(200);
  });

  it('does not move the 30-day limit', async () => {
    const { refresh_token: cookie } = cookiesFrom(await logIn());
    const before = await Session.findOne();
    await refresh(cookie).expect(200);
    const after = await Session.findOne();

    expect(after.expiresAt).toEqual(before.expiresAt);
  });

  it('refuses an expired session that MongoDB has not deleted yet', async () => {
    const { refresh_token: cookie } = cookiesFrom(await logIn());
    await Session.updateOne({}, { expiresAt: new Date(Date.now() - 1) });

    expect((await refresh(cookie)).status).toBe(401);
  });

  it('refuses an expired session within the grace period too', async () => {
    const { refresh_token: cookie } = cookiesFrom(await logIn());
    await refresh(cookie).expect(200);
    await Session.updateOne({}, { expiresAt: new Date(Date.now() - 1) });

    expect((await refresh(cookie)).status).toBe(401);
  });

  it('picks up a changed role', async () => {
    const { refresh_token: cookie } = cookiesFrom(await logIn());
    await User.updateOne({ email: alice.email }, { role: 'admin' });
    const res = await refresh(cookie);

    const token = cookiesFrom(res).access_token.replace('access_token=', '');
    expect(res.body.user.role).toBe('admin');
    expect(decodeJwt(token).role).toBe('admin');
  });

  it('refuses the token of a deleted account', async () => {
    const { refresh_token: cookie } = cookiesFrom(await logIn());
    await User.deleteOne({ email: alice.email });

    expect((await refresh(cookie)).status).toBe(401);
  });

  it.each([
    ['nothing', ''],
    ['an empty value', 'refresh_token='],
    ['a word', 'refresh_token=hello'],
    ['an unknown session', `refresh_token=${crypto.randomUUID()}.secret`],
    // cookie-parser turns values that start with j: into objects.
    ['a JSON cookie', `refresh_token=${encodeURIComponent('j:{"$ne":null}')}`],
    [
      'a JSON cookie that cannot become text',
      `refresh_token=${encodeURIComponent('j:{"toString":1}')}`,
    ],
  ])('answers 401 to %s', async (_, cookie) => {
    expect((await refresh(cookie)).status).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('makes the refresh token useless, even for someone who copied it', async () => {
    const browser = request.agent(app);
    const { refresh_token: copied } = cookiesFrom(
      await browser.post('/auth/login').send(alice),
    );
    const res = await browser.post('/auth/logout').expect(204);

    expect(cookiesFrom(res)).toEqual({
      access_token: 'access_token=',
      refresh_token: 'refresh_token=',
    });
    expect((await refresh(copied)).status).toBe(401);
  });
});

describe('stored sessions', () => {
  it('are deleted by MongoDB once they expire', async () => {
    const indexes = await mongoose.connection.collection('sessions').indexes();

    expect(indexes).toContainEqual(
      expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
    );
  });
});
