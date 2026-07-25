import { TodayEnginePlan } from '@/components/nourish/today-engine-plan';

export default function PlanPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-10">
      <div className="space-y-2">
        <p className="text-brand text-xs font-semibold tracking-[0.14em] uppercase">Nourish</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          Today&apos;s plan
        </h1>
        <p className="text-muted-foreground max-w-lg text-sm leading-relaxed">
          Exactly what you were going to order — balanced across the day for protein, calories, and
          budget.
        </p>
      </div>

      <TodayEnginePlan />
    </div>
  );
}
