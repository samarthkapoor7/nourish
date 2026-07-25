'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { springSoft, usePrefersReducedMotion } from '@/components/motion/motion-provider';
import { APP_NAV_ITEMS } from '@/constants/navigation';
import { cn } from '@/lib/utils';

export function AppTopbar() {
  const pathname = usePathname();
  const activeItem = APP_NAV_ITEMS.find((item) => item.href === pathname);
  const reduce = usePrefersReducedMotion();

  return (
    <header className="border-border/50 flex h-14 shrink-0 items-center justify-between border-b px-4 sm:px-6 lg:px-10">
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="font-heading truncate text-base font-semibold tracking-tight">
          {activeItem?.label ?? 'Nourish'}
        </h1>
      </div>

      <nav className="bg-muted/60 flex items-center gap-0.5 rounded-2xl p-1 md:hidden">
        {APP_NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              className={cn(
                'relative rounded-xl p-2 transition-colors',
                active ? 'text-brand' : 'text-muted-foreground',
              )}
            >
              {active && (
                <motion.span
                  layoutId={reduce ? undefined : 'mobile-nav-pill'}
                  className="bg-card absolute inset-0 rounded-xl shadow-sm"
                  transition={springSoft}
                />
              )}
              <item.icon className="relative z-10 size-4" strokeWidth={active ? 2.25 : 1.75} />
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-1">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger className="focus-visible:ring-ring rounded-full outline-none focus-visible:ring-2">
            <Avatar className="size-8">
              <AvatarFallback className="bg-brand/15 text-brand text-xs font-semibold">
                NR
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href="/settings">Settings</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/">Log out</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
