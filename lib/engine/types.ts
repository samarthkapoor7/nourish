import { z } from 'zod';
import type { MealRecommendation } from '@/types';

export const AgentStateSchema = z.enum([
  'planning',
  'waiting_approval',
  'ordering',
  'monitoring_delivery',
  'meal_completed',
  'tracking_progress',
  'learning',
]);

export type AgentState = z.infer<typeof AgentStateSchema>;

export const GoalContextSchema = z.object({
  userId: z.string(),
  calories: z.number().int().positive(),
  proteinGrams: z.number().int().positive(),
  carbsGrams: z.number().int().positive(),
  fatGrams: z.number().int().positive(),
  budgetInr: z.number().positive(),
  diet: z.string(),
  allergies: z.array(z.string()).default([]),
  gymAt: z.string().optional(),
  lunchBefore: z.string().optional(),
  generatedAt: z.string(),
});

export type GoalContext = z.infer<typeof GoalContextSchema>;

export const MemorySignalSchema = z.object({
  type: z.enum([
    'dislike',
    'favorite',
    'budget_guardrail',
    'timing_preference',
    'macro_preference',
    'schedule_signal',
  ]),
  key: z.string(),
  value: z.string(),
  confidence: z.number().min(0).max(1),
  source: z.string(),
  createdAt: z.string(),
});

export type MemorySignal = z.infer<typeof MemorySignalSchema>;

export const RankedMealSchema = z.object({
  id: z.string(),
  restaurantId: z.string(),
  itemId: z.string(),
  name: z.string(),
  restaurantName: z.string(),
  isVeg: z.boolean(),
  price: z.number(),
  calories: z.number(),
  proteinGrams: z.number(),
  carbsGrams: z.number().optional(),
  fatGrams: z.number().optional(),
  /** True when calories/proteinGrams/carbsGrams/fatGrams came from LLM estimation - Swiggy has no macro data. */
  isEstimated: z.boolean().optional(),
  /** True when this is a real, single menu item that's itself a thali/combo - see lib/engine/bundling.ts. */
  isThali: z.boolean().optional(),
  etaMinutes: z.number(),
  imageUrl: z.string().optional(),
  score: z.number(),
  confidence: z.number().min(0).max(1),
  reasons: z.array(z.string()),
});

export type RankedMeal = z.infer<typeof RankedMealSchema>;

export const DailyPlanSchema = z.object({
  breakfast: RankedMealSchema.optional(),
  lunch: RankedMealSchema.optional(),
  snack: RankedMealSchema.optional(),
  dinner: RankedMealSchema.optional(),
  totals: z.object({
    calories: z.number(),
    proteinGrams: z.number(),
    carbsGrams: z.number(),
    fatGrams: z.number(),
    spendInr: z.number(),
  }),
  /** False when at least one slot failed because remaining budget couldn't cover any priced candidate. Empty pools are not budget failures. */
  budgetFeasible: z.boolean(),
  /** Estimated shortfall for budget-blocked slots only; omitted when budgetFeasible is true. */
  budgetShortfallInr: z.number().optional(),
  /** Slots left empty after selection (budget, empty pool, or soft constraints). */
  unfilledSlots: z.array(z.enum(['breakfast', 'lunch', 'snack', 'dinner'])).default([]),
  /** Per-slot reason for emptiness - drives UI copy so we don't blame budget for empty pools. */
  unfilledReasons: z
    .object({
      breakfast: z.enum(['no_candidates', 'budget', 'constraints']).optional(),
      lunch: z.enum(['no_candidates', 'budget', 'constraints']).optional(),
      snack: z.enum(['no_candidates', 'budget', 'constraints']).optional(),
      dinner: z.enum(['no_candidates', 'budget', 'constraints']).optional(),
    })
    .default({}),
  /** Count of distinct real restaurantIds across filled slots - see nutritionPlannerAgent. */
  restaurantCount: z.number().int().min(0),
  /** True when filled slots span more than one restaurant - each such slot needs its own separate cart/order (see buildSwiggyCartForMeal, which is single-restaurant per call). */
  multiRestaurant: z.boolean(),
  confidence: z.number().min(0).max(1),
  summary: z.string(),
  explainability: z.array(z.string()),
});

export type DailyPlan = z.infer<typeof DailyPlanSchema>;

export const AgentEventSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  type: z.enum([
    'RestaurantClosed',
    'MenuChanged',
    'CouponFound',
    'MealRejected',
    'BudgetExceeded',
    'ProteinMissed',
    'GymDetected',
    'DeliveryDelayed',
    'RestaurantOpened',
    'WeatherChanged',
    'PlanGenerated',
    'PlanReplanned',
    'OrderExecutionStarted',
    'OrderExecutionStep',
    'OrderExecutionBlocked',
  ]),
  message: z.string(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type AgentEvent = z.infer<typeof AgentEventSchema>;

export interface EngineContext {
  goals: GoalContext;
  memories: MemorySignal[];
  candidateMeals: MealRecommendation[];
  events: AgentEvent[];
  state: AgentState;
}

export interface AgentModule<TInput, TOutput> {
  name: string;
  run: (input: TInput) => Promise<TOutput>;
}
