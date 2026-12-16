'use client';
import { Inject, MARK } from '@/features/coherence/inject';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { bffGet } from '@/lib/api/bff-client';
import type { CursorPage } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ClassifyDialog } from './classify-dialog';
import { PspTopupLink } from './psp-topup-link';
import { kindMessageKey, type Anomaly } from './kinds';
import { anomaliesMessages } from './messages';

/** `listAnomalies` n'a pas de filtre par identifiant ni d'opération unitaire : recherche bornée. */
const PAGE_SIZE = 100;
const MAX_PAGES = 5;

async function findAnomaly(anomalyId: string, eventId?: string): Promise<Anomaly | null> {
  let cursor: string | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    const page = await bffGet<CursorPage<Anomaly>>('listAnomalies', {
      event_id: eventId,
      limit: PAGE_SIZE,
      cursor,
    });
    const hit = page.data.find((a) => a.anomaly_id === anomalyId);
    if (hit) return hit;
    if (!page.has_more || !page.next_cursor) return null;
    cursor = page.next_cursor;
  }
  return null;
}

export function AnomalyDetail({ anomalyId, eventId }: { anomalyId: string; eventId?: string }) {
  return (
    <RequireOperation op="listAnomalies">
      <Detail anomalyId={anomalyId} eventId={eventId} />
    </RequireOperation>
  );
}

function Detail({ anomalyId, eventId }: { anomalyId: string; eventId?: string }) {
  const t = useT(anomaliesMessages);
  const locale = useLocale();
  const { can } = useStaff();
  const [classifying, setClassifying] = useState(false);
  const [approvalId, setApprovalId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['anomalyDetail', anomalyId, eventId],
    queryFn: () => findAnomaly(anomalyId, eventId),
  });
  const a = q.data;
  const none = t('detail.none');
  const kindKey = a ? kindMessageKey(a.kind, anomaliesMessages.fr) : undefined;
  const canClassify = a && !a.classification && a.classifiable && can('classifyAnomaly');

  return (
    <div>
      <PageHeader
        title={t('detail.title')}
        back={{ href: `/${locale}/anomalies`, label: t('detail.back') }}
      />
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.isSuccess && !a ? <Banner tone="warn">{t('detail.notFound')}</Banner> : null}
      {approvalId ? (
        <Banner tone="gold" className="mb-4" role="status">
          {t('detail.pending')}{' '}
          <Link className="underline" href={`/${locale}/approvals/${approvalId}`}>
            {t('detail.pending.link')}
          </Link>
        </Banner>
      ) : null}
      {notice ? (
        <Banner tone="info" className="mb-4" role="status">
          {notice}
        </Banner>
      ) : null}
      {a ? (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>{t('detail.card')}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm [&>dt]:text-ink2 [&>dd]:tabular-nums">
              <dt>{t('col.kind')}</dt>
              <dd>{kindKey ? t(kindKey) : a.kind}</dd>
              <dt>{t('col.status')}</dt>
              <dd>
                <Badge tone={a.status === 'OPEN' ? 'warn' : 'ok'}>{t(`status.${a.status}`)}</Badge>
              </dd>
              <dt>{t('col.date')}</dt>
              <dd>
                <DateTime iso={a.created_at} />
              </dd>
              <dt>{t('col.amount')}</dt>
              <dd>
                {a.amount === null || a.amount === undefined || !a.currency ? (
                  none
                ) : (
                  <Money minor={a.amount} currency={a.currency} />
                )}
              </dd>
              <dt>{t('col.event')}</dt>
              <dd>{a.event_id ? <ObjectLabel type="event" id={a.event_id} /> : none}</dd>
              <dt>{t('col.device')}</dt>
              <dd>{a.device_id ? <ObjectLabel type="device" id={a.device_id} /> : none}</dd>
              <dt>{t('col.media')}</dt>
              <dd>{a.media_id ? a.media_id.slice(0, 8) : none}</dd>
              <dt>{t('col.transaction')}</dt>
              <dd>{a.transaction_id ? a.transaction_id.slice(0, 8) : none}</dd>
              <dt>{t('detail.classification')}</dt>
              <dd>
                {a.classification ? (
                  <>
                    {t('classified.reason', { reason: a.classification.reason })}
                    <br />
                    <Inject
                      text={t('classified.by', { id: MARK })}
                      node={<ObjectLabel type="user" id={a.classification.classified_by} />}
                    />{' '}
                    <DateTime iso={a.classification.classified_at} />
                  </>
                ) : (
                  none
                )}
              </dd>
            </dl>
            <PspTopupLink kind={a.kind} />
            {canClassify && !approvalId ? (
              <div className="mt-4">
                <Button onClick={() => setClassifying(true)}>{t('classify.button')}</Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      {classifying ? (
        <ClassifyDialog
          anomalyId={anomalyId}
          onClose={() => setClassifying(false)}
          onDone={() => {
            setClassifying(false);
            setNotice(t('classify.done'));
            void q.refetch();
          }}
          onConflict={() => {
            setClassifying(false);
            setNotice(t('classify.alreadyDone'));
            void q.refetch();
          }}
          onPending={(id) => {
            setClassifying(false);
            setApprovalId(id);
          }}
        />
      ) : null}
    </div>
  );
}
