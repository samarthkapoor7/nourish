import { randomUUID } from 'crypto';
import type { MealRecommendation } from '@/types';
import type {
  AgentEvent,
  AgentModule,
  DailyPlan,
  GoalContext,
  MemorySignal,
  RankedMeal,
} from '@/lib/engine/types';
import { scoreMeal, selectDailyMealCombination } from '@/lib/engine/scoring';
import { getDefaultUserSettings } from '@/lib/user-settings';
import {
  getSwiggyAddressOptions,
  searchSwiggyMenu,
  searchSwiggyRestaurants,
} from '@/services/restaurant.service';
import {
  dishNutritionKey,
  getDishNutritionEstimates,
  type DishNutritionEstimate,
} from '@/services/nutrition.service';
import { extractItemRestaurantId, extractItemRestaurantName, mapSwiggyRestaurant } from '@/lib/swiggy/mappers';
import { isThaliMeal } from '@/lib/engine/bundling';

/** Real per-restaurant delivery data (see mapSwiggyRestaurant) - restaurant-grain, never per-dish. */
interface RestaurantDeliveryInfo {
  etaMinutes: number;
  distanceKm?: number;
}

interface DiscoveredMenuItem {
  id?: string;
  name?: string;
  price?: number;
  imageUrl?: string;
  isVeg?: boolean;
  restaurantName?: string;
  restaurantId?: string;
  description?: string;
}

/** Same "unknown SLA" default parseEtaMinutes itself falls back to - not a new fabrication, just reused when a discovered item's restaurant wasn't found in search_restaurants results. */
const DEFAULT_ETA_MINUTES = 30;

function toMealRecommendation(
  item: DiscoveredMenuItem,
  index: number,
  estimate: DishNutritionEstimate | undefined,
  delivery: RestaurantDeliveryInfo | undefined,
): MealRecommendation {
  const hasEstimate = estimate !== undefined;
  const name = item.name ?? `Meal ${index + 1}`;

  return {
    id: `live-${item.restaurantId ?? 'nearby'}-${item.id ?? index}-${index}`,
    restaurantId: item.restaurantId ?? '',
    itemId: item.id ?? '',
    name,
    restaurantName: item.restaurantName ?? 'Nearby restaurant',
    imageUrl:
      item.imageUrl ??
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&h=400&fit=crop',
    rating: Number((4.2 + (index % 6) * 0.1).toFixed(1)),
    etaMinutes: delivery?.etaMinutes ?? DEFAULT_ETA_MINUTES,
    distanceKm: delivery?.distanceKm,
    calories: hasEstimate ? estimate.calories : 0,
    proteinGrams: hasEstimate ? estimate.proteinGrams : 0,
    carbsGrams: estimate?.carbsGrams,
    fatGrams: estimate?.fatGrams,
    price: item.price ?? 250,
    isVeg: Boolean(item.isVeg),
    healthScore: 80 + (index % 6) * 3,
    isEstimated: hasEstimate,
    isThali: isThaliMeal({ name }, item.description),
    tags: [],
  };
}

export const goalAgent: AgentModule<{ userId?: string }, GoalContext> = {
  name: 'goal-agent',
  async run() {
    const fallback = getDefaultUserSettings();
    const now = new Date();
    return {
      userId: 'local-user',
      calories: Number(fallback.dailyCalories),
      proteinGrams: Number(fallback.dailyProtein),
      carbsGrams: 220,
      fatGrams: 70,
      budgetInr: Number(fallback.dailyBudget),
      diet: 'vegetarian-flex',
      allergies: [],
      gymAt: '19:00',
      lunchBefore: '13:00',
      generatedAt: now.toISOString(),
    };
  },
};

export const memoryAgent: AgentModule<{ userId: string }, MemorySignal[]> = {
  name: 'memory-agent',
  async run() {
    const now = new Date().toISOString();
    return [
      {
        type: 'dislike',
        key: 'mushroom',
        value: 'Rejected multiple times',
        confidence: 0.8,
        source: 'history',
        createdAt: now,
      },
      {
        type: 'budget_guardrail',
        key: 'lunch_max_300',
        value: 'User rarely spends over ₹300 at lunch',
        confidence: 0.9,
        source: 'history',
        createdAt: now,
      },
      {
        type: 'timing_preference',
        key: 'friday_late_lunch',
        value: 'Orders ~15 mins later on Fridays',
        confidence: 0.72,
        source: 'history',
        createdAt: now,
      },
    ];
  },
};

export const restaurantDiscoveryAgent: AgentModule<
  { query: string; vegOnly?: boolean },
  MealRecommendation[]
> = {
  name: 'restaurant-discovery-agent',
  async run({ query, vegOnly }) {
    const addresses = await getSwiggyAddressOptions();
    const addressId = addresses[0]?.addressId;
    if (!addressId) return [];

    const menu = await searchSwiggyMenu({
      addressId,
      query,
      vegFilter: vegOnly ? 1 : undefined,
    });

    const items = (menu.items ?? menu.menuItems ?? []).slice(0, 60);

    const discovered: DiscoveredMenuItem[] = items.map((item) => {
      const record = item as Record<string, unknown>;
      return {
        id: item.id,
        name: item.name,
        price: item.price,
        imageUrl: typeof record.imageUrl === 'string' ? record.imageUrl : undefined,
        isVeg: record.isVeg === true,
        // Same defensive extraction as mapSwiggyMenuItem (lib/swiggy/mappers.ts) -
        // search_menu can mix dishes from several restaurants, and the exact
        // per-item field isn't pinned to a schema in Swiggy's docs.
        restaurantName: extractItemRestaurantName(record),
        restaurantId: extractItemRestaurantId(record),
        description: typeof record.description === 'string' ? record.description : undefined,
      };
    });

    const estimates = await getDishNutritionEstimates(
      discovered
        .filter((item) => item.restaurantId && item.id)
        .map((item) => ({
          restaurantId: item.restaurantId!,
          itemId: item.id!,
          name: item.name ?? 'Dish',
          restaurantName: item.restaurantName ?? 'Restaurant',
          description: item.description,
          isVeg: item.isVeg,
        })),
    );

    // Real per-restaurant delivery data (search_restaurants), not fabricated
    // per-item - restaurant-grain is the actual grain Swiggy exposes. Same
    // query as the menu search, to maximize overlap with discovered
    // restaurants; search_restaurants and search_menu are independently
    // scoped though, so some discovered restaurants may not come back here
    // and fall through to DEFAULT_ETA_MINUTES below - a known coverage gap,
    // not a fabrication.
    const restaurantResult = await searchSwiggyRestaurants({ addressId, query });
    const deliveryByRestaurant = new Map<string, RestaurantDeliveryInfo>();
    for (const restaurant of restaurantResult.restaurants) {
      const mapped = mapSwiggyRestaurant(restaurant);
      deliveryByRestaurant.set(mapped.id, { etaMinutes: mapped.etaMinutes, distanceKm: mapped.distanceKm });
    }

    return discovered
      .map((item, index) =>
        toMealRecommendation(
          item,
          index,
          item.restaurantId && item.id
            ? estimates.get(dishNutritionKey({ restaurantId: item.restaurantId, itemId: item.id }))
            : undefined,
          item.restaurantId ? deliveryByRestaurant.get(item.restaurantId) : undefined,
        ),
      )
      .filter((m) => (vegOnly ? m.isVeg : true));
  },
};

export const mealRankingAgent: AgentModule<
  { candidates: MealRecommendation[]; goals: GoalContext; memories: MemorySignal[] },
  RankedMeal[]
> = {
  name: 'meal-ranking-agent',
  async run({ candidates, goals, memories }) {
    return candidates.map((meal) => scoreMeal(meal, goals, memories)).sort((a, b) => b.score - a.score);
  },
};

export const nutritionPlannerAgent: AgentModule<
  { ranked: RankedMeal[]; goals: GoalContext },
  DailyPlan
> = {
  name: 'nutrition-planner-agent',
  async run({ ranked, goals }) {
    const combination = selectDailyMealCombination(ranked, goals);
    const {
      breakfast,
      lunch,
      snack,
      dinner,
      budgetFeasible,
      budgetShortfallInr,
      unfilledSlots,
      unfilledReasons,
    } = combination;

    const filled = [breakfast, lunch, snack, dinner].filter(
      (meal): meal is RankedMeal => meal !== undefined,
    );

    const totals = filled.reduce(
      (acc, meal) => ({
        calories: acc.calories + meal.calories,
        proteinGrams: acc.proteinGrams + meal.proteinGrams,
        carbsGrams: acc.carbsGrams + (meal.carbsGrams ?? 0),
        fatGrams: acc.fatGrams + (meal.fatGrams ?? 0),
        spendInr: acc.spendInr + meal.price,
      }),
      { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0, spendInr: 0 },
    );

    const confidence =
      filled.length > 0
        ? Number((filled.reduce((sum, meal) => sum + meal.confidence, 0) / filled.length).toFixed(2))
        : 0;

    const restaurantCount = new Set(filled.map((meal) => meal.restaurantId).filter(Boolean)).size;
    const multiRestaurant = restaurantCount > 1;

    const noCandidateSlots = unfilledSlots.filter((slot) => unfilledReasons[slot] === 'no_candidates');
    const budgetSlots = unfilledSlots.filter((slot) => unfilledReasons[slot] === 'budget');
    const constraintSlots = unfilledSlots.filter((slot) => unfilledReasons[slot] === 'constraints');

    let summary: string;
    if (unfilledSlots.length === 0) {
      summary =
        "Today's plan jointly optimizes protein, calories, and budget across all four meals - no meal was picked without checking what it leaves for the rest of the day.";
    } else if (!budgetFeasible && noCandidateSlots.length === 0 && constraintSlots.length === 0) {
      summary = `Couldn't fit a full day within your ₹${goals.budgetInr} budget - short by roughly ₹${budgetShortfallInr ?? '?'}. Filled ${filled.length}/4 slots; ${budgetSlots.join(', ')} left unfilled rather than picking an over-budget meal.`;
    } else if (noCandidateSlots.length > 0 && budgetSlots.length === 0) {
      summary = `Couldn't find matching dishes for ${noCandidateSlots.join(', ')} from nearby menus${constraintSlots.length ? ` (${constraintSlots.join(', ')} blocked by delivery timing)` : ''}. Filled ${filled.length}/4 slots - not a budget problem (₹${totals.spendInr} of ₹${goals.budgetInr} used).`;
    } else if (!budgetFeasible) {
      summary = `Plan incomplete: ${budgetSlots.join(', ') || 'some slots'} over remaining budget (short ~₹${budgetShortfallInr ?? '?'})${noCandidateSlots.length ? `; no menu matches for ${noCandidateSlots.join(', ')}` : ''}${constraintSlots.length ? `; ${constraintSlots.join(', ')} blocked by delivery timing` : ''}. Filled ${filled.length}/4.`;
    } else {
      summary = `Plan incomplete for ${unfilledSlots.join(', ')} (delivery timing / already-used dishes), not because of budget. Filled ${filled.length}/4 slots with ₹${totals.spendInr} of ₹${goals.budgetInr}.`;
    }

    const explainability =
      unfilledSlots.length === 0
        ? [
            `Selected within a shared ₹${goals.budgetInr} daily budget (spent ₹${totals.spendInr}), not a fixed per-meal share`,
            'Each slot filled with the highest-scoring affordable candidate, then locally swapped where it narrowed the day\'s macro gap without exceeding budget',
          ]
        : [
            ...(budgetSlots.length
              ? [
                  `Budget blocked: ${budgetSlots.join(', ')} had no unused candidate within the remaining budget`,
                  `Approximate shortfall: ₹${budgetShortfallInr ?? '?'}`,
                ]
              : []),
            ...(noCandidateSlots.length
              ? [`No plausible menu matches for: ${noCandidateSlots.join(', ')}`]
              : []),
            ...(constraintSlots.length
              ? [
                  `Soft constraints blocked: ${constraintSlots.join(', ')} (delivery timing overlap or dish already used in another slot)`,
                ]
              : []),
          ];

    return {
      breakfast,
      lunch,
      snack,
      dinner,
      totals,
      budgetFeasible,
      budgetShortfallInr,
      unfilledSlots,
      unfilledReasons,
      restaurantCount,
      multiRestaurant,
      confidence,
      summary,
      explainability,
    };
  },
};

/**
 * Deliberately does NOT touch the Swiggy cart or place any order - carts
 * are only ever built on demand from an explicit user action (see
 * buildSwiggyCartForMeal / confirmAndPlaceSwiggyOrder in
 * services/restaurant.service.ts), never during plan generation. This
 * runs from both the on-demand route and a scheduled background job with
 * no user present, so it must stay read-only and honest about that.
 */
export const executionAgent: AgentModule<
  { plan: DailyPlan },
  { steps: AgentEvent[]; checkoutUrl: string }
> = {
  name: 'execution-agent',
  async run({ plan }) {
    const query = encodeURIComponent(`${plan.lunch?.name ?? ''} ${plan.dinner?.name ?? ''}`.trim());
    const checkoutUrl = `https://www.swiggy.com/search?query=${query}`;

    const steps: AgentEvent[] = [
      {
        id: randomUUID(),
        timestamp: new Date().toISOString(),
        type: 'PlanGenerated',
        message: 'Plan ready - order each meal individually when you want it.',
      },
    ];

    return { steps, checkoutUrl };
  },
};
