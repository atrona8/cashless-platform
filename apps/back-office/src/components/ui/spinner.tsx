import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  /** Libellé accessible, fourni par l'écran (traduit). */
  'aria-label': string;
}

export function Spinner({ className, ...props }: SpinnerProps) {
  return (
    <span
      role="status"
      className={cn(
        'inline-block size-5 animate-spin rounded-full border-2 border-line2 border-t-ink3',
        className,
      )}
      {...props}
    />
  );
}
