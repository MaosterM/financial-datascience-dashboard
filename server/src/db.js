import mongoose from 'mongoose';

// Wrap any `$`-operator smuggled into a query filter in `$eq`, so
// { email: { $ne: null } } from a request body is treated as a literal value.
mongoose.set('sanitizeFilter', true);

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export async function disconnectDb() {
  await mongoose.disconnect();
}

export function isDbConnected() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}
