'use client';

import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { springSoft, usePrefersReducedMotion } from '@/components/motion/motion-provider';
import { cn } from '@/lib/utils';

export interface FilterChipOption {
  id: string;
  label: string;
  icon?: LucideIcon;
}

interface FilterChipsProps {
  options: FilterChipOption[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  layoutId?: string;
}

export function FilterChips({
  options,
  value,
  onChange,
  className,
  layoutId = 'filter-chip-pill',
}: FilterChipsProps) {
  const reduce = usePrefersReducedMotion();

  return (
    <div className={cn('flex flex-wrap gap-2', className)} role="tablist">
      {options.map((option) => {
        const active = option.id === value;
        const Icon = option.icon;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.id)}
            className={cn(
              'relative inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors',
              active ? 'text-brand-foreground' : 'text-foreground/80 hover:text-foreground',
            )}
          >
            {active && (
              <motion.span
                layoutId={reduce ? undefined : layoutId}
                className="bg-brand absolute inset-0 rounded-full shadow-[0_4px_14px_rgba(252,128,25,0.28)]"
                transition={springSoft}
              />
            )}
            {!active && (
              <span className="border-border/80 bg-card/70 absolute inset-0 rounded-full border" />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {Icon && <Icon className="size-3.5" />}
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface StatusChipProps {
  children: React.ReactNode;
  tone?: 'success' | 'amber' | 'brand' | 'muted';
  pulse?: boolean;
  className?: string;
}

export function StatusChip({ children, tone = 'muted', pulse = false, className }: StatusChipProps) {
  const tones = {
    success: 'bg-success/15 text-success',
    amber: 'bg-amber/15 text-amber',
    brand: 'bg-brand/15 text-brand',
    muted: 'bg-muted text-muted-foreground',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide',
        tones[tone],
        className,
      )}
    >
      {pulse && (
        <span className="relative flex size-1.5">
          <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-60', tone === 'amber' ? 'bg-amber' : 'bg-success')} />
          <span className={cn('relative inline-flex size-1.5 rounded-full', tone === 'amber' ? 'bg-amber' : 'bg-success')} />
        </span>
      )}
      {children}
    </span>
  );
}
