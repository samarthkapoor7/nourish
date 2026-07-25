'use client';

import type { ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { usePrefersReducedMotion, easeOutExpo } from '@/components/motion/motion-provider';
import { cn } from '@/lib/utils';

type FadeUpProps = HTMLMotionProps<'div'> & {
  delay?: number;
  y?: number;
};

export function FadeUp({ className, delay = 0, y = 12, children, ...props }: FadeUpProps) {
  const reduce = usePrefersReducedMotion();

  if (reduce) {
    return <div className={className}>{children as ReactNode}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: easeOutExpo }}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function Stagger({
  className,
  children,
  stagger = 0.07,
}: {
  className?: string;
  children: ReactNode;
  stagger?: number;
}) {
  const reduce = usePrefersReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: stagger } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  className,
  children,
  y = 14,
}: {
  className?: string;
  children: ReactNode;
  y?: number;
}) {
  const reduce = usePrefersReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y },
        show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: easeOutExpo } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = usePrefersReducedMotion();

  if (reduce) {
    return <div className={cn('w-full', className)}>{children}</div>;
  }

  return (
    <motion.div
      className={cn('w-full', className)}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.35, ease: easeOutExpo }}
    >
      {children}
    </motion.div>
  );
}
