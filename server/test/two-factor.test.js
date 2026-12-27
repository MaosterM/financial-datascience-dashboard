import mongoose from 'mongoose';
import request from 'supertest';
import { codeAt } from '../src/auth/totp.js';
import { User } from '../src/models/user.js';
import {
  buildApp,
  cookiesFrom,
  fromBase32,
  memoryLogger,
  useTestDb,
} from './helpers.js';

const alice = {
  email: 'alice@example.com',
  password: 'correct horse battery staple',
};
const bob = { ...alice, email: 'bob@example.com' };

useTestDb();

let app;
/** Alice's browser. It is logged in and keeps its cookies. */
let browser;
beforeEach(async () => {
  app = buildApp();
  browser = request.agent(app);
  await browser.post('/auth/register').send(alice).expect(201);
  await browser.post('/auth/login').send(alice).expect(200);
});

const logIn = (extra) =>
  request(app)
    .post('/auth/login')
    .send({ ...alice, ...extra });
const setUp = async () => {
  const res = await browser
    .post('/auth/2fa/setup')
    .send({ password: alice.password })
    .expect(200);
  const secret = fromBase32(res.body.secret);
  const codeIn = (steps) =>
    codeAt(Math.floor(Date.now() / 30_000) + steps, secret);

  // The server accepts one step early or late. So these two still work if the
  // 30 seconds roll over during a test, which the previous code would not.
  return {
    ...res.body,
    code: () => codeIn(0),
    nextCode: () => codeIn(1),
  };
};
const turnOn = async () => {
  const phone = await setUp();
  const usedCode = phone.code();
  const res = await browser
    .post('/auth/2fa/enable')
    .send({ code: usedCode })
    .expect(200);
  return { ...phone, usedCode, recoveryCodes: res.body.recoveryCodes };
};
const storedUser = () => mongoose.connection.collection('users').findOne();

describe('POST /auth/2fa/setup', () => {
  it('returns a secret as text and as a link for authenticator apps', async () => {
    const { secret, uri } = await setUp();

    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    const link = new URL(uri);
    expect(link.protocol).toBe('otpauth:');
    expect(link.host).toBe('totp');
    expect(decodeURIComponent(link.pathname)).toBe(
      '/Market Analyzer:alice@example.com',
    );
    expect(link.searchParams.get('secret')).toBe(secret);
    expect(link.searchParams.get('issuer')).toBe('Market Analyzer');
  });

  it('stores the secret encrypted', async () => {
    const bytes = fromBase32((await setUp()).secret);
    const stored = JSON.stringify(await storedUser());

    for (const encoding of ['base64', 'base64url', 'hex', 'latin1']) {
      expect(stored).not.toContain(bytes.toString(encoding));
    }
  });

  it('changes nothing about logging in until a code is confirmed', async () => {
    await setUp();

    expect((await logIn()).status).toBe(200);
  });

  it('needs a login', async () => {
    const res = await request(app).post('/auth/2fa/setup').send(alice);

    expect(res.body.error.code).toBe('not_logged_in');
  });

  it('needs the password, so an unlocked laptop is not enough', async () => {
    const res = await browser
      .post('/auth/2fa/setup')
      .send({ password: 'wrong horse battery staple' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('wrong_password');
  });

  it('works for an account from before two-factor login existed', async () => {
    await mongoose.connection
      .collection('users')
      .updateOne({}, { $unset: { twoFactorEnabled: 1 } });
    await turnOn();

    expect((await logIn()).body.error.code).toBe('code_required');
  });

  it('shares its limit on wrong passwords with the login route', async () => {
    await Promise.all(
      Array.from({ length: 10 }, () =>
        browser.post('/auth/2fa/setup').send({ password: 'wrong' }),
      ),
    );

    expect((await logIn()).status).toBe(429);
  });

  it('refuses to replace a secret that is in use', async () => {
    const phone = await turnOn();
    const res = await browser
      .post('/auth/2fa/setup')
      .send({ password: alice.password });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('two_factor_already_on');
    expect((await logIn({ code: phone.nextCode() })).status).toBe(200);
  });
});

describe('POST /auth/2fa/enable', () => {
  it('turns two-factor login on and returns 10 recovery codes', async () => {
    const { recoveryCodes } = await turnOn();
    const me = await browser.get('/auth/me').expect(200);

    expect(me.body.user.twoFactorEnabled).toBe(true);
    expect(new Set(recoveryCodes).size).toBe(10);
    for (const code of recoveryCodes) {
      expect(code).toMatch(/^([A-Z2-7]{4}-){3}[A-Z2-7]{4}$/);
    }
  });

  it('stays off after a wrong code', async () => {
    await setUp();
    const res = await browser.post('/auth/2fa/enable').send({ code: '000000' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('wrong_code');
    expect((await logIn()).status).toBe(200);
  });

  it.each([
    ['before the set-up', async () => {}],
    ['a second time', turnOn],
  ])('is refused %s', async (_, prepare) => {
    await prepare();
    const res = await browser.post('/auth/2fa/enable').send({ code: '123456' });

    expect(res.status).toBe(409);
  });

  it('gives out one set of recovery codes, even after a double click', async () => {
    const phone = await setUp();
    const code = phone.code();
    const both = await Promise.all([
      browser.post('/auth/2fa/enable').send({ code }),
      browser.post('/auth/2fa/enable').send({ code }),
    ]);

    expect(both.map((res) => res.status).sort()).toEqual([200, 409]);
    const { recoveryCodes } = both.find((res) => res.status === 200).body;
    expect((await logIn({ code: recoveryCodes[0] })).status).toBe(200);
  });

  it('logs out every other browser, but not this one', async () => {
    const { refresh_token: other } = cookiesFrom(await logIn());
    await turnOn();

    const res = await request(app).post('/auth/refresh').set('Cookie', other);
    expect(res.status).toBe(401);
    expect((await browser.post('/auth/refresh')).status).toBe(200);
  });

  it('never shows the stored secrets', async () => {
    await turnOn();
    const { body } = await browser.get('/auth/me');

    expect(Object.keys(body.user).sort()).toEqual([
      'createdAt',
      'email',
      'id',
      'role',
      'twoFactorEnabled',
    ]);
  });
});

describe('logging in with two factors', () => {
  it('asks for the code only when the password is right', async () => {
    await turnOn();
    const right = await logIn();
    const wrong = await logIn({ password: 'wrong horse battery staple' });

    expect(right.status).toBe(401);
    expect(right.body.error.code).toBe('code_required');
    expect(cookiesFrom(right)).toEqual({});
    expect(wrong.body.error.code).toBe('wrong_credentials');
  });

  it('accepts the code from the app, with or without a space', async () => {
    const phone = await turnOn();
    const code = phone.nextCode();
    const res = await logIn({ code: `${code.slice(0, 3)} ${code.slice(3)}` });

    expect(res.status).toBe(200);
    expect(cookiesFrom(res)).toHaveProperty('refresh_token');
  });

  it('accepts each code once, even when used twice at the same moment', async () => {
    const phone = await turnOn();
    const code = phone.nextCode();
    const both = await Promise.all([logIn({ code }), logIn({ code })]);

    expect(both.map((res) => res.status).sort()).toEqual([200, 401]);
    expect((await logIn({ code })).status).toBe(401);
  });

  it('refuses the code that was used to turn it on', async () => {
    const phone = await turnOn();

    expect((await logIn({ code: phone.usedCode })).status).toBe(401);
  });

  it('refuses a wrong code and logs it, because someone has the password', async () => {
    await turnOn();
    const { logger, lines } = memoryLogger();
    app = buildApp({}, logger);
    const res = await logIn({ code: '000000' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('wrong_code');
    expect(cookiesFrom(res)).toEqual({});
    expect(lines).toContainEqual(
      expect.objectContaining({
        msg: 'Right password but wrong two-factor code',
        userId: String((await storedUser())._id),
      }),
    );
  });

  it('allows 5 wrong codes per account, wherever they come from', async () => {
    const phone = await turnOn();
    app.set('trust proxy', 1); // so the header below counts as the address
    const guesses = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        logIn({ code: '000000' }).set('X-Forwarded-For', `203.0.113.${i}`),
      ),
    );

    expect(guesses.map((res) => res.status)).toEqual(Array(5).fill(401));
    expect((await logIn({ code: phone.nextCode() })).status).toBe(429);

    // Another route gives no new guesses, and other accounts are not affected.
    const elsewhere = await browser
      .post('/auth/2fa/disable')
      .send({ password: alice.password, code: phone.nextCode() });
    expect(elsewhere.status).toBe(429);
    await request(app).post('/auth/register').send(bob).expect(201);
    expect((await logIn(bob)).status).toBe(200);
  });

  it('does not count being asked for a code as a failed login', async () => {
    const phone = await turnOn();
    await Promise.all(Array.from({ length: 10 }, () => logIn()));

    expect((await logIn({ code: phone.nextCode() })).status).toBe(200);
  });
});

describe('recovery codes', () => {
  it('work once each, in any capitals and without dashes', async () => {
    const { recoveryCodes } = await turnOn();
    const typed = recoveryCodes[0].toLowerCase().replaceAll('-', '');

    expect((await logIn({ code: typed })).status).toBe(200);
    expect((await logIn({ code: recoveryCodes[0] })).status).toBe(401);
    expect((await logIn({ code: recoveryCodes[1] })).status).toBe(200);
  });

  it('work even if the server lost the key of the app secrets', async () => {
    const { recoveryCodes } = await turnOn();
    app = buildApp({ twoFactorKey: Buffer.alloc(32) });

    expect((await logIn({ code: recoveryCodes[0] })).status).toBe(200);
  });

  it('are stored as hashes', async () => {
    const { recoveryCodes } = await turnOn();
    const stored = JSON.stringify(await storedUser());

    expect(stored).not.toContain(recoveryCodes[0]);
    expect(stored).not.toContain(recoveryCodes[0].replaceAll('-', ''));
  });
});

describe('POST /auth/2fa/disable', () => {
  const turnOff = (body) => browser.post('/auth/2fa/disable').send(body);

  it('needs the password and a code, and deletes the secrets', async () => {
    const phone = await turnOn();
    const { password } = alice;

    const noCode = await turnOff({ password });
    const badCode = await turnOff({ password, code: '000000' });
    const badPassword = await turnOff({
      password: 'x',
      code: phone.nextCode(),
    });
    expect(noCode.body.error.code).toBe('code_required');
    expect(badCode.body.error.code).toBe('wrong_code');
    expect(badPassword.body.error.code).toBe('wrong_password');

    expect((await turnOff({ password, code: phone.nextCode() })).status).toBe(
      204,
    );
    expect(await storedUser()).not.toHaveProperty('twoFactor');
    expect((await logIn()).status).toBe(200);
  });

  it('works with a recovery code, for a lost phone', async () => {
    const { recoveryCodes } = await turnOn();
    const res = await turnOff({
      password: alice.password,
      code: recoveryCodes[0],
    });

    expect(res.status).toBe(204);
    expect((await User.findOne()).twoFactorEnabled).toBe(false);
  });
});
