/**
 * Standalone regression check for the cross-restaurant reasoning added to
 * selectDailyMealCombination (lib/engine/scoring.ts), run with
 * `npm run test:cross-restaurant`. No test framework is configured in this
 * repo - see scripts/test-budget-selection.ts for the sibling check that
 * caught the duplicate-slot bug in the same selection path.
 *
 * Assumed slot schedule inside scoring.ts (not exported, mirrored here only
 * as a comment for context): breakfast 08:00, lunch 13:00, snack 16:30,
 * dinner 20:00 - i.e. ~300/210/210 minute gaps between adjacent slots.
 */
import { selectDailyMealCombination } from '../lib/engine/scoring';
import type { GoalContext, RankedMeal } from '../lib/engine/types';

let failures = 0;

function assert(condition: boolean, message: string) {
  if (!condition) {
    failures += 1;
    console.error(`FAIL: ${message}`);
  } else {
    console.log(`PASS: ${message}`);
  }
}

function meal(
  partial: Partial<RankedMeal> & {
    id: string;
    restaurantId: string;
    name: string;
    price: number;
    calories: number;
    proteinGrams: number;
  },
): RankedMeal {
  return {
    itemId: `i-${partial.id}`,
    restaurantName: `Restaurant ${partial.restaurantId}`,
    isVeg: true,
    carbsGrams: 40,
    fatGrams: 15,
    isEstimated: true,
    etaMinutes: 30,
    score: 80,
    confidence: 0.8,
    reasons: [],
    ...partial,
  };
}

const goals: GoalContext = {
  userId: 'u1',
  calories: 2000,
  proteinGrams: 120,
  carbsGrams: 220,
  fatGrams: 70,
  budgetInr: 2000,
  diet: 'vegetarian-flex',
  allergies: [],
  generatedAt: new Date().toISOString(),
};

// --- Test (a): cross-restaurant SHOULD win - large budget saving only available by switching ---
{
  const ranked: RankedMeal[] = [
    meal({ id: 'r1-breakfast', restaurantId: 'R1', name: 'Omelette Toast', price: 100, calories: 300, proteinGrams: 18 }),
    meal({ id: 'r1-lunch', restaurantId: 'R1', name: 'Veg Thali Meal', price: 300, calories: 700, proteinGrams: 30 }),
    meal({ id: 'r1-snack', restaurantId: 'R1', name: 'Protein Bar Snack', price: 60, calories: 200, proteinGrams: 15 }),
    meal({ id: 'r1-dinner', restaurantId: 'R1', name: 'Grilled Chicken Tikka Dinner', price: 320, calories: 680, proteinGrams: 45 }),
    // R2's lunch is far cheaper for a very similar macro profile - a real budget win.
    meal({ id: 'r2-lunch', restaurantId: 'R2', name: 'Paneer Rice Bowl', price: 150, calories: 690, proteinGrams: 29 }),
  ].sort((a, b) => b.score - a.score);

  const result = selectDailyMealCombination(ranked, goals);
  const filled = [result.breakfast, result.lunch, result.snack, result.dinner].filter(
    (m): m is RankedMeal => m !== undefined,
  );

  assert(result.lunch?.restaurantId === 'R2', 'switches lunch to the cheaper R2 option when the saving is large');
  const ids = filled.map((m) => m.id);
  assert(new Set(ids).size === ids.length, 'still no meal selected for more than one slot after switching');
}

// --- Test (b1): cross-restaurant should NOT win - improvement too marginal ---
{
  const ranked: RankedMeal[] = [
    meal({ id: 'r1-breakfast', restaurantId: 'R1', name: 'Omelette Toast', price: 100, calories: 300, proteinGrams: 18 }),
    meal({ id: 'r1-lunch', restaurantId: 'R1', name: 'Veg Thali Meal', price: 300, calories: 700, proteinGrams: 30 }),
    meal({ id: 'r1-snack', restaurantId: 'R1', name: 'Protein Bar Snack', price: 60, calories: 200, proteinGrams: 15 }),
    meal({ id: 'r1-dinner', restaurantId: 'R1', name: 'Grilled Chicken Tikka Dinner', price: 320, calories: 680, proteinGrams: 45 }),
    // R2's lunch is only marginally cheaper/better - under both thresholds.
    meal({ id: 'r2-lunch', restaurantId: 'R2', name: 'Paneer Rice Bowl', price: 290, calories: 705, proteinGrams: 30 }),
  ].sort((a, b) => b.score - a.score);

  const result = selectDailyMealCombination(ranked, goals);

  assert(result.lunch?.restaurantId === 'R1', 'stays with R1 for lunch when the R2 alternative is only marginally better');
}

// --- Test (b2): cross-restaurant should NOT win - would violate delivery-time realism ---
{
  const ranked: RankedMeal[] = [
    meal({ id: 'r1-breakfast', restaurantId: 'R1', name: 'Omelette Toast', price: 100, calories: 300, proteinGrams: 18 }),
    meal({ id: 'r1-lunch', restaurantId: 'R1', name: 'Veg Thali Meal', price: 300, calories: 700, proteinGrams: 30 }),
    meal({ id: 'r1-snack', restaurantId: 'R1', name: 'Protein Bar Snack', price: 60, calories: 200, proteinGrams: 15 }),
    meal({ id: 'r1-dinner', restaurantId: 'R1', name: 'Grilled Chicken Tikka Dinner', price: 320, calories: 680, proteinGrams: 45 }),
    // R2's dinner is a big budget win on paper, but has an exaggerated
    // 220-minute ETA (unrealistic for real Swiggy delivery, chosen
    // deliberately to exceed the ~210-minute snack<->dinner schedule gap and
    // force the realism check on THIS candidate to actually trigger, rather
    // than relying on borderline real-world ETAs).
    meal({ id: 'r2-dinner', restaurantId: 'R2', name: 'Chicken Biryani', price: 200, calories: 690, proteinGrams: 44, etaMinutes: 220 }),
  ].sort((a, b) => b.score - a.score);

  const result = selectDailyMealCombination(ranked, goals);

  assert(
    result.dinner?.restaurantId === 'R1',
    'keeps dinner at R1 despite R2 being cheaper, because switching would violate delivery-time realism vs. snack',
  );
}

// --- Test (c): dedup + budget feasibility/shortfall still correct across multiple restaurants ---
{
  const ranked: RankedMeal[] = [
    meal({ id: 'r1-breakfast', restaurantId: 'R1', name: 'Omelette Toast', price: 300, calories: 300, proteinGrams: 18 }),
    meal({ id: 'r2-lunch', restaurantId: 'R2', name: 'Veg Thali Meal', price: 300, calories: 700, proteinGrams: 30 }),
    meal({ id: 'r3-dinner', restaurantId: 'R3', name: 'Grilled Chicken Tikka Dinner', price: 300, calories: 680, proteinGrams: 45 }),
    // Deliberately no affordable snack candidate - budget is tight enough that all three
    // main meals plus any snack would exceed it.
    meal({ id: 'r1-snack', restaurantId: 'R1', name: 'Protein Bar Snack', price: 300, calories: 200, proteinGrams: 15 }),
  ].sort((a, b) => b.score - a.score);

  const tightGoals: GoalContext = { ...goals, budgetInr: 900 };
  const result = selectDailyMealCombination(ranked, tightGoals);
  const filled = [result.breakfast, result.lunch, result.snack, result.dinner].filter(
    (m): m is RankedMeal => m !== undefined,
  );
  const restaurantIds = new Set(filled.map((m) => m.restaurantId));
  const ids = filled.map((m) => m.id);
  const spend = filled.reduce((sum, m) => sum + m.price, 0);

  assert(restaurantIds.size >= 2, `plan spans multiple restaurants (got ${[...restaurantIds].join(', ')})`);
  assert(new Set(ids).size === ids.length, 'no duplicate meal across slots in a multi-restaurant plan');
  assert(spend <= tightGoals.budgetInr, `spend (₹${spend}) stays within the tight budget (₹${tightGoals.budgetInr})`);
  assert(result.budgetFeasible === false, 'correctly reports infeasible when the 4th slot cannot be afforded');
  assert(
    typeof result.budgetShortfallInr === 'number' && result.budgetShortfallInr > 0,
    'reports a positive shortfall in the multi-restaurant infeasible case',
  );
}

if (failures > 0) {
  console.error(`\n${failures} assertion(s) failed.`);
  process.exit(1);
}

console.log('\nAll cross-restaurant selection regression checks passed.');
