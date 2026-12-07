'use client';
// Demande d'activation, de réactivation ou de suspension : une demande à deux personnes (ADR-74). L'écran ne
// change jamais le statut lui-même : il renvoie vers la demande créée (202) et recharge la fiche sur un 409.
import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { PSP_MESSAGES } from './messages';

export const COMPLIANCE_MAX = 200;
export type ChangeKind = 'activate' | 'reactivate' | 'suspend';
export type ChangeResult = { kind: 'created'; approvalRequestId: string } | { kind: 'conflict' };

const POINTER = '/compliance_ref';

export function ChangeRequestDialog({
  pspConfigId,
  change,
  onDone,
  onClose,
}: {
  pspConfigId: string;
  change: ChangeKind;
  onDone: (result: ChangeResult) => void;
  onClose: () => void;
}) {
  const t = useT(PSP_MESSAGES);
  const qc = useQueryClient();
  const suspend = change === 'suspend';
  const status = suspend ? 'SUSPENDED' : 'ACTIVE';
  const tooShort = t('change.validation');

  const run = useCallback(
    async (idempotencyKey: string, compliance: string): Promise<ChangeResult> => {
      // Contrôle avant l'envoi (aucun appel) ; l'API juge aussi. Suspension : aucun `compliance_ref` envoyé.
      if (!suspend && (compliance.length === 0 || compliance.length > COMPLIANCE_MAX)) {
        throw new ApiFailure({
          status: 400,
          code: 'VALIDATION_FAILED',
          fieldErrors: [{ pointer: POINTER, message: tooShort }],
        });
      }
      const body = suspend ? { status } : { status, compliance_ref: compliance };
      try {
        const r = await bffPost<Ok<'requestPspConfigurationChange'>>(
          'requestPspConfigurationChange',
          { psp_config_id: pspConfigId },
          body,
          { idempotencyKey },
        );
        void qc.invalidateQueries({ queryKey: ['listApprovalRequests'] });
        return { kind: 'created', approvalRequestId: r.approval_request_id };
      } catch (err) {
        if (err instanceof ApiFailure && err.status === 409 && err.code === 'CONFLICT_STATE') {
          // Transition impossible depuis le statut réel : relire la fiche.
          void qc.invalidateQueries({ queryKey: ['getPspConfiguration', pspConfigId] });
          void qc.invalidateQueries({ queryKey: ['listPspConfigurations'] });
          return { kind: 'conflict' };
        }
        throw err;
      }
    },
    [qc, pspConfigId, suspend, status, tooShort],
  );

  return (
    <WriteDialog
      title={t(`change.${change}.title`)}
      summary={
        <>
          {suspend ? (
            <Banner tone="warn" className="mb-2">
              {t('change.suspend.summary')}
            </Banner>
          ) : (
            <p>{t('change.activate.summary')}</p>
          )}
          {suspend ? null : (
            <p className="mt-1 text-xs text-slate-500">
              {t('change.compliance.hint', { max: COMPLIANCE_MAX })}
            </p>
          )}
        </>
      }
      reason={
        suspend
          ? undefined
          : {
              label: t('change.compliance.label'),
              required: true,
              maxLength: COMPLIANCE_MAX,
              pointer: POINTER,
            }
      }
      destructive={suspend}
      confirmLabel={t(`change.${change}.confirm`)}
      run={run}
      onDone={onDone}
      onClose={onClose}
    />
  );
}
