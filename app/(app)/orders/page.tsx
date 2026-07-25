import { Card, CardContent } from '@/components/ui/card';
import { Timeline, type TimelineStepItem } from '@/components/ui/timeline';
import { Stagger, StaggerItem } from '@/components/motion/fade-up';

const ORDER_STEPS: TimelineStepItem[] = [
  { id: 'connect', label: 'Connected to Swiggy', status: 'done' },
  { id: 'search', label: 'Searching restaurant inventory', status: 'done' },
  { id: 'add', label: 'Adding selected meals', status: 'done' },
  { id: 'coupons', label: 'Applying coupons', status: 'done' },
  { id: 'delivery', label: 'Selecting fastest delivery slot', status: 'done' },
  { id: 'payment', label: 'Waiting for payment approval', status: 'active' },
];

export default function OrdersPage() {
  return (
    <Stagger className="mx-auto max-w-5xl space-y-6">
      <StaggerItem>
        <div>
          <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">Orders</h2>
          <p className="text-muted-foreground text-sm">Agent-executed order timeline.</p>
        </div>
      </StaggerItem>

      <StaggerItem>
        <Card className="card-elevated">
          <CardContent className="p-5">
            <p className="text-sm font-semibold mb-4">Current run</p>
            <Timeline steps={ORDER_STEPS} />
          </CardContent>
        </Card>
      </StaggerItem>
    </Stagger>
  );
}
