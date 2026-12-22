'use client';
// PLT-08 : calendrier des jours fermés d'un pays. Trois sections (jours de semaine, fêtes fixes, fêtes datées de
// l'année), bandeau si les fêtes datées de l'année manquent, ajout et retrait avec réauthentification.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs } from '@/components/ui/tabs';
import { WriteDialog } from '@/components/write-dialog';
import { bffGet } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { countryOptions } from '@/features/jurisdictions/reference-options';
import { AddDialog } from './add-dialog';
import { removeClosedDay, type ClosedDay, type ClosedDayList } from './closed-days-write';
import { CLOSED_DAYS_MESSAGES } from './messages';

export function ClosedDaysScreen() {
  return (
    <RequireOperation op="listClosedDays">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(CLOSED_DAYS_MESSAGES);
  const { can, operatorId } = useStaff();
  // Prestataire : il tient ses propres jours et lit ceux du pays (ADR-413). Plateforme : jours du pays.
  const [tab, setTab] = useState<'mine' | 'country'>('mine');
  const owner = !operatorId ? undefined : tab === 'mine' ? operatorId : null;
  const thisYear = new Date().getUTCFullYear();
  const [picked, setPicked] = useState('');
  const [year, setYear] = useState(String(thisYear));
  const [adding, setAdding] = useState(false);
  const country = picked;
  const yearOk = /^\d{4}$/.test(year);
  const profiles = useCursorList<{ country_code: string }>(
    'listJurisdictionProfiles',
    {},
    { limit: 200 },
  );
  const locale = useLocale();
  // Pays ayant un profil en tête (hint), puis toute la liste ISO : un pays sans profil reste choisissable.
  const withProfile = new Set(profiles.items.map((p) => p.country_code));
  const countryChoices = countryOptions(locale).map((o) =>
    withProfile.has(o.value) ? { ...o, hint: `${o.value} ✓` } : o,
  );
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t(operatorId ? 'subtitle.operator' : 'subtitle')}
        actions={
          can('addClosedDay') && country && owner !== null ? (
            <Button type="button" onClick={() => setAdding(true)}>
              {t('add.open')}
            </Button>
          ) : undefined
        }
      />
      <div className="mb-4 flex flex-wrap items-start gap-4">
        <div className="w-64">
          <Combobox
            id="cd-pick"
            label={t('filter.country')}
            options={countryChoices}
            value={picked || null}
            onChange={(v) => setPicked(v ?? '')}
            placeholder={t('filter.pick')}
            emptyText={t('combo.empty')}
          />
        </div>
        <div className="max-w-[8rem]">
          <Label htmlFor="cd-year">{t('filter.year')}</Label>
          <Input
            id="cd-year"
            value={year}
            inputMode="numeric"
            maxLength={4}
            onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </div>
      </div>
      {operatorId ? (
        <div className="mb-4">
          <Tabs
            label={t('tabs.label')}
            current={tab}
            onSelect={(k) => setTab(k as 'mine' | 'country')}
            items={[
              { key: 'mine', label: t('tab.mine') },
              { key: 'country', label: t('tab.country') },
            ]}
          />
        </div>
      ) : null}
      {country && yearOk ? (
        <Calendar country={country} year={year} owner={owner} />
      ) : (
        <p className="text-sm text-ink2">{t('empty.noCountry')}</p>
      )}
      {adding && country ? (
        <AddDialogHost
          country={country}
          own={Boolean(operatorId)}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: ['listClosedDays'] });
}

function AddDialogHost({
  country,
  own,
  onClose,
}: {
  country: string;
  own: boolean;
  onClose: () => void;
}) {
  const invalidate = useInvalidate();
  return (
    <AddDialog
      country={country}
      own={own}
      onClose={onClose}
      onConflict={invalidate}
      onDone={() => {
        invalidate();
        onClose();
      }}
    />
  );
}

function Calendar({
  country,
  year,
  owner,
}: {
  country: string;
  year: string;
  /** Propriétaire montré : un prestataire, `null` = le pays (lecture seule) ; absent : tout (plateforme). */
  owner: string | null | undefined;
}) {
  const t = useT(CLOSED_DAYS_MESSAGES);
  const tc = useCommonT();
  const { can } = useStaff();
  const invalidate = useInvalidate();
  const [removing, setRemoving] = useState<ClosedDay | null>(null);
  const q = useQuery({
    queryKey: ['listClosedDays', country, year],
    queryFn: () => bffGet<ClosedDayList>('listClosedDays', { country_code: country, year }),
  });
  const rows = (q.data?.data ?? []).filter(
    (d) => owner === undefined || (d.operator_id ?? null) === owner,
  );
  const removable = can('removeClosedDay') && owner !== null;
  const sections: Array<{ kind: ClosedDay['kind']; title: string }> = [
    { kind: 'WEEKLY', title: t('section.weekly') },
    { kind: 'FIXED', title: t('section.fixed') },
    { kind: 'DATED', title: t('section.dated', { year }) },
  ];
  const dayText = (d: ClosedDay): string =>
    d.kind === 'WEEKLY'
      ? t(`wd.${d.weekday ?? 0}`)
      : d.kind === 'FIXED'
        ? (d.month_day ?? '')
        : (d.on_date ?? '');
  return (
    <div className="flex flex-col gap-6">
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data?.missing_dated_for_year ? (
        <Banner tone="warn">{t('banner.missing', { year })}</Banner>
      ) : null}
      {q.data
        ? sections.map((s) => (
            <Card key={s.kind}>
              <CardHeader>
                <CardTitle>{s.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <DataTable<ClosedDay>
                  emptyText={t('section.empty')}
                  rows={rows.filter((d) => d.kind === s.kind)}
                  rowKey={(d) => d.closed_day_id}
                  columns={[
                    { key: 'day', header: t('col.day'), cell: (d) => dayText(d) },
                    { key: 'label', header: t('col.label'), cell: (d) => d.label },
                    ...(removable
                      ? [
                          {
                            key: 'rm',
                            header: '',
                            cell: (d: ClosedDay) => (
                              <Button
                                type="button"
                                variant="ghost"
                                aria-label={`${t('remove.button')} ${d.label}`}
                                onClick={() => setRemoving(d)}
                              >
                                {t('remove.button')}
                              </Button>
                            ),
                          },
                        ]
                      : []),
                  ]}
                />
              </CardContent>
            </Card>
          ))
        : null}
      {removing ? (
        <WriteDialog<void>
          title={t('remove.title')}
          summary={t('remove.summary', { label: removing.label, country })}
          destructive
          confirmLabel={t('remove.confirm')}
          run={(key) => removeClosedDay(removing.closed_day_id, key)}
          onDone={() => {
            setRemoving(null);
            invalidate();
          }}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </div>
  );
}
