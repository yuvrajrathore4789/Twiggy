// Read hard limits from the user's own words, so they do not depend on the model
const WORDS = {
  peanut: /peanut|moongphali/, dairy: /dairy|milk|lactose/, gluten: /gluten|wheat/,
  soy: /\bsoy/, egg: /\begg|anda\b/, shellfish: /shellfish|prawn/, tree_nut: /tree.?nut|cashew|almond|\bnuts\b/,
};
const AVOID = /\b(no|without|avoid|free|allerg\w*|nahi|mat)\b/;

export function spokenAllergens(text) {
  const t = text.toLowerCase();
  if (!AVOID.test(t)) return [];
  return Object.keys(WORDS).filter((a) => WORDS[a].test(t));
}

export function spokenBudget(text) {
  const m = text.toLowerCase().match(/(?:under|below|within|less than)\s*(?:₹|rs\.?\s*)?(\d{2,5})(?!\d|\s*min)/);
  return m ? Number(m[1]) : null;
}

// Deliberately strict: anything unclear is not a yes
const YES = /^\s*(yes|y|yeah|yep|confirm|haan)([ ,]+(please|place( it| the order)?|order it))?\s*[.!]*\s*$|^\s*place (it|the order)\s*[.!]*\s*$/i;
export const isYes = (text) => YES.test(text);