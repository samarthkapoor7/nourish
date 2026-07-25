'use client';

import { Stagger, StaggerItem, FadeUp } from '@/components/motion/fade-up';

const INSIGHTS = [
  'Protein intake is up 18% this week.',
  'You have stayed under budget for 5 days.',
  'Your healthier meal acceptance is higher than last month.',
];

export function SmartInsights() {
  return (
    <FadeUp>
      <section className="space-y-4">
        <div>
          <h2 className="font-heading text-xl font-semibold tracking-tight">Smart insights</h2>
          <p className="text-muted-foreground text-sm">Positive trends from your recent meals.</p>
        </div>
        <Stagger className="grid gap-3 sm:grid-cols-3">
          {INSIGHTS.map((insight) => (
            <StaggerItem key={insight}>
              <div className="card-elevated card-elevated-interactive border-l-brand border-l-4 p-4">
                <p className="text-sm leading-relaxed">{insight}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>
    </FadeUp>
  );
}
