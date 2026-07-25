import type { MealRecommendation } from '@/types';

/**
 * Recognizes a real, single, already-purchasable Swiggy menu item as a
 * thali/combo (a complete meal), from its own name/description.
 *
 * Deliberately does NOT construct a thali by picking and summing separate
 * dal/sabzi/roti/rice items - that combination would be this app's own
 * guess at what belongs together, priced and macro-estimated as four full
 * standalone portions (overstating a real thali's actual calories/price).
 * If a restaurant already sells a real thali as one item, use that item
 * as-is - its own price and its own LLM-estimated macros (estimated as
 * "a thali", not summed from unrelated dishes) are both more honest.
 */
const THALI_KEYWORDS = /\b(thali|thaali|combo meal|combo thali|set meal|meal box|mini meal)\b/i;

export function isThaliMeal(meal: Pick<MealRecommendation, 'name'>, description?: string): boolean {
  return THALI_KEYWORDS.test(meal.name) || (description ? THALI_KEYWORDS.test(description) : false);
}
