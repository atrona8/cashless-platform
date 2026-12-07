import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from '@/components/ui/icon';

export type BannerTone = 'info' | 'warn' | 'danger' | 'success' | 'gold';

const TONES: Record<BannerTone, string> = {
  info: 'border-line bg-sunk text-ink',
  warn: 'border-orange/30 bg-orangebg text-ink',
  danger: 'border-red/30 bg-redbg text-ink',
  success: 'border-green/30 bg-greenbg text-ink',
  gold: 'border-gold bg-goldbg text-goldink',
};

const ICONS: Record<BannerTone, IconName> = {
  info: 'info',
  warn: 'triangle-alert',
  danger: 'circle-x',
  success: 'circle-check',
  gold: 'info',
};

const ICON_TONES: Record<BannerTone, string> = {
  info: 'text-ink2',
  warn: 'text-orange',
  danger: 'text-red',
  success: 'text-green',
  gold: 'text-goldink',
};

export interface BannerProps extends HTMLAttributes<HTMLDivElement> {
  tone?: BannerTone;
}

export function Banner({ className, tone = 'info', children, ...props }: BannerProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-3 rounded-r border px-4 py-3 text-sm',
        TONES[tone],
        className,
      )}
      {...props}
    >
      <Icon name={ICONS[tone]} size={16} className={cn('mt-0.5 shrink-0', ICON_TONES[tone])} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
