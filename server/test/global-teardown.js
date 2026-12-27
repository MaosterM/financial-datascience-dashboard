export default async function globalTeardown() {
  await globalThis.mongo.stop();
}
