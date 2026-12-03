'use client';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { useCommonT, useLocale } from '@/lib/i18n';
import { NAV } from '@/lib/nav';
import { useStaff } from '@/lib/staff/staff-context';

export function Dashboard() {
  const t = useCommonT();
  const locale = useLocale();
  const { profile, roles, can } = useStaff();
  const entries = NAV.filter((e) => can(e.op));
  return (
    <>
      <PageHeader title={t('dashboard.welcome', { name: profile.display_name })} />
      <section className="mb-6">
        <h2 className="mb-2 text-sm font-medium text-slate-600">{t('dashboard.roles')}</h2>
        <div className="flex flex-wrap gap-2">
          {[...roles].map((r) => (
            <Badge key={r}>{t(`roles.${r}`)}</Badge>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-sm font-medium text-slate-600">{t('dashboard.shortcuts')}</h2>
        {entries.length === 0 ? (
          <p className="text-sm text-slate-600">{t('dashboard.noShortcuts')}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((e) => (
              <Link key={e.key} href={e.href(locale)}>
                <Card>
                  <CardHeader>
                    <CardTitle>{t(e.labelKey)}</CardTitle>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
