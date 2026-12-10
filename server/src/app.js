import express from 'express';
import { requestLogger } from './logger.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { healthRouter } from './routes/health.js';

/**
 * Build the Express app. It does not listen on a port, so tests can send it
 * requests in memory. Order matters: middleware runs top to bottom, and the
 * two error handlers must come after every route.
 */
export function createApp({ logger }) {
  const app = express();

  app.use(requestLogger(logger));
  app.use(express.json());

  app.use(healthRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
