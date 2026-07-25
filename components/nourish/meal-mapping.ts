import { isThaliMeal } from '@/lib/engine/bundling';
import type { MealRecommendation, MenuItem, Restaurant } from '@/types';

/** Real per-restaurant delivery data (see mapSwiggyRestaurant) - restaurant-grain, never per-dish. */
export interface RestaurantDeliveryInfo {
  etaMinutes: number;
  distanceKm?: number;
}

/** Same "unknown SLA" default parseEtaMinutes itself falls back to - not a new fabrication. */
const DEFAULT_ETA_MINUTES = 30;

/** Keys real restaurant delivery data (from useSwiggyRestaurants) by restaurantId for joining onto menu items. */
export function buildDeliveryByRestaurant(
  restaurants: Restaurant[],
): Map<string, RestaurantDeliveryInfo> {
  const map = new Map<string, RestaurantDeliveryInfo>();
  for (const restaurant of restaurants) {
    map.set(restaurant.id, {
      etaMinutes: restaurant.etaMinutes,
      distanceKm: restaurant.distanceKm,
    });
  }
  return map;
}

/**
 * Maps a real Swiggy menu item (from useSwiggyMenu) to the display shape
 * both meal-picks.tsx and today-plan.tsx render. Shared so there's exactly
 * one place that decides how a MenuItem becomes a MealRecommendation -
 * previously each file had its own copy.
 *
 * `delivery` is real per-restaurant ETA/distance (from useSwiggyRestaurants /
 * mapSwiggyRestaurant, keyed by restaurantId) - undefined only when that
 * restaurant wasn't present in the restaurant search results, in which case
 * we fall back to the same "unknown SLA" default the mappers themselves use,
 * never a per-dish fabrication.
 */
export function mapMenuItemToRecommendation(
  index: number,
  item: MenuItem,
  delivery?: RestaurantDeliveryInfo,
): MealRecommendation {
  const etaMinutes = delivery?.etaMinutes ?? DEFAULT_ETA_MINUTES;
  const hasEstimate =
    item.isEstimated === true &&
    typeof item.calories === 'number' &&
    typeof item.proteinGrams === 'number';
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
    etaMinutes,
    distanceKm: delivery?.distanceKm,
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
      etaMinutes <= 20 ? 'quick-delivery' : '',
    ].filter(Boolean),
  };
}
