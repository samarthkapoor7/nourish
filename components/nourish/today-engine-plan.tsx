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
  type SwiggyFoodCartResponse,
} from '@/hooks/use-swiggy';
import { useEngineTodayPlan } from '@/hooks/use-engine-today';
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

function MealSlotCard({
  slot,
  meal,
  reason,
}: {
  slot: (typeof SLOT_ORDER)[number];
  meal?: RankedMeal;
  reason?: 'no_candidates' | 'budget' | 'constraints';
}) {
  const [cartState, setCartState] = useState<SwiggyFoodCartResponse | null>(null);
  const buildCart = useBuildSwiggyFoodCart();
  const placeOrder = usePlaceSwiggyOrder();

  if (!meal) {
    const emptyCopy =
      reason === 'budget'
        ? 'No meal fit your remaining budget for this slot'
        : reason === 'constraints'
          ? 'No meal worked with delivery timing for this slot'
          : 'No matching meals found nearby for this slot';

    return (
      <div className="bg-card/70 border-border flex items-center justify-between gap-3 rounded-2xl border border-dashed px-4 py-5">
        <div>
          <p className="text-brand text-[11px] font-semibold tracking-[0.08em] uppercase">
            {MEAL_LABEL[slot]}
          </p>
          <p className="text-muted-foreground mt-1 text-sm">{emptyCopy}</p>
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
    <div className="bg-card border-border flex gap-4 rounded-2xl border p-4 shadow-[0_2px_16px_rgba(28,25,23,0.05)] transition-smooth hover:border-brand/25">
      <div className="relative size-20 shrink-0 overflow-hidden rounded-xl">
        <SwiggyFoodImage src={meal.imageUrl} alt={meal.name} sizes="80px" />
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-brand text-[11px] font-semibold tracking-[0.08em] uppercase">
              {MEAL_LABEL[slot]}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5">
              {meal.isThali && (
                <span className="inline-block rounded-md bg-[#FC8019]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#FC8019]">
                  THALI
                </span>
              )}
              <p className="truncate text-[15px] font-semibold tracking-tight">{meal.name}</p>
            </div>
            <p className="text-muted-foreground mt-0.5 flex items-center gap-1 truncate text-sm">
              <Store className="size-3 shrink-0" />
              {meal.restaurantName || 'Restaurant unknown'}
              <span>·</span>
              <Timer className="size-3 shrink-0" />
              {meal.etaMinutes} min
            </p>
          </div>
          <p className="text-foreground shrink-0 text-base font-semibold tabular-nums">
            {formatCurrency(meal.price)}
          </p>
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
              <p className="text-muted-foreground text-xs">
                Payment: Cash on Delivery
                {cartState.cart.availablePaymentMethods?.[0]
                  ? ` · ${cartState.cart.availablePaymentMethods[0]}`
                  : ' · Cash'}
              </p>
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
  const {
    connected,
    statusQuery,
    plan,
    planLoading,
    planError,
    planErrorValue,
    refetchPlan,
  } = useEngineTodayPlan();

  // Don't block the page on Swiggy status — show connect CTA until confirmed connected.
  if (!connected) {
    return (
      <section className="flex h-full flex-col space-y-5">
        <div>
          <p className="text-brand text-xs font-semibold tracking-[0.12em] uppercase">Your day</p>
          <h2 className="font-heading mt-1 text-2xl font-semibold tracking-tight">Today&apos;s plan</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Connect Swiggy to generate a real, optimized plan
          </p>
        </div>
        <div className="flex-1">
          <SwiggyConnectPrompt
            title="Connect Swiggy to build today's plan"
            message="The planning engine needs your Swiggy account to see real nearby restaurants, menus, and delivery times."
          />
        </div>
      </section>
    );
  }

  if (statusQuery.isFetching && statusQuery.data === undefined) return <CardSkeleton />;
  if (planLoading) return <CardSkeleton />;

  if (planError) {
    return (
      <section className="space-y-5">
        <div>
          <p className="text-brand text-xs font-semibold tracking-[0.12em] uppercase">Your day</p>
          <h2 className="font-heading mt-1 text-2xl font-semibold tracking-tight">Today&apos;s plan</h2>
          <p className="text-muted-foreground mt-1 text-sm">Could not generate today&apos;s plan</p>
        </div>
        <ErrorState
          message={planErrorValue instanceof Error ? planErrorValue.message : 'Plan request failed'}
          onRetry={() => refetchPlan()}
        />
      </section>
    );
  }

  if (!plan) return null;

  const slots: Array<{ slot: (typeof SLOT_ORDER)[number]; meal?: RankedMeal }> = SLOT_ORDER.map(
    (slot) => ({ slot, meal: plan[slot] }),
  );
  const unfilled = slots.filter((s) => !s.meal);
  const unfilledReasons = plan.unfilledReasons ?? {};
  const hasBudgetFailure = !plan.budgetFeasible;
  const hasAvailabilityFailure = unfilled.some(
    (s) => unfilledReasons[s.slot] === 'no_candidates' || unfilledReasons[s.slot] === 'constraints',
  );
  const filledCount = slots.filter((s) => s.meal).length;

  return (
    <section className="plan-surface space-y-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-xl">
          <p className="text-brand text-xs font-semibold tracking-[0.12em] uppercase">Your day</p>
          <h2 className="font-heading mt-1 text-2xl font-semibold tracking-tight">Today&apos;s plan</h2>
          <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">{plan.summary}</p>
        </div>
        <p className="text-muted-foreground text-xs tabular-nums">
          {filledCount}/4 meals ready
        </p>
      </div>

      {hasBudgetFailure && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-600/20 bg-amber-500/10 p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
              Couldn&apos;t fit today&apos;s full budget
            </p>
            <p className="text-muted-foreground text-sm">
              Short by roughly{' '}
              {typeof plan.budgetShortfallInr === 'number'
                ? formatCurrency(plan.budgetShortfallInr)
                : 'an unknown amount'}
              .{' '}
              {SLOT_ORDER.filter((slot) => unfilledReasons[slot] === 'budget')
                .map((slot) => MEAL_LABEL[slot])
                .join(', ') || 'Some slots'}{' '}
              couldn&apos;t be filled within budget rather than picking an over-budget meal.
            </p>
          </div>
        </div>
      )}

      {!hasBudgetFailure && hasAvailabilityFailure && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-600/20 bg-amber-500/10 p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
              Couldn&apos;t fill every meal slot
            </p>
            <p className="text-muted-foreground text-sm">
              {unfilled.map((s) => MEAL_LABEL[s.slot]).join(', ')} had no workable match from nearby
              menus (not a budget shortfall — {formatCurrency(plan.totals.spendInr)} of budget used so
              far).
            </p>
          </div>
        </div>
      )}

      <div className="bg-background/60 border-border flex flex-wrap items-baseline justify-between gap-3 rounded-2xl border px-4 py-3.5">
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Running total
          </p>
          <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums text-[#FC8019]">
            {formatCurrency(plan.totals.spendInr)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="text-muted-foreground">
            Calories{' '}
            <span className="text-foreground font-medium">{formatCalories(plan.totals.calories)}</span>
          </span>
          <span className="text-muted-foreground">
            Protein{' '}
            <span className="text-foreground font-medium">
              {formatGrams(plan.totals.proteinGrams)}
            </span>
          </span>
          {plan.multiRestaurant && (
            <Badge
              variant="secondary"
              className="h-5 rounded-md bg-[#FC8019]/15 px-1.5 text-[10px] font-semibold text-[#FC8019]"
            >
              {plan.restaurantCount} restaurants today
            </Badge>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {slots.map(({ slot, meal }) => (
          <MealSlotCard key={slot} slot={slot} meal={meal} reason={unfilledReasons[slot]} />
        ))}
      </div>
    </section>
  );
}
