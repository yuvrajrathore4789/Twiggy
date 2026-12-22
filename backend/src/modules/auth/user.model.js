import mongoose from 'mongoose';

export const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'];
export const ALLERGENS = ['dairy', 'gluten', 'soy', 'peanut', 'tree_nut', 'egg', 'shellfish'];
export const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    diet: { type: String, enum: DIETS, required: true },
    allergens: [{ type: String, enum: ALLERGENS }],
    city: { type: String, enum: CITIES, required: true },
    address: { type: String, default: '' },
    budget: { type: Number, default: 500, min: 1 },
    location: { lat: Number, lng: Number },
    mcpTokenHash: { type: String, index: true },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
