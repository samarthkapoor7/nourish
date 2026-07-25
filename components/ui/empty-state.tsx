'use client';

import { motion } from 'framer-motion';
import { Plug, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { usePrefersReducedMotion, springSoft } from '@/components/motion/motion-provider';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  title: string;
  message: string;
  ctaLabel?: string;
  ctaHref?: string;
  onCtaClick?: () => void;
  icon?: LucideIcon;
  className?: string;
  /** Use Swiggy-outline styling for the CTA instead of Nourish primary fill */
  swiggyCta?: boolean;
}

export function EmptyState({
  title,
  message,
  ctaLabel = 'Connect Swiggy',
  ctaHref = '/api/auth/swiggy/login',
  onCtaClick,
  icon: Icon = Plug,
  className,
  swiggyCta = false,
}: EmptyStateProps) {
  const reduce = usePrefersReducedMotion();

  const iconBlock = (
    <div className="relative mb-5 flex size-16 items-center justify-center">
      {!reduce && (
        <motion.span
          className="bg-brand/20 absolute inset-0 rounded-full"
          animate={{ scale: [1, 1.25, 1], opacity: [0.45, 0.15, 0.45] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          aria-hidden
        />
      )}
      <motion.div
        className="bg-brand/10 text-brand relative flex size-14 items-center justify-center rounded-full"
        animate={reduce ? undefined : { y: [0, -5, 0] }}
        transition={reduce ? undefined : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Icon className="size-6" strokeWidth={1.75} />
      </motion.div>
    </div>
  );

  const cta = ctaLabel ? (
    onCtaClick ? (
      <Button
        type="button"
        onClick={onCtaClick}
        className={cn(
          'relative h-11 overflow-hidden rounded-xl px-6 text-sm font-semibold',
          swiggyCta
            ? 'border-brand text-brand hover:bg-brand/10 border bg-transparent'
            : 'btn-shimmer bg-brand text-brand-foreground hover:bg-brand-dark shadow-[0_8px_24px_rgba(252,128,25,0.28)]',
        )}
      >
        {ctaLabel}
      </Button>
    ) : (
      <Button
        asChild
        className={cn(
          'relative h-11 overflow-hidden rounded-xl px-6 text-sm font-semibold',
          swiggyCta
            ? 'border-brand text-brand hover:bg-brand/10 border bg-transparent'
            : 'btn-shimmer bg-brand text-brand-foreground hover:bg-brand-dark shadow-[0_8px_24px_rgba(252,128,25,0.28)]',
        )}
      >
        <Link href={ctaHref}>{ctaLabel}</Link>
      </Button>
    )
  ) : null;

  return (
    <motion.div
      layout
      transition={springSoft}
      className={cn(
        'border-border/70 bg-card flex flex-col items-center rounded-[22px] border px-6 py-12 text-center shadow-[0_8px_30px_rgba(28,25,23,0.06)]',
        className,
      )}
    >
      {iconBlock}
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <p className="text-muted-foreground mt-2 max-w-md text-sm leading-relaxed">{message}</p>
      {cta && <div className="mt-6">{cta}</div>}
    </motion.div>
  );
}
