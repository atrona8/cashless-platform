'use client';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { useCommonT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { useNavItems } from './shell-context';

/** Accueil : les écrans ouverts de la coque courante. Aucun chiffre, aucune opération appelée. */
export function Dashboard() {
  const t = useCommonT();
  const { profile, roles } = useStaff();
  const items = useNavItems();
  const entries = items.filter((i) => i.href !== null && i.id !== 'BO-01');
  const soon = items.filter((i) => i.state === 'soon').length;
  return (
    <>
      <PageHeader title={t('dashboard.welcome', { name: profile.display_name })} />
      <section className="mb-6">
        <h2 className="mb-2 text-sm font-medium text-ink2">{t('dashboard.roles')}</h2>
        <div className="flex flex-wrap gap-3">
          {[...roles].map((r) => (
            <Badge key={r}>{t(`roles.${r}`)}</Badge>
          ))}
        </div>
      </section>
      {soon > 0 ? (
        <Banner tone="info" className="mb-6">
          {t(soon === 1 ? 'dashboard.soon.one' : 'dashboard.soon.other', { count: soon })}
        </Banner>
      ) : null}
      <section>
        <h2 className="mb-2 text-sm font-medium text-ink2">{t('dashboard.shortcuts')}</h2>
        {entries.length === 0 ? (
          <p className="text-sm text-ink2">{t('dashboard.noShortcuts')}</p>
        ) : (
          <Card>
            {entries.map((e) => (
              <ListRow
                key={e.id}
                href={e.href ?? undefined}
                title={
                  <span className="inline-flex items-center gap-2.5">
                    <Icon name={e.icon} size={18} className="text-ink2" />
                    {e.label}
                  </span>
                }
              />
            ))}
          </Card>
        )}
      </section>
    </>
  );
}
