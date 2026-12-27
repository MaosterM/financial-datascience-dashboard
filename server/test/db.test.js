import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../src/db.js';
import '../src/models/user.js';
import { newDatabaseUri } from './helpers.js';

describe('connectDb', () => {
  afterAll(() => disconnectDb());

  it('resolves only once emails are guaranteed to be unique', async () => {
    await connectDb(newDatabaseUri());

    const indexes = await mongoose.connection.collection('users').indexes();
    expect(indexes).toContainEqual(
      expect.objectContaining({ key: { email: 1 }, unique: true }),
    );
  });
});
