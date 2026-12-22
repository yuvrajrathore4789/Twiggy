import mongoose from 'mongoose';

// One document per login. Only the hash of the current refresh token is stored.
const sessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tokenHash: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const Session = mongoose.model('Session', sessionSchema);
