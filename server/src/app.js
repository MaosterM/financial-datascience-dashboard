import express from 'express';
import { isDbConnected } from './db.js';

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
  const database = isDbConnected() ? 'connected' : 'disconnected';
  const healthy = database === 'connected';

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    uptime: process.uptime(),
    database,
  });
});

export default app;
