'use client';
import { useEffect, useState, useRef } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaffOptional } from '@/lib/staff/staff-context';
import { anomaliesMessages } from './messages';
import { useModalFocus } from '@/components/ui/use-modal-focus';

export const REASON_MAX = 500;

/**
 * Dialogue de classement. La clé d'idempotence est créée à l'ouverture (montage) et gardée pour tous les
 * essais du même dialogue : un nouvel essai après échec réseau ne peut pas classer deux fois.
 */
export function ClassifyDialog({
  anomalyId,
  onClose,
  onDone,
  onConflict,
  onPending,
}: {
  anomalyId: string;
  onClose: () => void;
  onDone: () => void;
  onConflict: () => void;
  /** `202` : une demande d'approbation est créée, l'anomalie n'est pas encore classée. */
  onPending?: (approvalRequestId: string) => void;
}) {
  const t = useT(anomaliesMessages);
  const tc = useCommonT();
  const staff = useStaffOptional();
  const [reason, setReason] = useState('');
  const trimmed = reason.trim();
  const valid = trimmed.length >= 1 && reason.length <= REASON_MAX;
  // Clé créée au montage par `useWrite` et gardée pour tous les essais, y compris après réauthentification.
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) =>
      bffPost<unknown>(
        'classifyAnomaly',
        { anomaly_id: anomalyId },
        { reason: trimmed },
        { idempotencyKey },
      ),
    {
      // aussi après une reprise suite à la réauthentification
      onSuccess: (r) => {
        if (r && typeof r === 'object' && 'approval_request_id' in r)
          (onPending ?? onDone)(
            String((r as { approval_request_id: unknown }).approval_request_id),
          );
        else onDone();
      },
    },
  );
  const { pending, failure, needsReauth } = state;
  const root = useRef<HTMLDivElement>(null);
  useModalFocus(root, onClose, !pending);
  const fieldError = failure?.fieldErrors.find((e) => e.pointer === '/reason');
  const conflict = failure?.status === 409 && failure.code === 'CONFLICT_STATE';

  useEffect(() => {
    if (!failure) return;
    if (conflict) onConflict();
    // Droits retirés en cours de session (C2) : relire le profil, comme ErrorBanner.
    else if (failure.status === 403) staff?.onForbidden();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une fois par échec
  }, [failure]);

  async function send() {
    if (pending || !valid) return;
    await submit();
  }

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby="classify-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        className="w-full max-w-md rounded-r2 bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <h2 id="classify-title" className="mb-4 text-[17px] font-semibold text-ink">
          {t('classify.title')}
        </h2>
        <Label htmlFor="classify-reason">{t('classify.reason')}</Label>
        <Textarea
          id="classify-reason"
          value={reason}
          maxLength={REASON_MAX}
          disabled={pending}
          aria-invalid={Boolean(fieldError)}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="mt-1 flex justify-between text-xs text-ink3">
          <span role={fieldError ? 'alert' : undefined} className="text-red">
            {fieldError ? fieldError.message : ''}
          </span>
          <span>{t('classify.counter', { n: reason.length })}</span>
        </div>
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {failure && !fieldError && !needsReauth && !conflict ? (
          <Banner tone="danger" className="mt-3">
            {messageForFailure(failure, tc)}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('classify.cancel')}
          </Button>
          <Button type="submit" disabled={pending || !valid}>
            {pending ? t('classify.sending') : t('classify.confirm')}
          </Button>
        </div>
      </form>
    </div>
  );
}
