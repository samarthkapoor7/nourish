'use client';

import { ShoppingBag } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Card, CardContent } from '@/components/ui/card';
import { Timeline, type TimelineStepItem } from '@/components/ui/timeline';
import { StatusChip } from '@/components/ui/filter-chips';
import { Stagger, StaggerItem } from '@/components/motion/fade-up';

/**
 * COD is the only payment path supported by Swiggy Builders Club v1.
 * Online methods would insert a "Waiting for payment approval" step —
 * COD skips that and ends on pay-on-delivery.
 */
const COD_ORDER_STEPS: TimelineStepItem[] = [
  { id: 'connect', label: 'Connected to Swiggy', status: 'done' },
  { id: 'search', label: 'Searching restaurant inventory', status: 'done' },
  { id: 'add', label: 'Adding selected meals', status: 'done' },
  { id: 'coupons', label: 'Applying COD-eligible coupons', status: 'done' },
  { id: 'delivery', label: 'Selecting fastest delivery slot', status: 'done' },
  { id: 'confirmed', label: 'Order confirmed · Pay on delivery', status: 'done' },
];

export default function OrdersPage() {
  return (
    <Stagger className="mx-auto max-w-5xl space-y-6">
      <StaggerItem>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">Orders</h2>
            <p className="text-muted-foreground text-sm">
              Agent-executed order timeline. Payment defaults to cash on delivery.
            </p>
          </div>
          <StatusChip tone="success">Pay on delivery</StatusChip>
        </div>
      </StaggerItem>

      <StaggerItem>
        <Card className="card-elevated">
          <CardContent className="p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">Latest COD run shape</p>
              <StatusChip tone="brand">Cash</StatusChip>
            </div>
            <Timeline steps={COD_ORDER_STEPS} />
            <p className="text-muted-foreground mt-4 text-xs leading-relaxed">
              Live order history will replace this preview once an order-history API is available.
              Place an order from Today&apos;s plan to create a real Swiggy COD order.
            </p>
          </CardContent>
        </Card>
      </StaggerItem>

      <StaggerItem>
        <EmptyState
          icon={ShoppingBag}
          title="No live order run yet"
          message="Confirm a meal from Today's plan to place a real Cash on Delivery order on Swiggy."
          ctaLabel="Open today's plan"
          ctaHref="/plan"
        />
      </StaggerItem>
    </Stagger>
  );
}
