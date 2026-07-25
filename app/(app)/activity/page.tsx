import { Card, CardContent } from '@/components/ui/card';
import { Timeline, type TimelineStepItem } from '@/components/ui/timeline';
import { FadeUp } from '@/components/motion/fade-up';
import { StatusChip } from '@/components/ui/filter-chips';

const PLAN_LOGS: TimelineStepItem[] = [
  { id: '1', label: 'Scanning restaurants near your saved address', timestamp: '11:01', status: 'done' },
  { id: '2', label: 'Checking discount eligibility and coupon combinations', timestamp: '11:02', status: 'done' },
  { id: '3', label: 'Evaluating protein per rupee for lunch and dinner', timestamp: '11:03', status: 'done' },
  { id: '4', label: 'Monitoring menu changes from top matched restaurants', timestamp: '11:04', status: 'done' },
  { id: '5', label: 'Preparing fallback meals for stock-outs', timestamp: '11:05', status: 'done' },
];

const LUNCH_REASONS = [
  'Highest protein among nearby options',
  "₹48 cheaper than yesterday's lunch",
  'Keeps budget room for dinner',
  'Estimated delivery time under 20 minutes',
];

export default function ActivityPage() {
  return (
    <FadeUp className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Nutrition Assistant</h2>
        <p className="text-muted-foreground text-sm">
          Detailed reasoning and execution history for power users.
        </p>
      </div>

      <Card className="card-elevated">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold">Plan generation log</p>
            <div className="ai-shimmer h-1.5 w-16 rounded-full overflow-hidden" />
          </div>
          <Timeline steps={PLAN_LOGS} />
        </CardContent>
      </Card>

      <Card className="card-elevated">
        <CardContent className="p-5">
          <p className="text-sm font-semibold mb-4">Why today&apos;s lunch was selected</p>
          <ul className="space-y-2">
            {LUNCH_REASONS.map((reason) => (
              <li key={reason} className="flex items-start gap-2">
                <StatusChip tone="success" className="mt-0.5">✓</StatusChip>
                <span className="text-sm">{reason}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </FadeUp>
  );
}
