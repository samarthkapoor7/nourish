import { isThaliMeal } from '@/lib/engine/bundling';
import type { MealRecommendation, MenuItem } from '@/types';

/**
 * Maps a real Swiggy menu item (from useSwiggyMenu) to the display shape
 * both meal-picks.tsx and today-plan.tsx render. Shared so there's exactly
 * one place that decides how a MenuItem becomes a MealRecommendation -
 * previously each file had its own copy.
 */
export function mapMenuItemToRecommendation(index: number, item: MenuItem): MealRecommendation {
  const derivedEta = 15 + (index % 5) * 3;
  const hasEstimate =
    item.isEstimated === true && typeof item.calories === 'number' && typeof item.proteinGrams === 'number';
  const calories = hasEstimate ? item.calories! : 0;
  const proteinGrams = hasEstimate ? item.proteinGrams! : 0;

  return {
    id: `swiggy-${item.restaurantId}-${item.id}-${index}`,
    restaurantId: item.restaurantId,
    itemId: item.id,
    name: item.name,
    restaurantName: item.restaurantName,
    imageUrl:
      item.imageUrl ??
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&h=400&fit=crop',
    rating: Number((4.2 + (index % 6) * 0.1).toFixed(1)),
    etaMinutes: derivedEta,
    distanceKm: Number((0.9 + index * 0.18).toFixed(1)),
    calories,
    proteinGrams,
    carbsGrams: item.carbsGrams,
    fatGrams: item.fatGrams,
    price: item.price,
    isVeg: Boolean(item.isVeg),
    healthScore: Math.max(74, Math.min(96, 86 + (index % 4) * 3 - (item.price > 350 ? 4 : 0))),
    isEstimated: hasEstimate,
    isThali: isThaliMeal({ name: item.name }, item.description),
    tags: [
      hasEstimate && proteinGrams >= 36 ? 'high-protein' : '',
      item.price <= 300 ? 'under-budget' : '',
      item.isVeg ? 'vegetarian' : '',
      derivedEta <= 20 ? 'quick-delivery' : '',
    ].filter(Boolean),
  };
}
