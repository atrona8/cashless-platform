import type { ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Lien de retour affiché au-dessus du titre. */
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        {back ? (
          <Link
            href={back.href}
            className="mb-2 inline-flex items-center gap-1 text-[13px] text-ink2 hover:text-ink"
          >
            <Icon name="arrow-left" size={14} />
            {back.label}
          </Link>
        ) : null}
        <h1 className="text-2xl/[30px] font-semibold text-ink">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-ink2">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </header>
  );
}
