// Read hard limits from the user's own words, so they do not depend on the model
const WORDS = {
  peanut: /peanut|moongphali|\bnuts?\b/, dairy: /dairy|milk|lactose/, gluten: /gluten|wheat/,
  soy: /\bsoy/, egg: /\begg|anda\b/, shellfish: /shellfish|prawn/, tree_nut: /tree.?nut|cashew|almond|\bnuts?\b/,
};
const AVOID = /\b(no|without|avoid|free|allerg\w*|nahi|mat|eggless)\b/;

export function spokenAllergens(text) {
  const t = text.toLowerCase();
  if (!AVOID.test(t)) return [];
  return Object.keys(WORDS).filter((a) => WORDS[a].test(t));
}

// Only statements about the person or the meal: "veg biryani" alone does not restrict the chat
export function spokenDiet(text) {
  const t = text.toLowerCase();
  const about = (word) =>
    new RegExp(`\\b(i am|i'm|i’m|im|main|mai)\\s+(a\\s+|pure\\s+)?${word}\\b|\\b${word}\\s+(food|meal|lunch|dinner|breakfast|hoon|hu)\\b`).test(t);
  if (about('jain')) return 'jain';
  if (about('eggetarian')) return 'eggetarian';
  return about('(veg|vegetarian)') && !/non[\s-]?veg/.test(t) ? 'veg' : null;
}

export function spokenBudget(text) {
  const t = text.toLowerCase();
  const m =
    t.match(/(?:under|below|within|less than|budget(?: is| of)?)\s*(?:₹|rs\.?\s*)?(\d{2,5})(?!\d|\s*min)/) ||
    t.match(/(\d{2,5})\s*(?:rs\.?|rupees|rupaye)?\s*(?:ke andar|se kam|tak|max)\b/);
  return m ? Number(m[1]) : null;
}

// Deliberately strict: anything unclear is not a yes
const YES = /^\s*(?:(?:yes|y|yeah|yep|haan|ok|okay)[ ,]+)?(?:(?:place|confirm)(?: (?:it|my order|the order|order))?|order it|yes|y|yeah|yep|haan|confirm)(?:[ ,]+please)?\s*[.!]*\s*$/i;
export const isYes = (text) => YES.test(text);