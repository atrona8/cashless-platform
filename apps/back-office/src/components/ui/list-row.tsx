import type { ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';

export function ListRow({
  title,
  subtitle,
  right,
  href,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  href?: string;
}) {
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-ink">{title}</div>
        {subtitle ? <div className="mt-0.5 text-[13px] text-ink2">{subtitle}</div> : null}
      </div>
      {right ? <div className="shrink-0 text-sm text-ink2">{right}</div> : null}
      {href ? <Icon name="chevron-right" size={16} className="shrink-0 text-ink3" /> : null}
    </>
  );
  const cls = 'flex items-center gap-4 border-b border-line px-[18px] py-3 last:border-b-0';
  return href ? (
    <Link href={href} className={`${cls} hover:bg-sunk`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
