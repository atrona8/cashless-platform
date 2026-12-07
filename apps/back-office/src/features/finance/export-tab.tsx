'use client';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CsvDownloadButton } from './csv-download';
import { financeMessages } from './messages';
import type { FinanceEvent } from './use-finance-event';

/** Date `AAAA-MM-JJ` d'un instant dans le fuseau de l'événement ; vide si absent. */
export function localDate(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

export function ExportTab({ event }: { event: FinanceEvent }) {
  const t = useT(financeMessages);
  const { operatorId, roles } = useStaff();
  const entities: Array<{ kind: 'ORGANIZER' | 'OPERATOR'; id: string }> = [];
  if (roles.has('ORGANIZER_ADMIN')) entities.push({ kind: 'ORGANIZER', id: event.organizer_id });
  if (roles.has('OPERATOR_ADMIN') && operatorId)
    entities.push({ kind: 'OPERATOR', id: operatorId });
  const [entity, setEntity] = useState(entities[0]?.id ?? '');
  const [from, setFrom] = useState(localDate(event.starts_at, event.timezone));
  const [to, setTo] = useState(localDate(event.ends_at, event.timezone));
  const valid = entity !== '' && from !== '' && to !== '' && from <= to;

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{t('export.title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <label className="space-y-1 text-sm font-medium text-ink">
            <span>{t('export.entity')}</span>
            <select
              className="block h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm"
              value={entity}
              onChange={(e) => setEntity(e.target.value)}
            >
              {entities.map((e) => (
                <option key={e.id} value={e.id}>
                  {t(`export.entity.${e.kind}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium text-ink">
            <span>{t('export.from')}</span>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm font-medium text-ink">
            <span>{t('export.to')}</span>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <CsvDownloadButton
          op="exportAccounting"
          params={{ operator_id: operatorId, entity, from, to }}
          label={t('export.button')}
          fallbackName="export-comptable.csv"
          disabled={!valid}
        />
        <p className="text-sm text-ink2">{t('export.help')}</p>
      </CardContent>
    </Card>
  );
}
