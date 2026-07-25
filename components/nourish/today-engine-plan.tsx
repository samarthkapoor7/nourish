'use client';

import { useState } from 'react';
import { AlertTriangle, Store, Timer } from 'lucide-react';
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
  useSwiggyStatus,
  useTodayPlan,
  type SwiggyFoodCartResponse,
} from '@/hooks/use-swiggy';
import type { RankedMeal } from '@/lib/engine/types';
import { formatCalories, formatCurrency, formatGrams } from '@/utils/format';

const MEAL_LABEL: Record<'breakfast' | 'lunch' | 'snack' | 'dinner', string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snack: 'Snack',
  dinner: 'Dinner',
};

const SLOT_ORDER: Array<'breakfast' | 'lunch' | 'snack' | 'dinner'> = [
  'breakfast',
  'lunch',
  'snack',
  'dinner',
];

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

function MealSlotCard({ slot, meal }: { slot: (typeof SLOT_ORDER)[number]; meal?: RankedMeal }) {
  const [cartState, setCartState] = useState<SwiggyFoodCartResponse | null>(null);
  const buildCart = useBuildSwiggyFoodCart();
  const placeOrder = usePlaceSwiggyOrder();

  if (!meal) {
    return (
      <div className="bg-card flex items-center justify-between gap-3 rounded-xl p-4 ring-1 ring-white/6">
        <div>
          <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
            {MEAL_LABEL[slot]}
          </p>
          <p className="mt-1 text-sm">No meal fit your remaining budget for this slot</p>
        </div>
      </div>
    );
  }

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
    <div className="bg-card flex gap-4 rounded-xl p-4 ring-1 ring-white/6">
      <div className="relative size-16 shrink-0 overflow-hidden rounded-lg">
        <SwiggyFoodImage src={undefined} alt={meal.name} sizes="64px" />
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
              {MEAL_LABEL[slot]}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5">
              {meal.isThali && (
                <span className="inline-block rounded bg-[#FC8019]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#FC8019]">
                  THALI
                </span>
              )}
              <p className="truncate font-medium">{meal.name}</p>
            </div>
            <p className="text-muted-foreground mt-0.5 flex items-center gap-1 truncate text-sm">
              <Store className="size-3 shrink-0" />
              {meal.restaurantName || 'Restaurant unknown'}
              <span>·</span>
              <Timer className="size-3 shrink-0" />
              {meal.etaMinutes} min
            </p>
          </div>
          <p className="shrink-0 text-sm font-semibold">{formatCurrency(meal.price)}</p>
        </div>

        <p className="text-muted-foreground text-xs">
          {meal.isEstimated
            ? `${formatCalories(meal.calories)} est. · ${formatGrams(meal.proteinGrams)} protein est.`
            : 'Nutrition estimate unavailable'}
        </p>

        <div className="flex justify-end">
          <Button
            size="sm"
            className="h-8 rounded-lg px-3 text-xs font-semibold"
            disabled={buildCart.isPending || !orderable}
            title={orderable ? undefined : "Couldn't verify which restaurant this dish is from"}
            onClick={handleOrder}
          >
            {buildCart.isPending ? 'Adding…' : orderable ? 'Order this meal' : 'Unavailable'}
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
    </div>
  );
}

export function TodayEnginePlan() {
  const statusQuery = useSwiggyStatus();
  const connected = statusQuery.data?.connected ?? false;
  const planQuery = useTodayPlan(connected, 'high protein');

  if (statusQuery.isLoading) return <CardSkeleton />;

  if (!connected) {
    return (
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Today&apos;s plan</h2>
          <p className="text-muted-foreground text-sm">Connect Swiggy to generate a real, optimized plan</p>
        </div>
        <SwiggyConnectPrompt
          title="Connect Swiggy to build today's plan"
          message="The planning engine needs your Swiggy account to see real nearby restaurants, menus, and delivery times."
        />
      </section>
    );
  }

  if (planQuery.isLoading) return <CardSkeleton />;

  if (planQuery.isError) {
    return (
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Today&apos;s plan</h2>
          <p className="text-muted-foreground text-sm">Could not generate today&apos;s plan</p>
        </div>
        <ErrorState message={planQuery.error.message} onRetry={() => planQuery.refetch()} />
      </section>
    );
  }

  const plan = planQuery.data?.plan;
  if (!plan) return null;

  const slots: Array<{ slot: (typeof SLOT_ORDER)[number]; meal?: RankedMeal }> = SLOT_ORDER.map(
    (slot) => ({ slot, meal: plan[slot] }),
  );

  const macroTargets = [
    { label: 'Calories', value: plan.totals.calories, format: formatCalories },
    { label: 'Protein', value: plan.totals.proteinGrams, format: formatGrams },
  ];

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Today&apos;s plan</h2>
        <p className="text-muted-foreground text-sm">{plan.summary}</p>
      </div>

      {!plan.budgetFeasible && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-500" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
              Couldn&apos;t fit today&apos;s full budget
            </p>
            <p className="text-muted-foreground text-sm">
              Short by roughly{' '}
              {typeof plan.budgetShortfallInr === 'number'
                ? formatCurrency(plan.budgetShortfallInr)
                : 'an unknown amount'}
              . {slots.filter((s) => !s.meal).length} of 4 slots couldn&apos;t be filled within budget rather
              than picking an over-budget meal:{' '}
              {slots
                .filter((s) => !s.meal)
                .map((s) => MEAL_LABEL[s.slot])
                .join(', ') || 'none'}
              .
            </p>
          </div>
        </div>
      )}

      <div className="bg-card space-y-3 rounded-xl p-4 ring-1 ring-white/6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">Running total</p>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">{formatCurrency(plan.totals.spendInr)}</span>
            {plan.multiRestaurant && (
              <Badge
                variant="secondary"
                className="h-5 rounded bg-[#FC8019]/15 px-1.5 text-[10px] font-semibold text-[#FC8019]"
              >
                {plan.restaurantCount} restaurants today
              </Badge>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          {macroTargets.map((target) => (
            <div key={target.label} className="text-muted-foreground">
              {target.label}: <span className="text-foreground font-medium">{target.format(target.value)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {slots.map(({ slot, meal }) => (
          <MealSlotCard key={slot} slot={slot} meal={meal} />
        ))}
      </div>
    </section>
  );
}
