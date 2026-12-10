import { Router } from 'express';
import { isDbConnected } from '../db.js';

export const healthRouter = Router();

healthRouter.get('/health', (req, res) => {
  const database = isDbConnected() ? 'connected' : 'disconnected';
  const healthy = database === 'connected';

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    uptime: process.uptime(),
    database,
  });
});
