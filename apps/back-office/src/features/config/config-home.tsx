'use client';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { AccessDenied } from '@/components/access-denied';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { LEVELS, LEVEL_ORDER } from './levels';
import { CONFIG_MESSAGES } from './messages';

/** Niveau proposé si la lecture est permise ; lecture seule si l'écriture ne l'est pas. */
export function ConfigHome() {
  const t = useT(CONFIG_MESSAGES);
  const locale = useLocale();
  const { can, operatorId } = useStaff();
  const levels = LEVEL_ORDER.filter(
    (l) => can(LEVELS[l].read) && (l === 'platform' || operatorId !== ''),
  );
  if (levels.length === 0) return <AccessDenied />;
  return (
    <>
      <PageHeader title={t('home.title')} subtitle={t('home.subtitle')} />
      <ul className="grid gap-3 sm:grid-cols-3">
        {levels.map((l) => (
          <li key={l}>
            <Card>
              <CardContent className="flex items-center justify-between gap-2 pt-6">
                <Link
                  href={`/${locale}/config/${l}`}
                  className="inline-flex items-center gap-1 font-medium text-ink hover:underline"
                >
                  {t(`level.${l}`)}
                  <Icon name="chevron-right" size={16} className="text-ink3" />
                </Link>
                {can(LEVELS[l].write) ? null : <Badge tone="neutral">{t('readonly.badge')}</Badge>}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
