'use client';

import { motion } from 'framer-motion';
import { useBudgetSummary } from '@/hooks/use-budget-summary';
import { useNutritionSummary } from '@/hooks/use-nutrition-summary';
import { StatCard } from '@/components/ui/stat-card';
import { StatusChip } from '@/components/ui/filter-chips';
import { Stagger, StaggerItem } from '@/components/motion/fade-up';
import { easeOutExpo, usePrefersReducedMotion } from '@/components/motion/motion-provider';
import { formatCalories, formatCurrency, formatGrams } from '@/utils/format';

export function DayAtAGlance() {
  const nutrition = useNutritionSummary();
  const budget = useBudgetSummary();
  const reduce = usePrefersReducedMotion();

  const caloriesTarget = nutrition.data?.calories ?? 2200;
  const proteinTarget = nutrition.data?.proteinGrams ?? 160;
  const budgetTarget = budget.data?.dailyLimit ?? 500;
  const caloriesDone = nutrition.data?.consumedCalories ?? 0;
  const proteinDone = nutrition.data?.consumedProteinGrams ?? 0;
  const spent = budget.data?.spent ?? 0;
  const progressPct = Math.min(100, Math.round((caloriesDone / Math.max(1, caloriesTarget)) * 100));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-semibold tracking-tight">Your day at a glance</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            You&apos;re {progressPct}% of the way to today&apos;s nutrition goal.
          </p>
        </div>
        <StatusChip tone="success" pulse>
          Plan ready
        </StatusChip>
      </div>

      <div className="bg-muted/50 h-2 overflow-hidden rounded-full">
        <motion.div
          className="bg-brand h-full rounded-full"
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: reduce ? 0 : 0.9, ease: easeOutExpo }}
        />
      </div>

      <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem>
          <StatCard
            label="Calories"
            value={formatCalories(caloriesTarget)}
            hint={`${formatCalories(caloriesDone)} logged`}
            progress={caloriesDone}
            progressMax={caloriesTarget}
            tone="brand"
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            label="Protein"
            value={formatGrams(proteinTarget)}
            hint={`${formatGrams(proteinDone)} logged`}
            progress={proteinDone}
            progressMax={proteinTarget}
            tone="success"
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            label="Budget"
            value={formatCurrency(budgetTarget)}
            hint={`${formatCurrency(spent)} spent`}
            progress={spent}
            progressMax={budgetTarget}
            tone="neutral"
          />
        </StaggerItem>
        <StaggerItem>
          <div className="card-elevated flex h-full flex-col justify-between p-4">
            <p className="text-muted-foreground text-[11px] font-semibold tracking-[0.08em] uppercase">
              Status
            </p>
            <div>
              <p className="text-success mt-2 text-2xl font-semibold tracking-tight">On track</p>
              <p className="text-muted-foreground mt-1 text-xs">Meals balanced for today</p>
            </div>
          </div>
        </StaggerItem>
      </Stagger>
    </section>
  );
}
