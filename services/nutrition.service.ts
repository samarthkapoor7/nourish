import 'server-only';
import { z } from 'zod';
import { gemini } from '@/lib/ai/client';
import { AI_CONFIG } from '@/lib/ai/config';
import { createAdminClient } from '@/lib/supabase/admin';

const TABLE = 'dish_nutrition_estimates';
const BATCH_SIZE = 20;

export interface DishNutritionInput {
  restaurantId: string;
  itemId: string;
  name: string;
  restaurantName: string;
  description?: string;
  isVeg?: boolean;
}

export interface DishNutritionEstimate {
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  isEstimated: true;
}

/** Stable cache key - Swiggy's own (restaurantId, itemId) pair. */
export function dishNutritionKey(input: { restaurantId: string; itemId: string }): string {
  return `${input.restaurantId || 'unknown'}::${input.itemId || 'unknown'}`;
}

const EstimateSchema = z.object({
  key: z.string(),
  calories: z.number().positive(),
  proteinGrams: z.number().nonnegative(),
  carbsGrams: z.number().nonnegative(),
  fatGrams: z.number().nonnegative(),
});
const EstimateArraySchema = z.array(EstimateSchema);

function buildPrompt(items: DishNutritionInput[]): string {
  const list = items
    .map((item, index) => {
      const veg = item.isVeg === true ? ' (veg)' : item.isVeg === false ? ' (non-veg)' : '';
      const desc = item.description ? ` — ${item.description}` : '';
      return `${index}. "${item.name}"${veg} from ${item.restaurantName}${desc}`;
    })
    .join('\n');

  return `You are a nutrition estimator for Indian restaurant delivery dishes. For each dish below, estimate ONE realistic serving's calories, protein, carbs, and fat as sold by the restaurant. These are rough estimates for a food-ordering app (clearly labeled "estimated" to the user), not medical advice - reasonable ballpark figures are fine.

Dishes:
${list}

Return ONLY a JSON array, one object per dish in the same order, matching this schema exactly (no markdown, no extra text):
[{ "key": "<index as a string>", "calories": <number>, "proteinGrams": <number>, "carbsGrams": <number>, "fatGrams": <number> }]`;
}

async function estimateBatch(
  items: DishNutritionInput[],
): Promise<Map<number, Omit<DishNutritionEstimate, 'isEstimated'>>> {
  const response = await gemini.models.generateContent({
    model: AI_CONFIG.model,
    contents: [{ role: 'user', parts: [{ text: buildPrompt(items) }] }],
    config: {
      maxOutputTokens: 2048,
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  });

  const text = response.text ?? '';
  if (!text) throw new Error('Gemini returned an empty nutrition estimate response');

  const cleaned = text.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
  const parsed = EstimateArraySchema.parse(JSON.parse(cleaned));

  const results = new Map<number, Omit<DishNutritionEstimate, 'isEstimated'>>();
  for (const entry of parsed) {
    const index = Number.parseInt(entry.key, 10);
    if (Number.isNaN(index)) continue;
    results.set(index, {
      calories: Math.round(entry.calories),
      proteinGrams: Math.round(entry.proteinGrams),
      carbsGrams: Math.round(entry.carbsGrams),
      fatGrams: Math.round(entry.fatGrams),
    });
  }
  return results;
}

interface CachedRow {
  dish_key: string;
  calories: number;
  protein_grams: number;
  carbs_grams: number;
  fat_grams: number;
}

/**
 * Estimates macros for real Swiggy menu items via the LLM, batching
 * uncached dishes into one call per BATCH_SIZE items (never one call per
 * item) and checking a persistent Supabase cache first so repeated views
 * of the same (restaurantId, itemId) never re-trigger the LLM. Dishes the
 * LLM fails to estimate are simply absent from the result - callers must
 * not fabricate a fallback number.
 */
export async function getDishNutritionEstimates(
  inputs: DishNutritionInput[],
): Promise<Map<string, DishNutritionEstimate>> {
  const results = new Map<string, DishNutritionEstimate>();
  if (inputs.length === 0) return results;

  const uniqueByKey = new Map<string, DishNutritionInput>();
  for (const input of inputs) {
    if (!input.restaurantId || !input.itemId) continue;
    uniqueByKey.set(dishNutritionKey(input), input);
  }
  if (uniqueByKey.size === 0) return results;

  const admin = createAdminClient();
  const keys = [...uniqueByKey.keys()];

  const { data: cached } = await admin
    .from(TABLE)
    .select('dish_key, calories, protein_grams, carbs_grams, fat_grams')
    .in('dish_key', keys);

  for (const row of (cached ?? []) as CachedRow[]) {
    results.set(row.dish_key, {
      calories: Number(row.calories),
      proteinGrams: Number(row.protein_grams),
      carbsGrams: Number(row.carbs_grams),
      fatGrams: Number(row.fat_grams),
      isEstimated: true,
    });
  }

  const uncached = [...uniqueByKey.entries()].filter(([key]) => !results.has(key));

  for (let i = 0; i < uncached.length; i += BATCH_SIZE) {
    const batch = uncached.slice(i, i + BATCH_SIZE);

    try {
      const estimates = await estimateBatch(batch.map(([, input]) => input));
      const rows: Record<string, unknown>[] = [];

      batch.forEach(([key, input], index) => {
        const estimate = estimates.get(index);
        if (!estimate) return;

        results.set(key, { ...estimate, isEstimated: true });
        rows.push({
          dish_key: key,
          restaurant_id: input.restaurantId,
          item_id: input.itemId,
          dish_name: input.name,
          restaurant_name: input.restaurantName,
          calories: estimate.calories,
          protein_grams: estimate.proteinGrams,
          carbs_grams: estimate.carbsGrams,
          fat_grams: estimate.fatGrams,
          model: AI_CONFIG.model,
        });
      });

      if (rows.length > 0) {
        await admin.from(TABLE).upsert(rows, { onConflict: 'dish_key' });
      }
    } catch {
      // A failed batch leaves those dishes without an estimate rather than
      // a fabricated number - callers (e.g. mapMenuToRecommendation) must
      // handle the gap instead of assuming every input key resolves.
    }
  }

  return results;
}
