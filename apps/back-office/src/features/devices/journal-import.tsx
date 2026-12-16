'use client';
// SUP-04, résultat du dernier import de journal d'un terminal révoqué (`getDeviceJournalImport`). L'identifiant de
// l'import est la cible de la demande d'approbation `DEVICE_JOURNAL_IMPORT` de ce terminal (la plus récente) ;
// l'écran n'affiche que des comptes et les motifs de refus, jamais le contenu d'une vente.
import { useQuery } from '@tanstack/react-query';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ErrorBanner } from '@/components/error-banner';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { CursorPage, Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { DEVICES_MESSAGES } from './messages';
import type { components } from '@cashless/contracts';

type Approval = components['schemas']['ApprovalRequest'];
type ImportResult = Ok<'getDeviceJournalImport'>;

const PAGE = 100;

/** Demande d'import la plus récente de ce terminal (le contrat ne filtre pas par terminal : filtre sur la page). */
async function latestRequest(deviceId: string): Promise<Approval | null> {
  const page = await bffGet<CursorPage<Approval>>('listApprovalRequests', {
    action: 'DEVICE_JOURNAL_IMPORT',
    limit: PAGE,
  });
  return (
    page.data.find(
      (a) => (a.payload as Record<string, unknown> | undefined)?.device_id === deviceId,
    ) ?? null
  );
}

export function summarize(r: ImportResult): {
  batches: number;
  ops: number;
  accepted: number;
  rejected: number;
  abandoned: number;
  missing: number;
  reasons: Array<[string, number]>;
} {
  const results = r.results ?? [];
  const reasons = new Map<string, number>();
  let ops = 0;
  let rejected = 0;
  let abandoned = 0;
  let missing = 0;
  for (const batch of results) {
    if (batch.abandoned) abandoned += 1;
    missing += batch.missing_seqs.length;
    for (const op of batch.results) {
      ops += 1;
      if (op.status === 'REJECTED') {
        rejected += 1;
        const reason = op.reject_reason ?? 'UNKNOWN';
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
      }
    }
  }
  return {
    batches: results.length,
    ops,
    accepted: ops - rejected,
    rejected,
    abandoned,
    missing,
    reasons: [...reasons.entries()],
  };
}

export function JournalImport({ deviceId }: { deviceId: string }) {
  const t = useT(DEVICES_MESSAGES);
  const tc = useCommonT();
  const { can } = useStaff();
  const allowed = can('getDeviceJournalImport');
  const request = useQuery({
    queryKey: ['journalImportRequest', deviceId],
    queryFn: () => latestRequest(deviceId),
    enabled: allowed,
  });
  const req = request.data;
  const importId = req?.target_id ?? null;
  const executed = req?.status === 'EXECUTED' && importId !== null;
  const result = useQuery({
    queryKey: ['getDeviceJournalImport', deviceId, importId],
    queryFn: () =>
      bffGet<ImportResult>('getDeviceJournalImport', {
        device_id: deviceId,
        import_id: importId ?? '',
      }),
    enabled: allowed && executed,
    retry: false,
  });
  if (!allowed) return null;

  const refresh = (): void => {
    void request.refetch();
    if (executed) void result.refetch();
  };
  const notFound = result.error instanceof ApiFailure && result.error.status === 404;

  let body;
  if (request.isPending || (executed && result.isPending)) {
    body = <p className="text-sm text-ink2">{tc('loading')}</p>;
  } else if (request.error) {
    body = <ErrorBanner error={request.error} onRetry={refresh} />;
  } else if (!req || notFound) {
    body = <p className="text-sm text-ink2">{t('jimport.none')}</p>;
  } else if (req.status === 'PENDING' || req.status === 'APPROVED') {
    body = <Banner tone="info">{t('jimport.waiting')}</Banner>;
  } else if (!executed) {
    body = <Banner tone="warn">{t('jimport.refusedRequest', { status: req.status })}</Banner>;
  } else if (result.error) {
    body = <ErrorBanner error={result.error} onRetry={refresh} />;
  } else if (!result.data) {
    body = <p className="text-sm text-ink2">{t('jimport.none')}</p>;
  } else if (result.data.status === 'PROCESSING') {
    body = <Banner tone="info">{t('jimport.processing')}</Banner>;
  } else if (result.data.status === 'FAILED') {
    body = <Banner tone="danger">{t('jimport.failed')}</Banner>;
  } else {
    const s = summarize(result.data);
    body = (
      <div className="space-y-1 text-sm">
        <p>
          {t('jimport.applied', {
            batches: s.batches,
            ops: s.ops,
            accepted: s.accepted,
            rejected: s.rejected,
          })}
        </p>
        {s.reasons.length > 0 ? (
          <ul className="list-disc pl-5 text-ink2">
            {s.reasons.map(([reason, n]) => (
              <li key={reason}>
                {reason} : {n}
              </li>
            ))}
          </ul>
        ) : null}
        {s.abandoned > 0 ? <p>{t('jimport.abandoned', { n: s.abandoned })}</p> : null}
        {s.missing > 0 ? <p>{t('jimport.missing', { n: s.missing })}</p> : null}
      </div>
    );
  }

  return (
    <Card className="mt-4" aria-label={t('jimport.title')}>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-ink">{t('jimport.title')}</h3>
          <Button type="button" size="sm" variant="secondary" onClick={refresh}>
            {t('jimport.refresh')}
          </Button>
        </div>
        <p className="mb-3 text-xs text-ink3">{t('jimport.hint')}</p>
        {body}
      </CardContent>
    </Card>
  );
}
