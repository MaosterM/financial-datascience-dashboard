import app from './app.js';
import { loadConfig } from './config.js';
import { connectDb, disconnectDb } from './db.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(error.message);
  console.error('Copy .env.example to .env in the repo root and fill it in.');
  process.exit(1);
}

try {
  await connectDb(config.mongodbUri);
  console.log('Connected to MongoDB');
} catch (error) {
  console.error(`Could not connect to MongoDB: ${error.message}`);
  process.exit(1);
}

const server = app.listen(config.port, () => {
  console.log(`Server listening on http://localhost:${config.port}`);
});

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await disconnectDb();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
