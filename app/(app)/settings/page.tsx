import { Suspense } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { SwiggyConnectCard } from '@/components/settings/swiggy-connect-card';
import { SettingsForms } from '@/components/settings/settings-forms';
import { StatusChip } from '@/components/ui/filter-chips';

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">Settings</h2>
        <p className="text-muted-foreground text-sm">Manage your profile and nutrition goals.</p>
      </div>

      <Suspense fallback={null}>
        <SwiggyConnectCard />
      </Suspense>

      <Card className="card-elevated">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold">AI Status</p>
                <StatusChip tone="success" pulse>
                  Active
                </StatusChip>
              </div>
              <p className="text-muted-foreground text-sm">
                Watching for discounts, menu changes, restaurant closures, and better alternatives.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <SettingsForms />
    </div>
  );
}
