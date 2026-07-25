import { TodayEnginePlan } from '@/components/nourish/today-engine-plan';

export default function PlanPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Today&apos;s Plan</h2>
        <p className="text-muted-foreground text-sm">
          Optimized across all four meals for your protein, calorie, and budget goals.
        </p>
      </div>

      <TodayEnginePlan />
    </div>
  );
}
