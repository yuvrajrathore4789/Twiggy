import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  cartHash: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 86400 },
  usedAt: { type: Date, default: null },
});

export const Confirmation = mongoose.model('Confirmation', schema);