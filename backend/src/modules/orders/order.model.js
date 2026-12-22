import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  restaurantId: String,
  restaurantName: String,
  items: [{ _id: false, dishId: String, name: String, qty: Number, price: Number }],
  total: Number,
  address: String,
  prepMin: Number,
  etaMin: Number,
  placedAt: Date,
  cancelledAt: { type: Date, default: null },
});

export const Order = mongoose.model('Order', schema);