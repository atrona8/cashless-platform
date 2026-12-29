'use client';
// Demande de résolution (FR-006, ADR-433). Aucun montant ni partie débitée n'est saisi : le serveur
// les calcule, et la demande créée les montre avant toute validation. La fenêtre `WriteDialog` garde
// la clé d'idempotence, bloque le double envoi et, après une reconnexion, ne renvoie pas une saisie
// modifiée sans nouveau clic (OP-N401).
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { Banner } from '@/components/ui/banner';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { Anomaly } from './kinds';
import { anomaliesMessages } from './messages';

export const RESOLUTION_REASON_MAX = 500;

export function ResolutionDialog({
  anomaly,
  onDone,
  onClose,
}: {
  anomaly: Anomaly;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useT(anomaliesMessages);
  const staff = useStaff();
  const [fault, setFault] = useState(false);
  const faultRef = useRef(fault);
  faultRef.current = fault;
  const indemnity = anomaly.kind === 'NON_COMPLIANT_OPERATION';
  // Le défaut du logiciel ne déplace la perte que d'un terminal fourni par le commerçant.
  const device = useQuery({
    queryKey: ['getDevice', anomaly.device_id],
    queryFn: () => bffGet<Ok<'getDevice'>>('getDevice', { device_id: anomaly.device_id! }),
    enabled: indemnity && anomaly.device_id !== null,
  });
  const unknownProvider = indemnity && anomaly.device_id !== null && !device.data;
  const merchantDevice = indemnity && device.data?.provided_by === 'MERCHANT';

  async function run(idempotencyKey: string, reason: string): Promise<unknown> {
    try {
      return await bffPost(
        'requestAnomalyResolution',
        { anomaly_id: anomaly.anomaly_id },
        { reason, ...(merchantDevice && faultRef.current ? { software_fault: true } : {}) },
        { idempotencyKey },
      );
    } catch (err) {
      // Droits retirés en cours de session : relire le profil.
      if (err instanceof ApiFailure && err.status === 403) staff.onForbidden();
      throw err;
    }
  }

  function describe(f: ApiFailure): string | undefined {
    if (f.status === 422 && f.reason === 'ANOMALY_SETTLEMENT_CAP') return t('resolve.error.cap');
    if (f.status === 422) return t('resolve.error.state');
    if (f.code === 'CONFLICT_STATE') return t('resolve.error.conflict');
    if (f.status === 403) return t('resolve.error.forbidden');
    return undefined;
  }

  return (
    <WriteDialog<unknown>
      title={t('resolve.title')}
      summary={
        <div className="space-y-2">
          {anomaly.amount !== null && anomaly.currency ? (
            <p className="text-ink">
              {t('resolve.amount')} <Money minor={anomaly.amount} currency={anomaly.currency} />
            </p>
          ) : null}
          <p>{t('resolve.computed')}</p>
          <p>{t('resolve.second')}</p>
          <p>{t('resolve.sole')}</p>
          {anomaly.kind === 'LATE_OFFLINE_SYNC' ? (
            <Banner tone="warn">{t('resolve.syncWarning')}</Banner>
          ) : null}
        </div>
      }
      extra={(abandon) => (
        <>
          {device.error ? (
            <div className="mb-3">
              <p className="mb-1 text-sm text-red">{t('resolve.providerUnknown')}</p>
              <ErrorBanner error={device.error} onRetry={() => void device.refetch()} />
            </div>
          ) : null}
          {merchantDevice ? (
            <div className="mb-3 text-sm">
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={fault}
                  onChange={(e) => {
                    abandon();
                    setFault(e.target.checked);
                  }}
                />
                <span>{t('resolve.softwareFault')}</span>
              </label>
              <p className="mt-1 text-xs text-ink2">{t('resolve.softwareFault.help')}</p>
            </div>
          ) : null}
        </>
      )}
      reason={{ label: t('resolve.reason'), required: true, maxLength: RESOLUTION_REASON_MAX }}
      blocked={unknownProvider}
      describeFailure={describe}
      confirmLabel={t('resolve.confirm')}
      run={run}
      onDone={onDone}
      onClose={onClose}
    />
  );
}
