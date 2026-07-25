'use client';

import {
  MotionConfig,
  useReducedMotion as useFramerReducedMotion,
  type Transition,
} from 'framer-motion';
import type { ReactNode } from 'react';

/** Shared spring used for layoutId pills, card selection, button press. */
export const springSoft: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
};

export const springSnappy: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 36,
};

export const easeOutExpo = [0.16, 1, 0.3, 1] as const;

export function usePrefersReducedMotion() {
  return Boolean(useFramerReducedMotion());
}

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.35, ease: easeOutExpo }}>
      {children}
    </MotionConfig>
  );
}
