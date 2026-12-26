import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    code: { type: String, unique: true },
    hostId: mongoose.Schema.Types.ObjectId,
    restaurantId: String,
    items: [{ _id: false, userId: mongoose.Schema.Types.ObjectId, by: String, dishId: String, qty: Number }],
    ready: [String], // user ids who have finished adding
    locked: { type: Boolean, default: false },
    orderId: { type: String, default: null },
    createdAt: { type: Date, default: Date.now, expires: 7200 }, // links last 2 hours
  },
  { minimize: false }
);

export const Group = mongoose.model('Group', schema);