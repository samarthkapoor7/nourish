'use client';

import Image from 'next/image';
import { AlertCircle, Plug, Utensils } from 'lucide-react';
import { isSwiggyReauthError } from '@/hooks/use-swiggy';
import { EmptyState } from '@/components/ui/empty-state';

interface SwiggyConnectPromptProps {
  title?: string;
  message?: string;
  error?: unknown;
}

export function SwiggyConnectPrompt({
  title = 'Connect Swiggy to see live restaurants',
  message = 'Sign in with your Swiggy account to load real restaurants and menus near your delivery address.',
  error,
}: SwiggyConnectPromptProps) {
  const needsReauth = isSwiggyReauthError(error);

  return (
    <EmptyState
      title={needsReauth ? 'Swiggy session expired' : title}
      message={
        needsReauth
          ? 'Your Swiggy sign-in has expired. Connect again to keep loading live data.'
          : message
      }
      ctaLabel={needsReauth ? 'Reconnect Swiggy' : 'Connect Swiggy'}
      ctaHref="/api/auth/swiggy/login"
      icon={needsReauth ? AlertCircle : Plug}
    />
  );
}

interface SwiggyFoodImageProps {
  src?: string;
  alt: string;
  className?: string;
  sizes?: string;
}

export function SwiggyFoodImage({
  src,
  alt,
  className = 'object-cover',
  sizes = '(max-width: 768px) 100vw, 33vw',
}: SwiggyFoodImageProps) {
  if (!src) {
    return (
      <div
        className="meal-image-placeholder text-primary/50 flex size-full flex-col items-center justify-center gap-1"
        aria-hidden
      >
        <Utensils className="size-5" strokeWidth={1.5} />
        <span className="sr-only">{alt}</span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      className={className}
      sizes={sizes}
      unoptimized
    />
  );
}
