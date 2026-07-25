'use client';

import Image from 'next/image';
import { Check, Clock } from 'lucide-react';
import { CardSkeleton } from '@/components/shared/card-skeleton';
import { useSwiggyMenu, useSwiggyRestaurants, useSwiggyStatus } from '@/hooks/use-swiggy';
import { buildDeliveryByRestaurant, mapMenuItemToRecommendation } from '@/components/nourish/meal-mapping';
import type { SearchFilter } from '@/components/nourish/home-header';
import type { MealEntry, MealRecommendation, MenuItem, Restaurant } from '@/types';
import { cn } from '@/lib/utils';
import { formatCalories, formatCurrency, formatGrams } from '@/utils/format';

const MEAL_LABEL: Record<MealEntry['type'], string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snack: 'Snack',
  dinner: 'Dinner',
};

type MealStatus = 'done' | 'next' | 'later';

const FILTER_TO_MENU_QUERY: Record<SearchFilter, string> = {
  all: 'healthy',
  'high-protein': 'high protein',
  'under-budget': 'value meal',
  vegetarian: 'veg',
  'quick-delivery': 'quick bite',
};

const SLOT_TYPES: MealEntry['type'][] = ['breakfast', 'lunch', 'snack', 'dinner'];
const SLOT_TIMES = ['08:00', '13:00', '16:30', '20:00'];

function toMealEntry(meal: MealRecommendation, index: number): MealEntry {
  return {
    id: `today-${meal.id}-${index}`,
    type: SLOT_TYPES[index] ?? 'dinner',
    title: meal.name,
    restaurantName: meal.restaurantName,
    calories: meal.calories,
    proteinGrams: meal.proteinGrams,
    isEstimated: meal.isEstimated,
    isThali: meal.isThali,
    price: meal.price,
    scheduledAt: SLOT_TIMES[index] ?? '20:00',
    ordered: index < 2,
    imageUrl: meal.imageUrl,
  };
}

function mapMenuToTodayPlan(items: MenuItem[], restaurants: Restaurant[]): MealEntry[] {
  const deliveryByRestaurant = buildDeliveryByRestaurant(restaurants);
  const candidates = items.map((item, index) =>
    mapMenuItemToRecommendation(index, item, deliveryByRestaurant.get(item.restaurantId)),
  );

  // Simple slot fit, mirroring the engine's plausibleSlots: real thali items
  // and "meal"-shaped names go to lunch/dinner first since a thali standing
  // in for breakfast/snack would be an unrealistic serving size.
  const isMainMealShaped = (meal: MealRecommendation) =>
    meal.isThali || /(bowl|curry|rice|plate|tikka|grilled|biryani)/i.test(meal.name);

  const mainMealCandidates = candidates.filter(isMainMealShaped);
  const otherCandidates = candidates.filter((meal) => !isMainMealShaped(meal));

  // breakfast, lunch, snack, dinner - lunch/dinner prefer main-meal-shaped
  // candidates (real thalis included), breakfast/snack prefer the rest.
  // Each pick is removed from both pools so no meal fills two slots.
  const slotPreference: Array<MealRecommendation[][]> = [
    [otherCandidates, mainMealCandidates],
    [mainMealCandidates, otherCandidates],
    [otherCandidates, mainMealCandidates],
    [mainMealCandidates, otherCandidates],
  ];

  const usedIds = new Set<string>();
  const ordered: MealRecommendation[] = [];

  for (const pools of slotPreference) {
    const pick = pools.flat().find((meal) => !usedIds.has(meal.id));
    if (!pick) continue;
    usedIds.add(pick.id);
    ordered.push(pick);
  }

  return ordered.map(toMealEntry);
}

function getStatus(meals: MealEntry[], index: number): MealStatus {
  const nextIndex = meals.findIndex((m) => !m.ordered);
  if (meals[index].ordered) return 'done';
  if (index === nextIndex) return 'next';
  return 'later';
}

function StatusBadge({ status, type }: { status: MealStatus; type: MealEntry['type'] }) {
  if (status === 'done') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#22C55E]">
        <Check className="size-3.5" />
        Done
      </span>
    );
  }
  if (status === 'next') {
    return (
      <span className="rounded-md bg-[#FC8019]/15 px-2 py-0.5 text-xs font-semibold text-[#FC8019]">
        Up next · {MEAL_LABEL[type]}
      </span>
    );
  }
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
      <Clock className="size-3.5" />
      {MEAL_LABEL[type]}
    </span>
  );
}

interface TodayPlanProps {
  meals: MealEntry[];
  searchQuery: string;
  activeFilter: SearchFilter;
  maxBudget: number;
  vegOnly: boolean;
}

export function TodayPlan({
  meals: fallbackMeals,
  searchQuery,
  activeFilter,
  maxBudget,
  vegOnly,
}: TodayPlanProps) {
  const statusQuery = useSwiggyStatus();
  const connected = statusQuery.data?.connected ?? false;
  const menuQueryValue = searchQuery.trim() || FILTER_TO_MENU_QUERY[activeFilter];
  const menuQuery = useSwiggyMenu(connected, menuQueryValue);
  const restaurantsQuery = useSwiggyRestaurants(connected, menuQueryValue);

  if (statusQuery.isLoading || (connected && menuQuery.isLoading)) {
    return <CardSkeleton />;
  }

  const liveMeals =
    connected && !menuQuery.isError
      ? mapMenuToTodayPlan(menuQuery.data?.items ?? [], restaurantsQuery.data?.restaurants ?? [])
      : [];
  const baseMeals = liveMeals.length > 0 ? liveMeals : fallbackMeals;
  const meals = baseMeals
    .filter((meal) => meal.price <= maxBudget)
    .filter((meal) => (!vegOnly ? true : meal.title.toLowerCase().includes('paneer') || meal.title.toLowerCase().includes('tofu') || meal.title.toLowerCase().includes('veg') || meal.title.toLowerCase().includes('yogurt')));

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Today&apos;s plan</h2>
        <p className="text-muted-foreground text-sm">
          {meals.length} meals scheduled {connected ? '· live from Swiggy' : '· using saved plan'}
        </p>
      </div>

      <div className="divide-y divide-white/6 overflow-hidden rounded-xl ring-1 ring-white/6">
        {meals.map((meal, index) => {
          const status = getStatus(meals, index);
          return (
            <article
              key={meal.id}
              className={cn(
                'bg-card flex gap-4 p-4 transition-colors',
                status === 'next' && 'bg-[#FC8019]/[0.04]',
              )}
            >
              <div className="relative size-16 shrink-0 overflow-hidden rounded-lg">
                {meal.imageUrl ? (
                  <Image
                    src={meal.imageUrl}
                    alt={meal.title}
                    fill
                    className="object-cover"
                    sizes="64px"
                    unoptimized
                  />
                ) : (
                  <div className="bg-muted size-full" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {meal.isThali && (
                      <span className="mb-0.5 inline-block rounded bg-[#FC8019]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#FC8019]">
                        THALI
                      </span>
                    )}
                    <p className="truncate font-medium">{meal.title}</p>
                    <p className="text-muted-foreground mt-0.5 truncate text-sm">
                      {meal.restaurantName || 'Restaurant unknown'} · {meal.scheduledAt}
                    </p>
                  </div>
                  <StatusBadge status={status} type={meal.type} />
                </div>
                <p className="text-muted-foreground mt-2 text-xs">
                  {meal.isEstimated
                    ? `${formatGrams(meal.proteinGrams)} protein (est.) · ${formatCalories(meal.calories)} (est.) · `
                    : 'Nutrition estimate unavailable · '}
                  {formatCurrency(meal.price)}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
