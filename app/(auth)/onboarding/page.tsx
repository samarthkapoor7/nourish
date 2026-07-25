'use client';

import { useState } from 'react';
import Link from 'next/link';
import { TrendingDown, Minus, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Input } from '@/components/ui/input';
import { FadeUp } from '@/components/motion/fade-up';
import { StatusChip } from '@/components/ui/filter-chips';

const GOAL_OPTIONS = [
  { value: 'lose_weight', label: 'Lose weight', description: 'Calorie deficit, high protein', icon: TrendingDown },
  { value: 'maintain', label: 'Maintain', description: 'Stay steady, balanced macros', icon: Minus },
  { value: 'gain_muscle', label: 'Gain muscle', description: 'Calorie surplus, high protein', icon: TrendingUp },
];

export default function OnboardingPage() {
  const [calories, setCalories] = useState('2200');
  const [budget, setBudget] = useState('600');

  return (
    <FadeUp>
      <Card className="border-border/60">
        <div className="bg-success/10 h-1.5 rounded-t-xl">
          <div className="bg-success h-full rounded-l-xl transition-all duration-300" style={{ width: '33%' }} />
        </div>
        <CardHeader>
          <p className="text-muted-foreground text-xs font-medium">Step 1 of 3</p>
          <CardTitle className="text-xl">What&apos;s your goal?</CardTitle>
          <CardDescription>This shapes every meal Nourish recommends.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <RadioGroup defaultValue="maintain" className="space-y-3">
            {GOAL_OPTIONS.map((option) => {
              const Icon = option.icon;
              return (
                <Label
                  key={option.value}
                  htmlFor={option.value}
                  className="border-border/60 hover:bg-accent/50 has-[[data-state=checked]]:border-brand has-[[data-state=checked]]:bg-brand/5 has-[[data-state=checked]]:shadow-[0_0_0_1px_rgba(252,128,25,0.2)] flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-all"
                >
                  <RadioGroupItem value={option.value} id={option.value} className="mt-0.5" />
                  <Icon className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{option.label}</span>
                    <span className="text-muted-foreground text-xs">{option.description}</span>
                  </span>
                </Label>
              );
            })}
          </RadioGroup>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="calories">Daily calories</Label>
              <Input
                id="calories"
                placeholder="2,200"
                value={calories}
                onChange={(e) => setCalories(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="budget">Daily budget</Label>
              <Input
                id="budget"
                placeholder="₹600"
                value={budget}
                onChange={(e) => setBudget(e.target.value.replace(/\D/g, ''))}
              />
            </div>
          </div>

          {(calories || budget) && (
            <div className="flex justify-center">
              <StatusChip tone="brand" className="text-xs">
                {calories && `${Number(calories).toLocaleString('en-IN')} cal`}
                {calories && budget && ' · '}
                {budget && `₹${Number(budget).toLocaleString('en-IN')}/day`}
              </StatusChip>
            </div>
          )}

          <Button asChild className="btn-shimmer bg-brand hover:bg-brand-dark text-brand-foreground w-full shadow-[0_8px_24px_rgba(252,128,25,0.28)]">
            <Link href="/dashboard">Continue</Link>
          </Button>
          <p className="text-muted-foreground text-center text-sm">
            Already have an account?{' '}
            <Link
              href="/login"
              className="text-foreground font-medium underline-offset-4 hover:underline"
            >
              Log in
            </Link>
          </p>
        </CardContent>
      </Card>
    </FadeUp>
  );
}
