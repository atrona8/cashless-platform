'use client';
// COM-06 (plateforme) : lecture du journal d'audit d'un prestataire. Prestataire choisi dans une liste, motif obligatoire
// (dialogue), lecture sous réauthentification récente (`useWrite` via `WriteDialog`). Le motif part en en-tête
// `X-Audit-Reason` encodé en pourcentage (jamais dans l'adresse) ; il vit dans l'état du composant le temps de la
// lecture, sans stockage ni cache de requête. Chaque page lue est inscrite par l'API dans le journal du prestataire.
import { useRef, useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import { codeLabel } from '@/features/audit/audit-labels';
import { auditMessages } from '@/features/audit/messages';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { useBoundedItems } from '@/lib/api/bounded-count';
import type { CursorPage, Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { OPERATOR_AUDIT_MESSAGES } from './messages';

type Row = Ok<'listOperatorAuditEvents'>['data'][number];
interface OperatorChoice {
  operator_id: string;
  legal_name: string;
}
const toOption = (o: OperatorChoice): ComboboxOption => ({
  value: o.operator_id,
  label: o.legal_name || o.operator_id.slice(0, 8),
  hint: o.operator_id.slice(0, 8),
});

export const REASON_MIN = 10;
export const REASON_MAX = 500;
/** Borne du relais sur l'en-tête encodé (`validateAuditReason`) : plus long, il répond un 400 générique. */
export const REASON_ENCODED_MAX = 1500;
const PAGE = 50;

/** Motif en en-tête : UTF-8 encodé en pourcentage (l'API le décode ; le relais n'accepte que des caractères sûrs). */
export const reasonHeader = (reason: string): Record<string, string> => ({
  'X-Audit-Reason': encodeURIComponent(reason),
});

function readPage(operatorId: string, reason: string, cursor?: string): Promise<CursorPage<Row>> {
  return bffGet<CursorPage<Row>>(
    'listOperatorAuditEvents',
    { operator_id: operatorId, cursor, limit: PAGE },
    { headers: reasonHeader(reason) },
  );
}

interface Reading {
  operatorId: string;
  name: string;
  reason: string;
  rows: Row[];
  next: string | null;
  hasMore: boolean;
}

export function OperatorAuditReader() {
  const { can } = useStaff();
  if (!can('listOperatorAuditEvents')) return null;
  return <Reader />;
}

function Reader() {
  const t = useT(OPERATOR_AUDIT_MESSAGES);
  const [operatorId, setOperatorId] = useState('');
  const [asking, setAsking] = useState(false);
  const [reading, setReading] = useState<Reading | null>(null);
  const lastReason = useRef('');
  const operators = useBoundedItems<OperatorChoice>('listOperators', {});
  const options = useOptionsFrom(operators.data?.items, toOption);
  const nameOf = (id: string): string =>
    options.find((o) => o.value === id)?.label ?? id.slice(0, 8);

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-3 text-sm text-ink2">{t('intro')}</p>
        <Banner tone="info" className="mb-3">
          {t('notice')}
        </Banner>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-72">
            <Combobox
              id="operator-audit-operator"
              label={t('operator.label')}
              options={options}
              value={operatorId || null}
              onChange={(v) => setOperatorId(v ?? '')}
              loading={operators.isLoading}
              error={operators.isError ? t('operator.error') : null}
              emptyText={t('operator.none')}
              searchable
            />
          </div>
          <Button type="button" disabled={!operatorId} onClick={() => setAsking(true)}>
            {t('read.open')}
          </Button>
        </div>
        {reading ? (
          <ReadingTable
            reading={reading}
            onMore={(r) => setReading(r)}
            onClose={() => setReading(null)}
          />
        ) : null}
      </CardContent>
      {asking ? (
        <WriteDialog<CursorPage<Row>>
          title={t('dialog.title')}
          summary={t('dialog.summary', { name: nameOf(operatorId) })}
          reason={{ label: t('reason.label'), required: true, maxLength: REASON_MAX }}
          confirmLabel={t('dialog.confirm')}
          run={(_key, reason) => {
            if (reason.length < REASON_MIN || reason.length > REASON_MAX) {
              return Promise.reject(
                new ApiFailure({
                  status: 422,
                  code: 'VALIDATION_FAILED',
                  fieldErrors: [{ pointer: '/reason', message: t('reason.tooShort') }],
                }),
              );
            }
            if (encodeURIComponent(reason).length > REASON_ENCODED_MAX) {
              return Promise.reject(
                new ApiFailure({
                  status: 422,
                  code: 'VALIDATION_FAILED',
                  fieldErrors: [{ pointer: '/reason', message: t('reason.tooLongEncoded') }],
                }),
              );
            }
            lastReason.current = reason;
            return readPage(operatorId, reason);
          }}
          onDone={(page) => {
            setReading({
              operatorId,
              name: nameOf(operatorId),
              reason: lastReason.current,
              rows: page.data,
              next: page.next_cursor ?? null,
              hasMore: Boolean(page.has_more && page.next_cursor),
            });
            lastReason.current = '';
            setAsking(false);
          }}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </Card>
  );
}

function ReadingTable({
  reading,
  onMore,
  onClose,
}: {
  reading: Reading;
  onMore: (r: Reading) => void;
  onClose: () => void;
}) {
  const t = useT(OPERATOR_AUDIT_MESSAGES);
  const ta = useT(auditMessages);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const loadMore = (): void => {
    if (loading || !reading.next) return;
    setLoading(true);
    setError(null);
    readPage(reading.operatorId, reading.reason, reading.next)
      .then((page) =>
        onMore({
          ...reading,
          rows: [...reading.rows, ...page.data],
          next: page.next_cursor ?? null,
          hasMore: Boolean(page.has_more && page.next_cursor),
        }),
      )
      .catch((e: unknown) => setError(e))
      .finally(() => setLoading(false));
  };
  const actionLabel = (code: string): string => {
    const key = `action.${code}`;
    const own = t(key);
    return own === key ? codeLabel(ta, 'action', code) : own;
  };
  return (
    <section className="mt-4" aria-label={t('reading', { name: reading.name })}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold">{t('reading', { name: reading.name })}</h3>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          {t('close')}
        </Button>
      </div>
      <DataTable<Row>
        emptyText={t('empty')}
        rows={reading.rows}
        rowKey={(r) => r.audit_id}
        columns={[
          { key: 'date', header: t('col.date'), cell: (r) => <DateTime iso={r.occurred_at} /> },
          {
            key: 'actor',
            header: t('col.actor'),
            cell: (r) => (r.actor_id ? r.actor_id.slice(0, 8) : ''),
          },
          { key: 'action', header: t('col.action'), cell: (r) => actionLabel(r.action) },
          {
            key: 'object',
            header: t('col.object'),
            cell: (r) => `${r.object_type ?? ''} ${r.object_id ?? ''}`.trim(),
          },
        ]}
      />
      {error ? <ErrorBanner error={error} onRetry={loadMore} /> : null}
      <p className="mt-2 text-xs text-ink3">{t('more')}</p>
      <LoadMore hasMore={reading.hasMore} onLoadMore={loadMore} loading={loading} />
    </section>
  );
}
