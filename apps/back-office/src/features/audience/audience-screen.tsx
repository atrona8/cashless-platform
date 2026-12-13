'use client';
// Public d'un événement (mission K, FR-012) : grille tranche d'âge × sexe. Une case de 1 à 4 est masquée par l'API
// (`count` nul) et s'affiche « < 5 », jamais 0. Aucun total, aucune marge, aucun graphique qui en recompose un :
// le client n'additionne rien.
import { useQuery } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Card, CardContent } from '@/components/ui/card';
import { Loading } from '@/features/events/loading';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { AUDIENCE_MESSAGES } from './messages';

type Stats = Ok<'getEventAudienceStats'>;
const BANDS = ['UNDER_18', '18_24', '25_34', '35_44', '45_54', '55_PLUS'] as const;
const SEXES = ['FEMALE', 'MALE', 'UNDISCLOSED'] as const;

export function AudienceScreen({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="getEventAudienceStats">
      <Body eventId={eventId} />
    </RequireOperation>
  );
}

function Body({ eventId }: { eventId: string }) {
  const t = useT(AUDIENCE_MESSAGES);
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['getEventAudienceStats', eventId],
    queryFn: () => bffGet<Stats>('getEventAudienceStats', { event_id: eventId }),
    retry: false,
  });
  const header = (
    <PageHeader
      title={t('title')}
      subtitle={t('subtitle')}
      back={{ href: `/${locale}/events/${eventId}`, label: t('back') }}
    />
  );
  if (q.error)
    return (
      <>
        {header}
        <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
      </>
    );
  if (!q.data)
    return (
      <>
        {header}
        <Loading />
      </>
    );
  const stats = q.data;
  const cell = (band: string, sex: string) =>
    stats.cells.find((c) => c.age_band === band && c.sex === sex);
  return (
    <>
      {header}
      <Card>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-ink2">{t('reference', { date: stats.age_reference_date })}</p>
          <table className="w-full max-w-2xl border-collapse text-sm">
            <caption className="sr-only">{t('table.caption')}</caption>
            <thead>
              <tr className="border-b border-line text-left text-ink2">
                <th scope="col" className="py-2 pr-4 font-medium">
                  {t('col.band')}
                </th>
                {SEXES.map((s) => (
                  <th key={s} scope="col" className="py-2 pr-4 text-right font-medium">
                    {t(`sex.${s}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BANDS.map((b) => (
                <tr key={b} className="border-b border-line">
                  <th scope="row" className="py-2 pr-4 text-left font-medium">
                    {t(`band.${b}`)}
                  </th>
                  {SEXES.map((s) => {
                    const c = cell(b, s);
                    const text =
                      !c || c.masked || c.count === null
                        ? t('masked.cell', { n: stats.min_cell_size })
                        : String(c.count);
                    return (
                      <td
                        key={s}
                        className="py-2 pr-4 text-right tabular-nums"
                        data-masked={!c || c.masked || c.count === null ? 'true' : undefined}
                      >
                        {text}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-ink2">{t('masked.note', { n: stats.min_cell_size })}</p>
        </CardContent>
      </Card>
    </>
  );
}
