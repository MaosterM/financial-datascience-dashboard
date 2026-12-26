import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { connectDb, disconnectDb } from './db.js';
import { createLogger } from './logger.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(error.message);
  console.error('Copy .env.example to .env in the repo root and fill it in.');
  process.exit(1);
}

const logger = createLogger(config);

try {
  await connectDb(config.mongodbUri);
  logger.info('Connected to MongoDB');
} catch (error) {
  logger.fatal(`Could not connect to MongoDB: ${error.message}`);
  process.exit(1);
}

const app = createApp({ config, logger });

const server = app.listen(config.port, () => {
  logger.info(`Server listening on http://localhost:${config.port}`);
});

function shutdown(signal) {
  logger.info(`${signal} received, shutting down`);
  server.close(async () => {
    await disconnectDb();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
