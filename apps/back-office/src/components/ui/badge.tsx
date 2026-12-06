import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type BadgeTone = 'neutral' | 'ok' | 'warn' | 'danger' | 'info' | 'gold';

// État en mot coloré : ni fond, ni bord, ni pastille.
const TONES: Record<BadgeTone, string> = {
  neutral: 'text-ink2',
  ok: 'text-green',
  warn: 'text-orange',
  danger: 'text-red',
  info: 'text-ink2',
  gold: 'text-goldink',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn('inline-flex items-center text-[13px] font-semibold', TONES[tone], className)}
      {...props}
    />
  );
}

export const StatusWord = Badge;
