import { MongoMemoryServer } from 'mongodb-memory-server';

/** Start one temporary MongoDB for the whole test run. */
export default async function globalSetup() {
  globalThis.mongo = await MongoMemoryServer.create();
  process.env.TEST_MONGODB_URI = globalThis.mongo.getUri();
}
