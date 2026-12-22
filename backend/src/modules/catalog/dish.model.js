import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    _id: String,
    restaurantId: { type: String, index: true },
    name: String,
    vegType: String,
    jainFriendly: Boolean,
    spiceLevel: Number,
    allergens: [String],
    price: Number,
    prepMin: Number,
    rating: Number,
  },
  { versionKey: false }
);

export const Dish = mongoose.model('Dish', schema);