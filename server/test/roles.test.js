import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { signAccessToken } from '../src/auth/access-token.js';
import { requestLogger } from '../src/logger.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errors.js';
import { silentLogger, testConfig } from './helpers.js';

/** A tiny app with one admin-only route, protected like a real one would be. */
function appWithAdminRoute() {
  const app = express();
  app.use(requestLogger(silentLogger));
  app.use(cookieParser());
  app.get('/admin', requireAuth(testConfig), requireRole('admin'), (req, res) =>
    res.json({ user: req.user }),
  );
  app.use(errorHandler);
  return app;
}

async function getAdminAs(role) {
  const token = await signAccessToken({ id: 'user-1', role }, testConfig);
  return request(appWithAdminRoute())
    .get('/admin')
    .set('Cookie', `access_token=${token}`);
}

describe('requireRole', () => {
  it('lets an admin in and tells the route who it is', async () => {
    const res = await getAdminAs('admin');

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: 'user-1', role: 'admin' });
  });

  it('answers 403 to a logged-in user without the role', async () => {
    const res = await getAdminAs('user');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('forbidden');
  });

  it('answers 401, not 403, to someone who is not logged in', async () => {
    const res = await request(appWithAdminRoute()).get('/admin');

    expect(res.status).toBe(401);
  });
});
