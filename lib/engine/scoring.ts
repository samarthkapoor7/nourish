import type { MealRecommendation } from '@/types';
import type { GoalContext, MemorySignal, RankedMeal } from '@/lib/engine/types';

/**
 * Budget is weighted equal to protein density - the two largest terms -
 * not a minor tiebreaker. This is still a per-meal preference signal
 * ("cheaper relative to the daily budget is better"), separate from the
 * hard per-day budget constraint enforced in selectDailyMealCombination
 * below, which tracks a real running total across slots instead of
 * checking each meal against a fixed per-slot share.
 */
const WEIGHTS = {
  proteinDensity: 0.25,
  calories: 0.15,
  budget: 0.25,
  deliveryTime: 0.1,
  rating: 0.08,
  freshness: 0.07,
  popularity: 0.05,
  historicalPreference: 0.05,
} as const;

function normalize(value: number, min: number, max: number) {
  if (max <= min) return 0;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

function preferenceBoost(meal: MealRecommendation, memories: MemorySignal[]) {
  const likes = memories.filter(
    (m) =>
      m.type === 'favorite' &&
      (meal.name.toLowerCase().includes(m.key.toLowerCase()) ||
        meal.restaurantName.toLowerCase().includes(m.key.toLowerCase())),
  );
  const dislikes = memories.filter(
    (m) =>
      m.type === 'dislike' &&
      (meal.name.toLowerCase().includes(m.key.toLowerCase()) ||
        meal.restaurantName.toLowerCase().includes(m.key.toLowerCase())),
  );

  const likedScore = likes.reduce((acc, item) => acc + item.confidence * 0.2, 0);
  const dislikePenalty = dislikes.reduce((acc, item) => acc + item.confidence * 0.35, 0);
  return Math.max(-0.4, Math.min(0.35, likedScore - dislikePenalty));
}

export function scoreMeal(
  meal: MealRecommendation,
  goals: GoalContext,
  memories: MemorySignal[],
): RankedMeal {
  const proteinDensity = meal.proteinGrams / Math.max(1, meal.calories);
  const calorieMatch = 1 - Math.abs(meal.calories - 550) / 550;
  const budgetFit = 1 - Math.min(1, meal.price / Math.max(1, goals.budgetInr));
  const etaScore = 1 - normalize(meal.etaMinutes, 12, 45);
  const ratingScore = normalize(meal.rating, 3.8, 5);
  const freshnessScore = normalize(meal.healthScore, 65, 100);
  const popularityScore = normalize(meal.rating * 20 + meal.healthScore, 120, 200);
  const historyScore = 0.5 + preferenceBoost(meal, memories);

  const weighted =
    proteinDensity * WEIGHTS.proteinDensity +
    Math.max(0, calorieMatch) * WEIGHTS.calories +
    Math.max(0, budgetFit) * WEIGHTS.budget +
    etaScore * WEIGHTS.deliveryTime +
    ratingScore * WEIGHTS.rating +
    freshnessScore * WEIGHTS.freshness +
    popularityScore * WEIGHTS.popularity +
    Math.max(0, historyScore) * WEIGHTS.historicalPreference;

  const score = Number((weighted * 100).toFixed(2));
  const confidence = Number(Math.max(0.55, Math.min(0.99, weighted)).toFixed(2));

  const reasons = [
    meal.isThali
      ? `Complete thali meal from ${meal.restaurantName}`
      : `${meal.proteinGrams}g protein with ${meal.calories} kcal`,
    `${meal.etaMinutes} min delivery estimate`,
    `₹${meal.price} price fit for daily budget`,
    `Restaurant rating ${meal.rating.toFixed(1)}`,
  ];

  return {
    id: meal.id,
    restaurantId: meal.restaurantId,
    itemId: meal.itemId,
    name: meal.name,
    restaurantName: meal.restaurantName,
    isVeg: meal.isVeg,
    price: meal.price,
    calories: meal.calories,
    proteinGrams: meal.proteinGrams,
    carbsGrams: meal.carbsGrams,
    fatGrams: meal.fatGrams,
    isEstimated: meal.isEstimated,
    isThali: meal.isThali,
    etaMinutes: meal.etaMinutes,
    score,
    confidence,
    reasons,
  };
}

// ---------------------------------------------------------------------------
// Daily meal-combination selection - a real joint optimization across the
// day's four slots against one shared budget, replacing the old approach of
// pre-splitting the budget into fixed per-slot percentages and picking the
// top-ranked meal within each share (silently ignoring budget entirely when
// nothing fit). This is a greedy fill + local-improvement pass, not a full
// LP/DP solver, per the brief - simple and tractable is the goal here.
// ---------------------------------------------------------------------------

type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

/**
 * Slots a meal is plausible for. Real thali/combo items go straight to
 * lunch/dinner - they're definitionally full-meal combos, not something a
 * name-keyword match should have to infer further. Other dishes fall back
 * to name/restaurant keyword matching; meals that match nothing default to
 * both main-meal slots rather than being excluded - better to let the
 * optimizer consider a plausible-but-unlabeled dish than to silently shrink
 * the candidate pool.
 */
function plausibleSlots(meal: RankedMeal): MealSlot[] {
  if (meal.isThali) return ['lunch', 'dinner'];

  const text = `${meal.name} ${meal.restaurantName}`.toLowerCase();
  const slots: MealSlot[] = [];
  if (/(yogurt|oats|omelette|pancake|parfait|toast)/.test(text)) slots.push('breakfast');
  if (/(bowl|thali|burrito|rice|plate|meal)/.test(text)) slots.push('lunch');
  if (/(shake|trail mix|snack|bar|fruit)/.test(text)) slots.push('snack');
  if (/(curry|dinner|tikka|grilled|stir fry|fish|chicken)/.test(text)) slots.push('dinner');
  return slots.length > 0 ? slots : ['lunch', 'dinner'];
}

type SlotSelection = Partial<Record<MealSlot, RankedMeal>>;

function macroTotals(selection: SlotSelection) {
  return Object.values(selection).reduce(
    (acc, meal) => {
      if (!meal) return acc;
      acc.calories += meal.calories;
      acc.proteinGrams += meal.proteinGrams;
      acc.carbsGrams += meal.carbsGrams ?? 0;
      acc.fatGrams += meal.fatGrams ?? 0;
      return acc;
    },
    { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0 },
  );
}

/** Lower is better - weighted relative deviation from the day's macro targets. */
function macroGap(selection: SlotSelection, goals: GoalContext): number {
  const totals = macroTotals(selection);
  const calorieGap = Math.abs(totals.calories - goals.calories) / Math.max(1, goals.calories);
  const proteinGap = Math.abs(totals.proteinGrams - goals.proteinGrams) / Math.max(1, goals.proteinGrams);
  const carbsGap = Math.abs(totals.carbsGrams - goals.carbsGrams) / Math.max(1, goals.carbsGrams);
  const fatGap = Math.abs(totals.fatGrams - goals.fatGrams) / Math.max(1, goals.fatGrams);
  return calorieGap * 0.4 + proteinGap * 0.4 + carbsGap * 0.1 + fatGap * 0.1;
}

export interface DailyMealCombination {
  breakfast?: RankedMeal;
  lunch?: RankedMeal;
  snack?: RankedMeal;
  dinner?: RankedMeal;
  budgetFeasible: boolean;
  budgetShortfallInr?: number;
  unfilledSlots: MealSlot[];
}

// Bigger, harder-to-substitute meals first, while budget headroom is largest.
const SLOT_FILL_ORDER: MealSlot[] = ['lunch', 'dinner', 'breakfast', 'snack'];

/**
 * Greedily fills each slot with the best-scoring candidate that still fits
 * the REMAINING daily budget (a real running total across slots, not a
 * fixed per-slot share), then runs a local-improvement pass that swaps in
 * better macro-target fits per slot as long as the swap still fits the
 * budget. A slot with no affordable candidate is left unfilled rather than
 * falling back to an over-budget pick.
 */
export function selectDailyMealCombination(
  ranked: RankedMeal[],
  goals: GoalContext,
): DailyMealCombination {
  const pools: Record<MealSlot, RankedMeal[]> = {
    breakfast: [],
    lunch: [],
    snack: [],
    dinner: [],
  };
  for (const meal of ranked) {
    for (const slot of plausibleSlots(meal)) {
      pools[slot].push(meal);
    }
  }
  // ranked is already sorted by score desc; filtering into pools preserves that order.

  const selection: SlotSelection = {};
  let spent = 0;
  const unfilledSlots: MealSlot[] = [];
  // A real dish can't fill two slots in the same day's plan - once picked
  // anywhere, it's removed from every other slot's candidates.
  const usedIds = new Set<string>();

  for (const slot of SLOT_FILL_ORDER) {
    const remaining = goals.budgetInr - spent;
    const affordable = pools[slot].filter(
      (meal) => !usedIds.has(meal.id) && meal.price <= remaining,
    );
    if (affordable.length === 0) {
      unfilledSlots.push(slot);
      continue;
    }
    const chosen = affordable[0];
    selection[slot] = chosen;
    usedIds.add(chosen.id);
    spent += chosen.price;
  }

  // Local improvement: for each filled slot, see if a different candidate
  // (still within the day's total budget, and not already used elsewhere)
  // narrows the day's overall macro gap, rather than keeping whichever
  // candidate happened to be cheapest-first.
  for (const slot of SLOT_FILL_ORDER) {
    const current = selection[slot];
    if (!current) continue;

    const spentWithoutSlot = spent - current.price;
    const budgetForSlot = goals.budgetInr - spentWithoutSlot;

    let best = current;
    let bestGap = macroGap(selection, goals);

    for (const candidate of pools[slot]) {
      if (candidate.id === current.id) continue;
      if (usedIds.has(candidate.id)) continue;
      if (candidate.price > budgetForSlot) continue;
      const trial: SlotSelection = { ...selection, [slot]: candidate };
      const gap = macroGap(trial, goals);
      if (gap < bestGap) {
        best = candidate;
        bestGap = gap;
      }
    }

    if (best.id !== current.id) {
      usedIds.delete(current.id);
      usedIds.add(best.id);
      spent = spentWithoutSlot + best.price;
      selection[slot] = best;
    }
  }

  const budgetFeasible = unfilledSlots.length === 0;
  let budgetShortfallInr: number | undefined;

  if (!budgetFeasible) {
    const cheapestForUnfilled = unfilledSlots.reduce((sum, slot) => {
      if (pools[slot].length === 0) return sum;
      const cheapest = Math.min(...pools[slot].map((meal) => meal.price));
      return sum + cheapest;
    }, 0);
    budgetShortfallInr = Number(Math.max(0, spent + cheapestForUnfilled - goals.budgetInr).toFixed(2));
  }

  return { ...selection, budgetFeasible, budgetShortfallInr, unfilledSlots };
}
