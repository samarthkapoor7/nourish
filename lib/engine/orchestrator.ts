import { randomUUID } from 'crypto';
import {
  executionAgent,
  goalAgent,
  mealRankingAgent,
  memoryAgent,
  nutritionPlannerAgent,
  restaurantDiscoveryAgent,
} from '@/lib/engine/agents';
import type { AgentEvent, AgentState, DailyPlan } from '@/lib/engine/types';

function nowIso() {
  return new Date().toISOString();
}

function feedEvent(type: AgentEvent['type'], message: string): AgentEvent {
  return {
    id: randomUUID(),
    timestamp: nowIso(),
    type,
    message,
  };
}

export interface EngineRunResult {
  state: AgentState;
  plan: DailyPlan;
  confidence: number;
  feed: AgentEvent[];
  queue: string[];
  explainability: string[];
  checkoutUrl: string;
}

export async function runNourishPlanningCycle(input: {
  userId?: string;
  query?: string;
  vegOnly?: boolean;
}): Promise<EngineRunResult> {
  const feed: AgentEvent[] = [];
  const queue = [
    'Scan nearby restaurants',
    'Estimate delivery times',
    'Optimize protein per rupee',
    'Balance macros',
    'Check yesterday meals',
    'Detect discounts',
    'Build meal timeline',
    'Prepare Swiggy cart',
  ];

  feed.push(feedEvent('PlanGenerated', 'Loaded your nutrition goals'));
  const goals = await goalAgent.run({ userId: input.userId });

  feed.push(feedEvent('PlanGenerated', 'Loaded memory preferences'));
  const memories = await memoryAgent.run({ userId: goals.userId });

  feed.push(feedEvent('PlanGenerated', 'Scanning nearby restaurants and menus'));
  // Slot-flavored queries so breakfast/snack aren't starved when the base
  // query (e.g. "high protein") only returns lunch-shaped bowls/meals.
  const baseQuery = input.query ?? 'high protein';
  const slotQueries = [
    `${baseQuery} breakfast`,
    `${baseQuery} lunch`,
    `${baseQuery} snack`,
    `${baseQuery} dinner`,
  ];
  const discoveredBatches = await Promise.all(
    slotQueries.map((query) => restaurantDiscoveryAgent.run({ query, vegOnly: input.vegOnly })),
  );
  const seen = new Set<string>();
  const candidates = discoveredBatches.flat().filter((meal) => {
    const key = meal.itemId ? `${meal.restaurantId}:${meal.itemId}` : meal.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  feed.push(
    feedEvent(
      'PlanGenerated',
      `Compared ${candidates.length} candidate dishes from nearby restaurants`,
    ),
  );

  const rejectedLowProtein = candidates.filter((meal) => meal.proteinGrams < 20).length;
  if (rejectedLowProtein > 0) {
    feed.push(feedEvent('ProteinMissed', `Rejected ${rejectedLowProtein} low-protein meals`));
  }
  // The old "Rejected N over-budget meals" line here (price > 45% of daily
  // budget) never actually filtered anything from `candidates` - it was
  // informational-only text that read like enforcement. Real budget
  // enforcement now happens in nutritionPlannerAgent (selectDailyMealCombination),
  // whose result is reported truthfully below via plan.budgetFeasible.

  const ranked = await mealRankingAgent.run({ candidates, goals, memories });
  feed.push(feedEvent('PlanGenerated', 'Ranked meals by protein density and budget fit'));

  const plan = await nutritionPlannerAgent.run({ ranked, goals });

  if (!plan.budgetFeasible) {
    feed.push(
      feedEvent(
        'BudgetExceeded',
        `No meal combination fit your ₹${goals.budgetInr} daily budget - short by roughly ₹${plan.budgetShortfallInr ?? '?'}. Plan is incomplete rather than over budget.`,
      ),
    );
  } else if ((plan.unfilledSlots?.length ?? 0) > 0) {
    feed.push(
      feedEvent(
        'PlanGenerated',
        `Plan incomplete for ${plan.unfilledSlots.join(', ')} - not a budget failure (see unfilledReasons).`,
      ),
    );
  }

  feed.push(feedEvent('PlanGenerated', `Daily plan completed (${Math.round(plan.confidence * 100)}% confidence)`));

  const execution = await executionAgent.run({ plan });
  feed.push(...execution.steps);

  return {
    state: 'waiting_approval',
    plan,
    confidence: plan.confidence,
    feed,
    queue,
    explainability: plan.explainability,
    checkoutUrl: execution.checkoutUrl,
  };
}
