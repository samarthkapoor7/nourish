'use client';

import { useState } from 'react';
import { Star, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { CardSkeleton } from '@/components/shared/card-skeleton';
import { ErrorState } from '@/components/shared/error-state';
import { SwiggyConnectPrompt, SwiggyFoodImage } from '@/components/swiggy/swiggy-ui';
import {
  isSwiggyCartCapError,
  useBuildSwiggyFoodCart,
  usePlaceSwiggyOrder,
  useSwiggyMenu,
  useSwiggyStatus,
  type SwiggyFoodCartResponse,
} from '@/hooks/use-swiggy';
import type { SearchFilter } from '@/components/nourish/home-header';
import type { MealRecommendation, MenuItem } from '@/types';
import { formatCalories, formatCurrency, formatGrams } from '@/utils/format';

interface MealPicksProps {
  searchQuery: string;
  activeFilter: SearchFilter;
  maxBudget: number;
  vegOnly: boolean;
  mealType: 'any' | 'breakfast' | 'lunch' | 'snack' | 'dinner';
  cuisine: 'any' | 'north indian' | 'south indian' | 'salad' | 'bowls' | 'continental';
  spiceLevel: 'mild' | 'medium' | 'spicy';
}

const FILTER_TO_MENU_QUERY: Record<SearchFilter, string> = {
  all: 'healthy',
  'high-protein': 'high protein',
  'under-budget': 'value meal',
  vegetarian: 'veg',
  'quick-delivery': 'quick bite',
};

function mapMenuToRecommendation(index: number, item: MenuItem): MealRecommendation {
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
    tags: [
      hasEstimate && proteinGrams >= 36 ? 'high-protein' : '',
      item.price <= 300 ? 'under-budget' : '',
      item.isVeg ? 'vegetarian' : '',
      derivedEta <= 20 ? 'quick-delivery' : '',
    ].filter(Boolean),
  };
}

function inferMealTypeTags(meal: MealRecommendation) {
  const text = `${meal.name} ${meal.restaurantName}`.toLowerCase();
  const tags: Array<'breakfast' | 'lunch' | 'snack' | 'dinner'> = [];
  if (/(yogurt|oats|omelette|pancake|parfait|toast)/.test(text)) tags.push('breakfast');
  if (/(bowl|thali|burrito|rice|plate|meal)/.test(text)) tags.push('lunch');
  if (/(shake|trail mix|snack|bar|fruit)/.test(text)) tags.push('snack');
  if (/(curry|dinner|tikka|grilled|stir fry|fish|chicken)/.test(text)) tags.push('dinner');
  return tags.length ? tags : ['lunch'];
}

function inferCuisineTags(meal: MealRecommendation) {
  const text = `${meal.name} ${meal.restaurantName}`.toLowerCase();
  const tags: MealPicksProps['cuisine'][] = [];
  if (/(paneer|tikka|thali|dal|roti|north)/.test(text)) tags.push('north indian');
  if (/(idli|dosa|sambar|south)/.test(text)) tags.push('south indian');
  if (/(salad|greens|lettuce)/.test(text)) tags.push('salad');
  if (/(bowl|quinoa|burrito)/.test(text)) tags.push('bowls');
  if (/(grilled|continental|salmon|steak|wrap)/.test(text)) tags.push('continental');
  return tags.length ? tags : ['bowls'];
}

function inferSpiceLevel(meal: MealRecommendation): 'mild' | 'medium' | 'spicy' {
  const text = `${meal.name} ${meal.restaurantName}`.toLowerCase();
  if (/(spicy|masala|tandoori|chettinad|peri peri)/.test(text)) return 'spicy';
  if (/(greek|yogurt|salad|parfait|mild)/.test(text)) return 'mild';
  return 'medium';
}

function applyFilter(
  meals: MealRecommendation[],
  searchQuery: string,
  activeFilter: SearchFilter,
  maxBudget: number,
  vegOnly: boolean,
  mealType: MealPicksProps['mealType'],
  cuisine: MealPicksProps['cuisine'],
  spiceLevel: MealPicksProps['spiceLevel'],
) {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = meals.filter((meal) => {
    const queryMatches =
      !normalizedQuery ||
      meal.name.toLowerCase().includes(normalizedQuery) ||
      meal.restaurantName.toLowerCase().includes(normalizedQuery) ||
      meal.tags?.some((tag) => tag.includes(normalizedQuery));

    const filterMatches =
      activeFilter === 'all' ||
      meal.tags?.includes(activeFilter) ||
      (activeFilter === 'vegetarian' && meal.isVeg) ||
      (activeFilter === 'under-budget' && meal.price <= maxBudget) ||
      (activeFilter === 'high-protein' && meal.proteinGrams >= 35) ||
      (activeFilter === 'quick-delivery' && meal.etaMinutes <= 20);

    const mealTypeMatches =
      mealType === 'any' ? true : inferMealTypeTags(meal).includes(mealType);

    const cuisineMatches =
      cuisine === 'any' ? true : inferCuisineTags(meal).includes(cuisine);

    const spiceMatches =
      spiceLevel === 'medium' ? true : inferSpiceLevel(meal) === spiceLevel;

    return (
      queryMatches &&
      filterMatches &&
      meal.price <= maxBudget &&
      (!vegOnly || meal.isVeg) &&
      mealTypeMatches &&
      cuisineMatches &&
      spiceMatches
    );
  });

  return [...filtered].sort((a, b) => {
    switch (activeFilter) {
      case 'high-protein':
        return b.proteinGrams - a.proteinGrams;
      case 'under-budget':
        return a.price - b.price;
      case 'quick-delivery':
        return a.etaMinutes - b.etaMinutes;
      case 'vegetarian':
        return b.healthScore - a.healthScore;
      default:
        return b.rating - a.rating;
    }
  });
}

function cartItemsSummary(cart: SwiggyFoodCartResponse['cart']) {
  return (cart.items ?? []).map((item, index) => (
    <div key={item.id ?? index} className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">
        {item.quantity ?? 1}× {item.name ?? 'Item'}
      </span>
      <span>{typeof item.price === 'number' ? formatCurrency(item.price) : '—'}</span>
    </div>
  ));
}

function DishCard({ meal }: { meal: MealRecommendation }) {
  const [cartState, setCartState] = useState<SwiggyFoodCartResponse | null>(null);
  const buildCart = useBuildSwiggyFoodCart();
  const placeOrder = usePlaceSwiggyOrder();

  const orderable = meal.restaurantId.length > 0 && meal.itemId.length > 0;

  const handleOrder = () => {
    if (!orderable) {
      toast.error("Couldn't verify which restaurant this dish is from - try a more specific search.");
      return;
    }
    buildCart.mutate(
      {
        restaurantId: meal.restaurantId,
        restaurantName: meal.restaurantName,
        itemId: meal.itemId,
        price: meal.price,
      },
      {
        onSuccess: (response) => setCartState(response),
        onError: (error) => {
          if (isSwiggyCartCapError(error)) {
            toast.error(error.message);
            return;
          }
          toast.error(error instanceof Error ? error.message : 'Could not add this to your Swiggy cart.');
        },
      },
    );
  };

  const handleConfirmOrder = () => {
    if (!cartState) return;
    placeOrder.mutate(cartState.restaurantId, {
      onSuccess: (response) => {
        toast.success(response.order.message ?? 'Swiggy order placed successfully');
        setCartState(null);
      },
      onError: (error) => {
        toast.error(error instanceof Error ? error.message : 'Could not place your Swiggy order.');
      },
    });
  };

  return (
    <article className="bg-card group overflow-hidden rounded-xl ring-1 ring-white/6 transition-shadow hover:ring-white/12">
      <div className="relative aspect-[4/3] overflow-hidden">
        <SwiggyFoodImage src={meal.imageUrl} alt={meal.name} />
        <div className="absolute top-2.5 left-2.5 flex gap-1.5">
          <Badge
            variant="secondary"
            className="h-5 rounded bg-black/60 px-1.5 text-[10px] text-white backdrop-blur-sm"
          >
            {meal.isVeg ? 'VEG' : 'NON-VEG'}
          </Badge>
        </div>
      </div>

      <div className="space-y-2 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{meal.name}</p>
            <p className="text-muted-foreground truncate text-xs">
              {meal.restaurantName || 'Restaurant unknown'}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium">
            <Star className="size-3 fill-[#FC8019] text-[#FC8019]" />
            {meal.rating.toFixed(1)}
          </span>
        </div>

        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {meal.isEstimated ? (
            <>
              <span title="Estimated by AI - Swiggy doesn't provide nutrition data">
                {formatCalories(meal.calories)} est.
              </span>
              <span>·</span>
              <span title="Estimated by AI - Swiggy doesn't provide nutrition data">
                {formatGrams(meal.proteinGrams)} est.
              </span>
              <span>·</span>
            </>
          ) : (
            <>
              <span className="italic">Nutrition estimate unavailable</span>
              <span>·</span>
            </>
          )}
          <span className="inline-flex items-center gap-0.5">
            <Timer className="size-3" />
            {meal.etaMinutes} mins
          </span>
        </div>

        <div className="flex items-center justify-between pt-1">
          <p className="text-sm font-semibold">{formatCurrency(meal.price)}</p>
          <Button
            size="sm"
            className="h-8 rounded-lg px-3 text-xs font-semibold"
            disabled={buildCart.isPending || !orderable}
            title={orderable ? undefined : "Couldn't verify which restaurant this dish is from"}
            onClick={handleOrder}
          >
            {buildCart.isPending ? 'Adding…' : orderable ? 'Order this' : 'Unavailable'}
          </Button>
        </div>
      </div>

      <Dialog open={cartState !== null} onOpenChange={(open) => !open && setCartState(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm your Swiggy order</DialogTitle>
            <DialogDescription>
              This places a real order on your Swiggy account - cash on delivery only.
            </DialogDescription>
          </DialogHeader>

          {cartState && (
            <div className="space-y-3">
              <p className="text-sm font-medium">{cartState.cart.restaurantName ?? meal.restaurantName}</p>
              <div className="space-y-1">{cartItemsSummary(cartState.cart)}</div>
              <div className="flex items-center justify-between border-t pt-2 text-sm font-semibold">
                <span>Total</span>
                <span>
                  {typeof cartState.cart.total === 'number'
                    ? formatCurrency(cartState.cart.total)
                    : formatCurrency(meal.price)}
                </span>
              </div>
              {cartState.cart.availablePaymentMethods && cartState.cart.availablePaymentMethods.length > 0 && (
                <p className="text-muted-foreground text-xs">
                  Payment: {cartState.cart.availablePaymentMethods[0]}
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setCartState(null)} disabled={placeOrder.isPending}>
              Cancel
            </Button>
            <Button onClick={handleConfirmOrder} disabled={placeOrder.isPending}>
              {placeOrder.isPending ? 'Placing order…' : 'Confirm and place order'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}

export function MealPicks({
  searchQuery,
  activeFilter,
  maxBudget,
  vegOnly,
  mealType,
  cuisine,
  spiceLevel,
}: MealPicksProps) {
  const statusQuery = useSwiggyStatus();
  const connected = statusQuery.data?.connected ?? false;

  const menuQueryValue = searchQuery.trim() || FILTER_TO_MENU_QUERY[activeFilter];
  const menuQuery = useSwiggyMenu(connected, menuQueryValue);

  if (statusQuery.isLoading || menuQuery.isLoading) return <CardSkeleton />;

  if (!connected) {
    return (
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Picks for you</h2>
          <p className="text-muted-foreground text-sm">Connect Swiggy to load live food options</p>
        </div>
        <SwiggyConnectPrompt
          title="Connect Swiggy for live food options"
          message="Use your Swiggy account to fetch real menu items based on filters and search."
        />
      </section>
    );
  }

  if (menuQuery.isError) {
    return (
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Picks for you</h2>
          <p className="text-muted-foreground text-sm">Could not load live menu items</p>
        </div>
        <ErrorState message={menuQuery.error.message} onRetry={() => menuQuery.refetch()} />
      </section>
    );
  }

  const liveMeals = (menuQuery.data?.items ?? []).map((item, index) =>
    mapMenuToRecommendation(index, item),
  );
  const meals = applyFilter(
    liveMeals,
    searchQuery,
    activeFilter,
    maxBudget,
    vegOnly,
    mealType,
    cuisine,
    spiceLevel,
  );

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Picks for you</h2>
          <p className="text-muted-foreground text-sm">
            {meals.length} live options matched
            {activeFilter !== 'all' ? ` · ${activeFilter.replace('-', ' ')}` : ''}
            {mealType !== 'any' ? ` · ${mealType}` : ''}
            {cuisine !== 'any' ? ` · ${cuisine}` : ''}
            {spiceLevel !== 'medium' ? ` · ${spiceLevel}` : ''}
          </p>
        </div>
      </div>

      {meals.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {meals.map((meal) => (
            <DishCard key={meal.id} meal={meal} />
          ))}
        </div>
      ) : (
        <div className="bg-card rounded-xl p-6 text-sm ring-1 ring-white/6">
          <p className="font-medium">No dishes found</p>
          <p className="text-muted-foreground mt-1">
            Try another search term or choose a different filter.
          </p>
        </div>
      )}
    </section>
  );
}
