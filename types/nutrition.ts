export interface MacroTarget {
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
}

export interface MacroProgress extends MacroTarget {
  consumedCalories: number;
  consumedProteinGrams: number;
  consumedCarbsGrams: number;
  consumedFatGrams: number;
}

export interface BudgetTarget {
  dailyLimit: number;
  spent: number;
  currency: string;
}

export type MealType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export interface MealEntry {
  id: string;
  type: MealType;
  title: string;
  restaurantName: string;
  calories: number;
  proteinGrams: number;
  price: number;
  scheduledAt: string;
  ordered: boolean;
  imageUrl?: string;
  restaurantLogoUrl?: string;
  /** True when calories/proteinGrams came from LLM estimation, not Swiggy (which has no macro data). */
  isEstimated?: boolean;
  /** True when this is a real, single menu item that's itself a thali/combo - see lib/engine/bundling.ts. */
  isThali?: boolean;
}

export interface MealRecommendation {
  id: string;
  /** Real Swiggy restaurant/item ids - required to build a real cart via /api/swiggy/cart. */
  restaurantId: string;
  itemId: string;
  name: string;
  restaurantName: string;
  restaurantLogoUrl?: string;
  imageUrl: string;
  rating: number;
  /**
   * Restaurant-grain, not per-dish - Swiggy doesn't expose per-dish delivery
   * time, only a restaurant's own SLA (see mapSwiggyRestaurant). Two meals
   * from the same restaurant always share this value.
   */
  etaMinutes: number;
  /** Restaurant-grain, real when available - undefined when the restaurant lookup didn't return one, never fabricated. */
  distanceKm?: number;
  calories: number;
  proteinGrams: number;
  carbsGrams?: number;
  fatGrams?: number;
  price: number;
  isVeg: boolean;
  healthScore: number;
  tags?: string[];
  /** True when calories/proteinGrams came from LLM estimation, not Swiggy (which has no macro data). */
  isEstimated?: boolean;
  /**
   * True when this is a real, single Swiggy menu item that is itself a
   * thali/combo (e.g. "Veg Thali") - detected from its own name/description,
   * never constructed by combining separate dishes. See lib/engine/bundling.ts.
   */
  isThali?: boolean;
}

export interface SmartInsight {
  id: string;
  text: string;
}

export interface Achievement {
  id: string;
  title: string;
  gradient: string;
}

export interface WeeklyMealPlanDay {
  day: string;
  date: string;
  isToday?: boolean;
  breakfast: string;
  lunch: string;
  dinner: string;
  proteinGrams: number;
  budget: number;
}

export interface YesterdayComparison {
  calories: number;
  proteinGrams: number;
  budgetSpent: number;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  etaMinutes: number;
  /** Real when Swiggy's response included it, undefined otherwise - never fabricated. */
  distanceKm?: number;
  priceForOne: number;
  imageUrl?: string;
  matchReason: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  restaurantId: string;
  restaurantName: string;
  isVeg?: boolean;
  /** LLM-estimated - Swiggy has no macro data. Present only when estimation succeeded. */
  calories?: number;
  proteinGrams?: number;
  carbsGrams?: number;
  fatGrams?: number;
  isEstimated?: boolean;
}
