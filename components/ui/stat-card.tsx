'use client';

import { motion } from 'framer-motion';
import { usePrefersReducedMotion, easeOutExpo } from '@/components/motion/motion-provider';
import { cn } from '@/lib/utils';

interface ProgressRingProps {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  className?: string;
  trackClassName?: string;
  indicatorClassName?: string;
  children?: React.ReactNode;
}

export function ProgressRing({
  value,
  max = 100,
  size = 56,
  stroke = 5,
  className,
  trackClassName,
  indicatorClassName,
  children,
}: ProgressRingProps) {
  const reduce = usePrefersReducedMotion();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const offset = circumference * (1 - pct);

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className={cn('stroke-muted', trackClassName)}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className={cn('stroke-brand', indicatorClassName)}
          strokeDasharray={circumference}
          initial={reduce ? false : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: reduce ? 0 : 0.9, ease: easeOutExpo }}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold tabular-nums">
          {children}
        </div>
      )}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  progress?: number;
  progressMax?: number;
  tone?: 'brand' | 'success' | 'neutral';
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  progress,
  progressMax = 100,
  tone = 'brand',
  className,
}: StatCardProps) {
  const ringTone =
    tone === 'success' ? 'stroke-success' : tone === 'neutral' ? 'stroke-foreground/50' : 'stroke-brand';

  return (
    <div
      className={cn(
        'bg-card border-border/60 rounded-[22px] border p-4 shadow-[0_6px_24px_rgba(28,25,23,0.05)] transition-smooth hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(28,25,23,0.08)]',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted-foreground text-[11px] font-semibold tracking-[0.08em] uppercase">
            {label}
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          {hint && <p className="text-muted-foreground mt-1 text-xs">{hint}</p>}
        </div>
        {typeof progress === 'number' && (
          <ProgressRing
            value={progress}
            max={progressMax}
            indicatorClassName={ringTone}
            size={52}
            stroke={4}
          >
            <span className="text-muted-foreground">{Math.round((progress / progressMax) * 100)}%</span>
          </ProgressRing>
        )}
      </div>
    </div>
  );
}
