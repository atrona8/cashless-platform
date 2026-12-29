'use client';
// Résolution d'une anomalie sur sa fiche (FR-006, ADR-433, ADR-444). Montants et parties débitées :
// ceux que rend le serveur, jamais recalculés. Affichage seulement : l'API juge chaque droit.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { Anomaly } from './kinds';
import { anomaliesMessages } from './messages';
import { RESOLUTION_ACTIONS, type AnomalyResolution } from './resolution';
import { ResolutionDialog } from './resolution-dialog';

export function ResolutionPanel({ anomaly, onChanged }: { anomaly: Anomaly; onChanged(): void }) {
  const t = useT(anomaliesMessages);
  const { can } = useStaff();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  const action = RESOLUTION_ACTIONS[anomaly.kind];
  const resolution = anomaly.resolution;
  const open = anomaly.status === 'OPEN';
  const mayAsk = can('requestAnomalyResolution');

  function reload(): void {
    void queryClient.invalidateQueries({ queryKey: ['listApprovalRequests'] });
    void queryClient.invalidateQueries({ queryKey: ['listAnomalies'] });
    onChanged();
  }

  if (!resolution && !(open && action && mayAsk)) return null;
  return (
    <section aria-labelledby="resolution-title" className="mt-5 border-t border-line pt-4">
      <h3 id="resolution-title" className="mb-2 text-sm font-semibold text-ink">
        {t('resolution.title')}
      </h3>
      {resolution ? (
        <Readout anomaly={anomaly} resolution={resolution} />
      ) : (
        <>
          <LastFailure anomalyId={anomaly.anomaly_id} action={action!} />
          {anomaly.resolvable === true ? (
            <Button onClick={() => setAsking(true)}>{t('resolve.button')}</Button>
          ) : anomaly.resolvable === false ? (
            <Banner tone="warn">{t('resolution.notResolvable')}</Banner>
          ) : null}
        </>
      )}
      {asking ? (
        <ResolutionDialog
          anomaly={anomaly}
          onDone={() => {
            setAsking(false);
            reload();
          }}
          // Un refus peut venir d'un changement d'état : la fiche est toujours relue.
          onClose={() => {
            setAsking(false);
            reload();
          }}
        />
      ) : null}
    </section>
  );
}

/**
 * Demande en attente, sans objet, ou résolution écrite ou close. Une résolution n'est faite que si le
 * serveur le dit (valideur ou écriture) : le statut de l'anomalie seul ne le prouve pas, elle a pu
 * être close autrement (annulation de la vente) pendant que la demande attendait.
 */
function Readout({ anomaly, resolution }: { anomaly: Anomaly; resolution: AnomalyResolution }) {
  const t = useT(anomaliesMessages);
  const locale = useLocale();
  const { can, profile } = useStaff();
  const done = resolution.approved_by !== null || resolution.transaction_id !== null;
  const pending = !done && anomaly.status === 'OPEN';
  const mine = resolution.requested_by === profile.user_id;
  const mayDecide = can('requestAnomalyResolution');
  const offSystem = resolution.transaction_id !== null && anomaly.kind !== 'OFFLINE_SHORTFALL';
  if (!done && !pending)
    return (
      <Banner tone="info">
        <p>{t('resolution.moot')}</p>
        {mayDecide ? (
          <Link
            className="mt-1 inline-block underline"
            href={`/${locale}/approvals/${resolution.approval_request_id}`}
          >
            {t('detail.pending.link')}
          </Link>
        ) : null}
      </Banner>
    );
  return (
    <div className="space-y-3">
      <Debits anomaly={anomaly} resolution={resolution} />
      <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2 [&>dt]:text-ink2">
        <dt>{t('resolution.requestedBy')}</dt>
        <dd>
          <ObjectLabel type="user" id={resolution.requested_by} />
        </dd>
        {resolution.approved_by ? (
          <>
            <dt>{t('resolution.approvedBy')}</dt>
            <dd>
              <ObjectLabel type="user" id={resolution.approved_by} />
            </dd>
          </>
        ) : null}
      </dl>
      {resolution.debits.length === 0 ? (
        <Banner tone="info">
          {t(pending ? 'resolution.noEntry.pending' : 'resolution.noEntry.done')}
        </Banner>
      ) : null}
      {pending ? (
        <Banner tone="gold" role="status">
          <p>{t('resolution.pending')}</p>
          {mine && mayDecide ? <p className="mt-1">{t('resolve.sole')}</p> : null}
          {mayDecide ? (
            <Link
              className="mt-1 inline-block underline"
              href={`/${locale}/approvals/${resolution.approval_request_id}`}
            >
              {t(mine ? 'detail.pending.link' : 'resolution.validate')}
            </Link>
          ) : null}
        </Banner>
      ) : null}
      {offSystem ? (
        <Banner tone="info">
          <p>{t('resolution.offSystem')}</p>
          {can('getPartyStatement') && anomaly.event_id ? (
            <Link
              className="mt-1 inline-block underline"
              href={`/${locale}/finance/${anomaly.event_id}?tab=statement`}
            >
              {t('resolution.statements')}
            </Link>
          ) : null}
        </Banner>
      ) : null}
    </div>
  );
}

function Debits({ anomaly, resolution }: { anomaly: Anomaly; resolution: AnomalyResolution }) {
  const t = useT(anomaliesMessages);
  const money = (minor: number) =>
    anomaly.currency ? <Money minor={minor} currency={anomaly.currency} /> : String(minor);
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2 [&>dt]:text-ink2 [&>dd]:tabular-nums">
      <dt>{t('resolution.amount')}</dt>
      <dd>{money(resolution.amount)}</dd>
      {resolution.debits.map((d) => (
        <div key={d.party} className="contents">
          <dt>{t(`resolution.debit.${d.party}`)}</dt>
          <dd>{money(d.amount)}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Une demande échouée à l'exécution (montant ou contrat changé) disparaît de l'anomalie : la
 * première page des demandes échouées de la même action la signale.
 */
function LastFailure({ anomalyId, action }: { anomalyId: string; action: string }) {
  const t = useT(anomaliesMessages);
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['listApprovalRequests', 'failedResolution', action],
    queryFn: () =>
      bffGet<Ok<'listApprovalRequests'>>('listApprovalRequests', {
        status: 'FAILED',
        action,
        limit: 100,
      }),
  });
  const failed = q.data?.data?.find((r) => r.target_id === anomalyId);
  if (!failed) return null;
  return (
    <Banner tone="danger" className="mb-3">
      <p>{t('resolution.failed')}</p>
      <Link
        className="mt-1 inline-block underline"
        href={`/${locale}/approvals/${failed.approval_request_id}`}
      >
        {t('detail.pending.link')}
      </Link>
    </Banner>
  );
}
