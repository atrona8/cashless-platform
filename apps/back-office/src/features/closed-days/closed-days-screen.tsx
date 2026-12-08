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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WriteDialog } from '@/components/write-dialog';
import { bffGet } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { AddDialog } from './add-dialog';
import { removeClosedDay, type ClosedDay, type ClosedDayList } from './closed-days-write';
import { CLOSED_DAYS_MESSAGES } from './messages';

const COUNTRY = /^[A-Z]{2}$/;

export function ClosedDaysScreen() {
  return (
    <RequireOperation op="listClosedDays">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(CLOSED_DAYS_MESSAGES);
  const { can } = useStaff();
  const thisYear = new Date().getUTCFullYear();
  const [picked, setPicked] = useState('');
  const [typed, setTyped] = useState('');
  const [year, setYear] = useState(String(thisYear));
  const [adding, setAdding] = useState(false);
  const country = COUNTRY.test(typed) ? typed : picked;
  const yearOk = /^\d{4}$/.test(year);
  const profiles = useCursorList<{ country_code: string }>(
    'listJurisdictionProfiles',
    {},
    { limit: 200 },
  );
  const countries = Array.from(new Set(profiles.items.map((p) => p.country_code))).sort();
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          can('addClosedDay') && country ? (
            <Button type="button" onClick={() => setAdding(true)}>
              {t('add.open')}
            </Button>
          ) : undefined
        }
      />
      <div className="mb-4 flex flex-wrap items-start gap-4">
        <div>
          <Label htmlFor="cd-pick">{t('filter.country')}</Label>
          <select
            id="cd-pick"
            value={picked}
            onChange={(e) => {
              setPicked(e.target.value);
              setTyped('');
            }}
            className="flex h-9 w-48 rounded-r border border-line2 bg-surface px-3 text-sm"
          >
            <option value="">{t('filter.pick')}</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="max-w-xs">
          <Label htmlFor="cd-other">{t('filter.other')}</Label>
          <Input
            id="cd-other"
            value={typed}
            maxLength={2}
            onChange={(e) => setTyped(e.target.value.toUpperCase().slice(0, 2))}
          />
          {typed !== '' && !COUNTRY.test(typed) ? (
            <div className="mt-1 text-xs text-ink3">{t('filter.invalid')}</div>
          ) : null}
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
      {country && yearOk ? (
        <Calendar country={country} year={year} />
      ) : (
        <p className="text-sm text-ink2">{t('empty.noCountry')}</p>
      )}
      {adding && country ? (
        <AddDialogHost country={country} onClose={() => setAdding(false)} />
      ) : null}
    </>
  );
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: ['listClosedDays'] });
}

function AddDialogHost({ country, onClose }: { country: string; onClose: () => void }) {
  const invalidate = useInvalidate();
  return (
    <AddDialog
      country={country}
      onClose={onClose}
      onConflict={invalidate}
      onDone={() => {
        invalidate();
        onClose();
      }}
    />
  );
}

function Calendar({ country, year }: { country: string; year: string }) {
  const t = useT(CLOSED_DAYS_MESSAGES);
  const tc = useCommonT();
  const { can } = useStaff();
  const invalidate = useInvalidate();
  const [removing, setRemoving] = useState<ClosedDay | null>(null);
  const q = useQuery({
    queryKey: ['listClosedDays', country, year],
    queryFn: () => bffGet<ClosedDayList>('listClosedDays', { country_code: country, year }),
  });
  const rows = q.data?.data ?? [];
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
                    ...(can('removeClosedDay')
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
