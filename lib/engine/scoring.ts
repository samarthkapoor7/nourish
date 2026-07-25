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
    imageUrl: meal.imageUrl,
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
 *
 * Lunch-shaped matches (bowl/rice/plate/…) also stay eligible for dinner
 * (and vice versa): a single "high protein" search returns mostly those
 * shapes, and treating them as lunch-only left dinner/breakfast/snack pools
 * empty while the UI blamed budget (see budgetShortfallInr ₹0 bug).
 */
function plausibleSlots(meal: RankedMeal): MealSlot[] {
  if (meal.isThali) return ['lunch', 'dinner'];

  const text = `${meal.name} ${meal.restaurantName}`.toLowerCase();
  const slots: MealSlot[] = [];
  if (/(yogurt|oats|omelette|pancake|parfait|toast|idli|dosa|poha|upma|breakfast)/.test(text)) {
    slots.push('breakfast');
  }
  if (/(bowl|thali|burrito|rice|plate|meal|biryani|salad|wrap)/.test(text)) {
    slots.push('lunch');
  }
  if (/(shake|trail mix|snack|bar|fruit|chaat|samosa|muffin|cookie)/.test(text)) {
    slots.push('snack');
  }
  if (/(curry|dinner|tikka|grilled|stir fry|fish|chicken|biryani|kebab)/.test(text)) {
    slots.push('dinner');
  }

  if (slots.length === 0) return ['lunch', 'dinner'];

  // Main-meal shapes work for either midday or evening.
  if (slots.includes('lunch') && !slots.includes('dinner')) slots.push('dinner');
  if (slots.includes('dinner') && !slots.includes('lunch')) slots.push('lunch');

  return slots;
}

/** Why a slot stayed empty after selectDailyMealCombination's fill pass. */
export type UnfilledSlotReason = 'no_candidates' | 'budget' | 'constraints';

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
  /**
   * True when no slot failed specifically because remaining budget couldn't
   * cover any priced candidate. Empty pools / delivery conflicts leave this
   * true even if the day is incomplete - those aren't budget failures.
   */
  budgetFeasible: boolean;
  /** Only set when at least one slot failed for budget reasons. */
  budgetShortfallInr?: number;
  unfilledSlots: MealSlot[];
  unfilledReasons: Partial<Record<MealSlot, UnfilledSlotReason>>;
}

// Bigger, harder-to-substitute meals first, while budget headroom is largest.
const SLOT_FILL_ORDER: MealSlot[] = ['lunch', 'dinner', 'breakfast', 'snack'];

// ---------------------------------------------------------------------------
// Cross-restaurant reasoning. Two concerns:
//
// 1. Delivery-time realism: two slots sourced from DIFFERENT restaurants
//    need enough of a gap between their (assumed) delivery times, or the
//    orders would land on top of each other. etaMinutes is real per-
//    restaurant data (see lib/engine/agents.ts / mapSwiggyRestaurant) -
//    restaurant-grain, not per-dish, so two meals from the SAME restaurant
//    never need this check (one delivery, not two).
//
// 2. "Meaningfully improves": switching a slot to a restaurant not already
//    used elsewhere in the day only happens when it clears an explicit
//    threshold vs. the best same-restaurant alternative - either it saves
//    real money or it narrows the day's macro gap by a non-trivial amount.
//    A marginal difference isn't worth adding a second restaurant (a
//    second cart to build/confirm) to the day.
// ---------------------------------------------------------------------------

/** Assumed schedule (minutes since midnight) - matches the slot times components/nourish/today-plan.tsx already schedules against. */
const SLOT_SCHEDULE_MINUTES: Record<MealSlot, number> = {
  breakfast: 8 * 60,
  lunch: 13 * 60,
  snack: 16 * 60 + 30,
  dinner: 20 * 60,
};

/** Extra safety margin on top of the slower of the two restaurants' own ETA. */
const DELIVERY_BUFFER_MINUTES = 15;

/** Minimum real saving that justifies adding a new restaurant to the day. */
const MIN_BUDGET_SAVINGS_INR = 40;

/** Minimum absolute reduction in the weighted macro-gap score (see macroGap) that justifies it instead. */
const MIN_MACRO_GAP_IMPROVEMENT = 0.05;

function adjacentSlots(slot: MealSlot): MealSlot[] {
  const order: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
  const index = order.indexOf(slot);
  const neighbors: MealSlot[] = [];
  if (index > 0) neighbors.push(order[index - 1]);
  if (index < order.length - 1) neighbors.push(order[index + 1]);
  return neighbors;
}

/**
 * A candidate is only unrealistic if an ADJACENT slot is already filled
 * from a DIFFERENT restaurant and the assumed gap between their scheduled
 * times is shorter than either restaurant's own delivery time (plus
 * buffer). Same-restaurant neighbors never conflict - one delivery covers
 * both. Non-adjacent slots are hours apart by construction and can't
 * plausibly clash, so they're not checked.
 */
function isDeliveryRealistic(
  slot: MealSlot,
  candidateRestaurantId: string,
  candidateEtaMinutes: number,
  selection: SlotSelection,
): boolean {
  for (const neighbor of adjacentSlots(slot)) {
    const neighborMeal = selection[neighbor];
    if (!neighborMeal || neighborMeal.restaurantId === candidateRestaurantId) continue;

    const gapMinutes = Math.abs(SLOT_SCHEDULE_MINUTES[slot] - SLOT_SCHEDULE_MINUTES[neighbor]);
    const requiredGap = Math.max(candidateEtaMinutes, neighborMeal.etaMinutes) + DELIVERY_BUFFER_MINUTES;
    if (gapMinutes < requiredGap) return false;
  }
  return true;
}

/**
 * Greedily fills each slot with the best-scoring, delivery-realistic
 * candidate that still fits the REMAINING daily budget (a real running
 * total across slots, not a fixed per-slot share), then runs a local-
 * improvement pass that deliberately weighs same-restaurant vs.
 * cross-restaurant alternatives per slot (see MIN_BUDGET_SAVINGS_INR /
 * MIN_MACRO_GAP_IMPROVEMENT above) rather than picking whichever candidate
 * happens to score best regardless of restaurant. A slot with no
 * affordable, realistic candidate is left unfilled rather than falling
 * back to an over-budget or unrealistic pick.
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
  const unfilledReasons: Partial<Record<MealSlot, UnfilledSlotReason>> = {};
  // A real dish can't fill two slots in the same day's plan - once picked
  // anywhere, it's removed from every other slot's candidates.
  const usedIds = new Set<string>();

  for (const slot of SLOT_FILL_ORDER) {
    const remaining = goals.budgetInr - spent;
    const unused = pools[slot].filter((meal) => !usedIds.has(meal.id));

    if (unused.length === 0) {
      // Empty pool, or every candidate already used in another slot.
      unfilledSlots.push(slot);
      unfilledReasons[slot] = pools[slot].length === 0 ? 'no_candidates' : 'constraints';
      continue;
    }

    const withinBudget = unused.filter((meal) => meal.price <= remaining);
    if (withinBudget.length === 0) {
      unfilledSlots.push(slot);
      unfilledReasons[slot] = 'budget';
      continue;
    }

    const affordable = withinBudget.filter((meal) =>
      isDeliveryRealistic(slot, meal.restaurantId, meal.etaMinutes, selection),
    );
    if (affordable.length === 0) {
      unfilledSlots.push(slot);
      unfilledReasons[slot] = 'constraints';
      continue;
    }

    const chosen = affordable[0];
    selection[slot] = chosen;
    usedIds.add(chosen.id);
    spent += chosen.price;
  }

  // Local improvement: for each filled slot, decide - deliberately, not as
  // a side effect - whether a candidate from a restaurant not already used
  // elsewhere in the day is worth the switch, vs. the best same-restaurant
  // alternative. Delivery-unrealistic candidates are excluded outright.
  for (const slot of SLOT_FILL_ORDER) {
    const current = selection[slot];
    if (!current) continue;

    const spentWithoutSlot = spent - current.price;
    const budgetForSlot = goals.budgetInr - spentWithoutSlot;

    const usedRestaurantIds = new Set(
      (Object.entries(selection) as [MealSlot, RankedMeal | undefined][])
        .filter(([s]) => s !== slot)
        .map(([, meal]) => meal?.restaurantId)
        .filter((id): id is string => Boolean(id)),
    );

    const eligible = pools[slot].filter(
      (candidate) =>
        candidate.id === current.id ||
        (!usedIds.has(candidate.id) &&
          candidate.price <= budgetForSlot &&
          isDeliveryRealistic(slot, candidate.restaurantId, candidate.etaMinutes, selection)),
    );

    // Same-restaurant and cross-restaurant bests are tracked independently -
    // a candidate that introduces a new restaurant only ever competes
    // against the best same-restaurant option on (budget, macro-fit), never
    // gets silently passed over just because its own macro gap alone isn't
    // the single smallest of every candidate.
    let bestSameRestaurant: RankedMeal | undefined;
    let bestSameRestaurantGap = Infinity;
    let bestCrossRestaurant: RankedMeal | undefined;
    let bestCrossRestaurantGap = Infinity;

    for (const candidate of eligible) {
      const trial: SlotSelection = { ...selection, [slot]: candidate };
      const gap = macroGap(trial, goals);

      if (usedRestaurantIds.has(candidate.restaurantId)) {
        if (gap < bestSameRestaurantGap) {
          bestSameRestaurant = candidate;
          bestSameRestaurantGap = gap;
        }
      } else if (gap < bestCrossRestaurantGap) {
        bestCrossRestaurant = candidate;
        bestCrossRestaurantGap = gap;
      }
    }

    let chosen = current;

    if (!bestSameRestaurant && bestCrossRestaurant) {
      // No same-restaurant alternative exists for this slot at all - cross-restaurant by necessity.
      chosen = bestCrossRestaurant;
    } else if (bestSameRestaurant && !bestCrossRestaurant) {
      chosen = bestSameRestaurant;
    } else if (bestSameRestaurant && bestCrossRestaurant) {
      const budgetSavings = bestSameRestaurant.price - bestCrossRestaurant.price;
      const macroImprovement = bestSameRestaurantGap - bestCrossRestaurantGap;
      const worthSwitching =
        budgetSavings >= MIN_BUDGET_SAVINGS_INR || macroImprovement >= MIN_MACRO_GAP_IMPROVEMENT;
      chosen = worthSwitching ? bestCrossRestaurant : bestSameRestaurant;
    }

    if (chosen.id !== current.id) {
      usedIds.delete(current.id);
      usedIds.add(chosen.id);
      spent = spentWithoutSlot + chosen.price;
      selection[slot] = chosen;
    }
  }

  const budgetBlockedSlots = unfilledSlots.filter((slot) => unfilledReasons[slot] === 'budget');
  // Budget-feasible means budget wasn't what blocked any slot. An incomplete
  // day from empty pools still reports budgetFeasible=true (and no shortfall).
  const budgetFeasible = budgetBlockedSlots.length === 0;
  let budgetShortfallInr: number | undefined;

  if (!budgetFeasible) {
    // Only price slots that failed because every unused candidate was too
    // expensive - empty pools contribute nothing (there is no rupee gap to
    // report, which previously produced the misleading "Short by ₹0").
    const cheapestForBudgetBlocked = budgetBlockedSlots.reduce((sum, slot) => {
      const unused = pools[slot].filter((meal) => !usedIds.has(meal.id));
      if (unused.length === 0) return sum;
      return sum + Math.min(...unused.map((meal) => meal.price));
    }, 0);
    budgetShortfallInr = Number(
      Math.max(0, spent + cheapestForBudgetBlocked - goals.budgetInr).toFixed(2),
    );
  }

  return { ...selection, budgetFeasible, budgetShortfallInr, unfilledSlots, unfilledReasons };
}
