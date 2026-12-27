import mongoose from 'mongoose';

// Wrap any `$`-operator smuggled into a query filter in `$eq`, so
// { email: { $ne: null } } from a request body is treated as a literal value.
mongoose.set('sanitizeFilter', true);

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });

  // Wait for the indexes. Until the unique one on email exists, two accounts
  // could be created with the same address.
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init()),
  );
}

export async function disconnectDb() {
  await mongoose.disconnect();
}

export function isDbConnected() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}
