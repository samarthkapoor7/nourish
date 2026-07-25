/**
 * Standalone regression check for selectDailyMealCombination
 * (lib/engine/scoring.ts). No test framework is configured in this repo -
 * this is a plain assertion script, run with `npm run test:budget-selection`.
 *
 * Exists specifically because an early version of selectDailyMealCombination
 * let the same real dish get picked for two different slots (nothing
 * excluded an already-chosen meal from other slots' candidate pools) - see
 * Test 1 below. Item 5's thali/bundling work touches this same selection
 * path, so keep this passing.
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
    name: string;
    price: number;
    calories: number;
    proteinGrams: number;
  },
): RankedMeal {
  return {
    restaurantId: `r-${partial.id}`,
    itemId: `i-${partial.id}`,
    restaurantName: `Restaurant ${partial.id}`,
    isVeg: true,
    carbsGrams: 40,
    fatGrams: 15,
    isEstimated: true,
    etaMinutes: 25,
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
  budgetInr: 600,
  diet: 'vegetarian-flex',
  allergies: [],
  generatedAt: new Date().toISOString(),
};

// Deliberately includes a dish whose name matches both the breakfast
// ("yogurt") and lunch ("bowl") keyword patterns, and whose restaurant name
// coincidentally contains "oats" too (matches breakfast again) - this is
// the exact shape that reproduced the duplicate-slot bug: a single dish
// eligible for multiple slots, ranked top by score in every one of them.
const ranked: RankedMeal[] = [
  meal({ id: 'oats', name: 'Greek Yogurt Bowl', price: 120, calories: 350, proteinGrams: 25 }),
  meal({ id: 'sandwich', name: 'Omelette Toast', price: 90, calories: 300, proteinGrams: 18 }),
  meal({ id: 'thali1', name: 'Veg Thali Meal', price: 220, calories: 700, proteinGrams: 30 }),
  meal({ id: 'thali2', name: 'Paneer Rice Bowl', price: 260, calories: 650, proteinGrams: 35 }),
  meal({ id: 'curry1', name: 'Butter Chicken Curry', price: 280, calories: 750, proteinGrams: 40 }),
  meal({ id: 'curry2', name: 'Grilled Chicken Tikka Dinner', price: 320, calories: 680, proteinGrams: 45 }),
  meal({ id: 'snackbar', name: 'Protein Bar Snack', price: 60, calories: 200, proteinGrams: 15 }),
  meal({ id: 'shake', name: 'Fruit Shake Snack', price: 80, calories: 180, proteinGrams: 8 }),
].sort((a, b) => b.score - a.score);

// --- Test 1: feasible budget - regression check for the duplicate-slot bug ---
{
  const result = selectDailyMealCombination(ranked, goals);
  const filled = [result.breakfast, result.lunch, result.snack, result.dinner].filter(
    (m): m is RankedMeal => m !== undefined,
  );

  assert(result.budgetFeasible === true, 'Test 1: feasible budget is reported as feasible');
  assert(filled.length === 4, 'Test 1: all four slots filled');

  const ids = filled.map((m) => m.id);
  const uniqueIds = new Set(ids);
  assert(
    uniqueIds.size === ids.length,
    `Test 1: no meal is selected for more than one slot (got: ${ids.join(', ')})`,
  );

  const spend = filled.reduce((sum, m) => sum + m.price, 0);
  assert(spend <= goals.budgetInr, `Test 1: total spend (₹${spend}) stays within budget (₹${goals.budgetInr})`);
}

// --- Test 2: infeasible budget - must not silently return an over-budget plan ---
{
  const tightGoals: GoalContext = { ...goals, budgetInr: 100 };
  const result = selectDailyMealCombination(ranked, tightGoals);
  const filled = [result.breakfast, result.lunch, result.snack, result.dinner].filter(
    (m): m is RankedMeal => m !== undefined,
  );
  const spend = filled.reduce((sum, m) => sum + m.price, 0);

  assert(result.budgetFeasible === false, 'Test 2: impossible budget is reported as infeasible');
  assert(result.unfilledSlots.length > 0, 'Test 2: at least one slot is left unfilled');
  assert(
    typeof result.budgetShortfallInr === 'number' && result.budgetShortfallInr > 0,
    'Test 2: a positive shortfall is reported',
  );
  assert(spend <= tightGoals.budgetInr, `Test 2: filled slots never exceed the budget (spend ₹${spend})`);
}

// --- Test 3: no candidates at all ---
{
  const result = selectDailyMealCombination([], goals);
  assert(result.budgetFeasible === true, 'Test 3: empty pools are not a budget failure');
  assert(result.budgetShortfallInr === undefined, 'Test 3: no rupee shortfall when nothing was priced');
  assert(result.unfilledSlots.length === 4, 'Test 3: all four slots unfilled with no candidates');
  assert(
    result.unfilledSlots.every((slot) => result.unfilledReasons[slot] === 'no_candidates'),
    'Test 3: every empty slot is marked no_candidates',
  );
}

// --- Test 4: lunch-only keyword shapes must still be eligible for dinner ---
// Reproduces the "Short by ₹0" / 1-of-4 screenshot: a high-protein bowl catalog
// used to fill lunch only, leave dinner/breakfast/snack empty, and report a
// fake ₹0 budget shortfall.
{
  const bowlsOnly: RankedMeal[] = [
    meal({ id: 'bowl1', name: 'Paneer Protein Bowl', price: 280, calories: 620, proteinGrams: 38, score: 90 }),
    meal({ id: 'bowl2', name: 'Quinoa Power Bowl', price: 260, calories: 580, proteinGrams: 32, score: 88 }),
    meal({ id: 'bowl3', name: 'Tofu Rice Bowl Meal', price: 240, calories: 540, proteinGrams: 28, score: 85 }),
    meal({ id: 'bowl4', name: 'Chicken Salad Bowl', price: 300, calories: 500, proteinGrams: 40, score: 92 }),
  ].sort((a, b) => b.score - a.score);

  const result = selectDailyMealCombination(bowlsOnly, goals);
  assert(result.lunch !== undefined, 'Test 4: lunch fills from bowl catalog');
  assert(result.dinner !== undefined, 'Test 4: dinner also fills from lunch-shaped bowls');
  assert(
    result.budgetShortfallInr === undefined || result.budgetFeasible,
    'Test 4: does not invent a ₹0 budget shortfall for empty snack/breakfast pools',
  );
  if (result.unfilledSlots.includes('breakfast')) {
    assert(
      result.unfilledReasons.breakfast === 'no_candidates',
      'Test 4: empty breakfast is no_candidates, not budget',
    );
  }
  if (result.unfilledSlots.includes('snack')) {
    assert(
      result.unfilledReasons.snack === 'no_candidates',
      'Test 4: empty snack is no_candidates, not budget',
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} assertion(s) failed.`);
  process.exit(1);
}

console.log('\nAll budget-selection regression checks passed.');
