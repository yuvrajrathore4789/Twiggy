// The single source of truth for what a user may eat
export function blockReason(dish, { diet, allergens = [] }) {
  const hit = dish.allergens.find((a) => allergens.includes(a));
  if (hit) return `contains ${hit}`;
  if (diet === 'veg' && dish.vegType !== 'veg') return 'not vegetarian';
  if (diet === 'jain' && !(dish.vegType === 'veg' && dish.jainFriendly)) return 'not Jain';
  if (diet === 'eggetarian' && dish.vegType === 'nonveg') return 'non-vegetarian';
  return null;
}

// Allergies said in chat are added to the profile's, never removed
export const rulesFor = (user, extra = []) => ({
  diet: user.diet,
  allergens: [...new Set([...user.allergens, ...extra])],
});