'use client';

import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { usePrefersReducedMotion, easeOutExpo } from '@/components/motion/motion-provider';
import { cn } from '@/lib/utils';

export type TimelineStepStatus = 'done' | 'active' | 'pending';

export interface TimelineStepItem {
  id: string;
  label: string;
  detail?: string;
  timestamp?: string;
  status: TimelineStepStatus;
}

interface TimelineProps {
  steps: TimelineStepItem[];
  className?: string;
  /** Stagger delay between steps in seconds */
  stagger?: number;
}

export function Timeline({ steps, className, stagger = 0.12 }: TimelineProps) {
  const reduce = usePrefersReducedMotion();

  return (
    <ol className={cn('relative space-y-0', className)}>
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        return (
          <motion.li
            key={step.id}
            className="relative flex gap-3 pb-5 last:pb-0"
            initial={reduce ? false : { opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: reduce ? 0 : index * stagger, duration: 0.4, ease: easeOutExpo }}
          >
            {!isLast && (
              <span
                className={cn(
                  'absolute top-7 left-[11px] h-[calc(100%-1.25rem)] w-px',
                  step.status === 'done' ? 'bg-success/40' : 'bg-border',
                )}
                aria-hidden
              />
            )}

            <div className="relative z-10 mt-0.5 shrink-0">
              {step.status === 'done' ? (
                <motion.span
                  className="bg-success text-success-foreground flex size-[22px] items-center justify-center rounded-full"
                  initial={reduce ? false : { scale: 0.6 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: reduce ? 0 : index * stagger + 0.05, type: 'spring', stiffness: 420, damping: 22 }}
                >
                  <Check className="size-3" strokeWidth={3} />
                </motion.span>
              ) : step.status === 'active' ? (
                <span className="border-amber bg-amber/15 relative flex size-[22px] items-center justify-center rounded-full border">
                  {!reduce && (
                    <motion.span
                      className="bg-amber/40 absolute inset-0 rounded-full"
                      animate={{ scale: [1, 1.55, 1], opacity: [0.55, 0, 0.55] }}
                      transition={{ duration: 1.8, repeat: Infinity }}
                      aria-hidden
                    />
                  )}
                  <span className="bg-amber relative size-2 rounded-full" />
                </span>
              ) : (
                <span className="border-border bg-muted size-[22px] rounded-full border" />
              )}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                {step.timestamp && (
                  <span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 font-mono text-[10px] tracking-wide">
                    {step.timestamp}
                  </span>
                )}
                <p
                  className={cn(
                    'text-sm font-medium',
                    step.status === 'active' && 'text-amber',
                    step.status === 'pending' && 'text-muted-foreground',
                  )}
                >
                  {step.label}
                </p>
                {step.status === 'active' && (
                  <span className="bg-amber/15 text-amber rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
                    In progress
                  </span>
                )}
              </div>
              {step.detail && <p className="text-muted-foreground mt-0.5 text-xs">{step.detail}</p>}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
