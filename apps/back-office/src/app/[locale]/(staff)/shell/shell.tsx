'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { useCommonT, useLocale } from '@/lib/i18n';
import { NAV } from '@/lib/nav';
import { useStaff } from '@/lib/staff/staff-context';
import { LanguageSwitcher } from './language-switcher';

export function Shell({ children }: { children: ReactNode }) {
  const t = useCommonT();
  const locale = useLocale();
  const pathname = usePathname();
  const { can, profile } = useStaff();
  const entries = [
    { key: 'dashboard', href: `/${locale}`, label: t('nav.dashboard') },
    ...NAV.filter((e) => can(e.op)).map((e) => ({
      key: e.key,
      href: e.href(locale),
      label: t(e.labelKey),
    })),
  ];
  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-slate-50 p-4">
        <nav aria-label={t('nav.label')} className="flex-1">
          <ul className="space-y-1">
            {entries.map((e) => (
              <li key={e.key}>
                <Link
                  href={e.href}
                  aria-current={pathname === e.href ? 'page' : undefined}
                  className={cn(
                    'block rounded-md px-3 py-2 text-sm text-slate-800 hover:bg-slate-200',
                    pathname === e.href && 'bg-slate-200 font-medium',
                  )}
                >
                  {e.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <p className="text-sm text-slate-700">
            {t('shell.signedInAs', { name: profile.display_name })}
          </p>
          <LanguageSwitcher />
          <form method="post" action="/auth/logout">
            <input type="hidden" name="locale" value={locale} />
            <Button type="submit" variant="secondary" size="sm">
              {t('actions.logout')}
            </Button>
          </form>
        </div>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
