import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    _id: String,
    name: String,
    city: { type: String, index: true },
    cuisine: String,
    description: String, // untrusted text: never send it to a client or a model
    lat: Number,
    lng: Number,
    rating: Number,
    openHours: String,
    isOpen: Boolean,
    priceBand: Number,
  },
  { versionKey: false }
);

export const Restaurant = mongoose.model('Restaurant', schema);