import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { requestLogger } from './logger.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { rejectForeignOrigins } from './middleware/origin.js';
import { generalLimiter } from './middleware/rate-limit.js';
import { createAuthRouter } from './routes/auth.js';
import { healthRouter } from './routes/health.js';

/**
 * Build the Express app. It does not listen on a port, so tests can send it
 * requests in memory. Order matters: middleware runs top to bottom, and the
 * two error handlers must come after every route.
 */
export function createApp({ config, logger }) {
  const app = express();

  app.use(requestLogger(logger));
  app.use(
    helmet({
      // This API only sends JSON, so a browser never needs to load or frame
      // anything from it.
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
    }),
  );
  app.use(cors({ origin: [config.clientOrigin], credentials: true }));

  // Before the rate limit, so an uptime monitor is never locked out.
  app.use(healthRouter);

  app.use(generalLimiter());
  app.use(rejectForeignOrigins(config.clientOrigin));
  app.use(express.json());
  app.use(cookieParser());

  app.use('/auth', createAuthRouter(config));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
