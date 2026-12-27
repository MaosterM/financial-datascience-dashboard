import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';

/** One login in one browser. Deleting it stops that browser from refreshing. */
const sessionSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  user: { type: mongoose.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true },
  previousTokenHash: String,
  rotatedAt: Date,
  // MongoDB deletes the session by itself once this time has passed.
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const Session = mongoose.model('Session', sessionSchema);
