import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
    restaurantId: String,
    items: [{ _id: false, dishId: String, qty: Number }],
    extraAllergens: [String], // said in chat, kept until the order is placed
  },
  { timestamps: true }
);

export const Cart = mongoose.model('Cart', schema);