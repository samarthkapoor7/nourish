'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SwiggyLoginOption } from '@/components/auth/swiggy-login-option';
import { FadeUp } from '@/components/motion/fade-up';

export default function LoginPage() {
  return (
    <FadeUp>
      <Card className="card-elevated border-brand/20 relative overflow-hidden shadow-[0_0_24px_rgba(252,128,25,0.12),0_8px_32px_rgba(28,25,23,0.08)]">
        <div className="bg-brand/5 absolute inset-0 pointer-events-none" aria-hidden />
        <CardHeader className="relative">
          <CardTitle className="font-heading text-xl">Welcome back</CardTitle>
          <CardDescription>Log in to pick up your plan where you left off.</CardDescription>
        </CardHeader>
        <CardContent className="relative space-y-4">
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              toast("Auth isn't wired up yet — this is a placeholder.");
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@example.com" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="••••••••" />
            </div>
            <Button type="submit" className="btn-shimmer bg-brand hover:bg-brand-dark text-brand-foreground w-full shadow-[0_8px_24px_rgba(252,128,25,0.28)]">
              Log in
            </Button>
          </form>
          <Suspense fallback={null}>
            <SwiggyLoginOption />
          </Suspense>
          <p className="text-muted-foreground text-center text-sm">
            New to Nourish?{' '}
            <Link
              href="/onboarding"
              className="text-foreground font-medium underline-offset-4 hover:underline"
            >
              Get started
            </Link>
          </p>
        </CardContent>
      </Card>
    </FadeUp>
  );
}
