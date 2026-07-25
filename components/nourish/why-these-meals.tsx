'use client';

import { Timeline, type TimelineStepItem } from '@/components/ui/timeline';
import { FadeUp } from '@/components/motion/fade-up';

const REASONS: TimelineStepItem[] = [
  { id: '1', label: 'High protein', status: 'done' },
  { id: '2', label: 'Within your budget', status: 'done' },
  { id: '3', label: 'Fast delivery', status: 'done' },
  { id: '4', label: 'Balanced through the day', status: 'done' },
  { id: '5', label: 'Matches your vegetarian preference', status: 'done' },
];

export function WhyTheseMeals() {
  return (
    <FadeUp>
      <section className="card-elevated p-5">
        <h3 className="font-heading text-sm font-semibold tracking-tight">Why these meals?</h3>
        <Timeline className="mt-4" steps={REASONS} stagger={0.08} />
      </section>
    </FadeUp>
  );
}
