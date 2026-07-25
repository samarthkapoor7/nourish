'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Logo } from '@/components/shared/logo';
import { springSoft, usePrefersReducedMotion } from '@/components/motion/motion-provider';
import { APP_NAV_ITEMS } from '@/constants/navigation';
import { cn } from '@/lib/utils';

export function AppSidebar() {
  const pathname = usePathname();
  const reduce = usePrefersReducedMotion();

  return (
    <aside className="bg-sidebar border-sidebar-border hidden w-60 shrink-0 flex-col border-r px-3 py-6 md:flex">
      <Link href="/" className="px-3">
        <Logo />
      </Link>
      <nav className="mt-8 flex flex-col gap-1">
        {APP_NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {isActive && (
                <>
                  <motion.span
                    layoutId={reduce ? undefined : 'sidebar-active-pill'}
                    className="bg-brand/12 absolute inset-0 rounded-xl"
                    transition={springSoft}
                  />
                  <span className="bg-brand absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-full" />
                </>
              )}
              <item.icon
                className={cn('relative z-10 size-4 transition-colors', isActive && 'text-brand')}
                strokeWidth={isActive ? 2.25 : 1.75}
              />
              <span className="relative z-10">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
