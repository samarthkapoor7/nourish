/**
 * Standalone regression check for isThaliMeal (lib/engine/bundling.ts), run
 * with `npm run test:meal-bundling`. No test framework is configured in
 * this repo - see scripts/test-budget-selection.ts for the sibling check.
 *
 * isThaliMeal only recognizes a real, single, already-purchasable Swiggy
 * menu item as a thali/combo from its own name/description - it must never
 * construct one by combining separate dishes (an earlier version of this
 * file did exactly that, picking and summing separate dal/sabzi/roti/rice
 * items; that's the wrong behavior and was removed).
 */
import { isThaliMeal } from '../lib/engine/bundling';

let failures = 0;

function assert(condition: boolean, message: string) {
  if (!condition) {
    failures += 1;
    console.error(`FAIL: ${message}`);
  } else {
    console.log(`PASS: ${message}`);
  }
}

assert(isThaliMeal({ name: 'Veg Thali' }) === true, 'recognizes "Veg Thali" by name');
assert(isThaliMeal({ name: 'North Indian Thaali Special' }) === true, 'recognizes "Thaali" spelling variant');
assert(isThaliMeal({ name: 'Executive Meal Box' }) === true, 'recognizes "Meal Box" as a combo');
assert(
  isThaliMeal({ name: 'Paneer Butter Masala' }, 'A rich, creamy paneer curry - part of our combo thali') === true,
  'recognizes a thali mentioned only in the description, not the name',
);

assert(isThaliMeal({ name: 'Paneer Butter Masala' }) === false, 'a single curry dish is not a thali');
assert(isThaliMeal({ name: 'Dal Tadka' }) === false, 'a single dal dish is not a thali');
assert(isThaliMeal({ name: 'Butter Naan' }) === false, 'a single bread item is not a thali');
assert(isThaliMeal({ name: 'Jeera Rice' }) === false, 'a single rice item is not a thali');
assert(
  isThaliMeal({ name: 'Chicken Biryani' }, 'Served with raita and salad') === false,
  'a biryani with sides in its description is still not a thali',
);

if (failures > 0) {
  console.error(`\n${failures} assertion(s) failed.`);
  process.exit(1);
}

console.log('\nAll thali-detection regression checks passed.');
