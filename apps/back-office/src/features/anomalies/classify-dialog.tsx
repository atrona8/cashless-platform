'use client';
import { useRef, useState } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaffOptional } from '@/lib/staff/staff-context';
import { anomaliesMessages } from './messages';

export const REASON_MAX = 500;

function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Dialogue de classement. La clé d'idempotence est créée à l'ouverture (montage) et gardée pour tous les
 * essais du même dialogue : un nouvel essai après échec réseau ne peut pas classer deux fois.
 */
export function ClassifyDialog({
  anomalyId,
  onClose,
  onDone,
  onConflict,
}: {
  anomalyId: string;
  onClose: () => void;
  onDone: () => void;
  onConflict: () => void;
}) {
  const t = useT(anomaliesMessages);
  const tc = useCommonT();
  const staff = useStaffOptional();
  const [key] = useState(newIdempotencyKey);
  const sending = useRef(false);
  const [pending, setPending] = useState(false);
  const [reason, setReason] = useState('');
  const [failure, setFailure] = useState<ApiFailure | null>(null);

  const trimmed = reason.trim();
  const valid = trimmed.length >= 1 && reason.length <= REASON_MAX;
  const fieldError = failure?.fieldErrors.find((e) => e.pointer === '/reason');

  async function submit() {
    if (sending.current || !valid) return;
    sending.current = true;
    setPending(true);
    setFailure(null);
    try {
      await bffPost(
        'classifyAnomaly',
        { anomaly_id: anomalyId },
        { reason: trimmed },
        {
          idempotencyKey: key,
        },
      );
      onDone();
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409 && err.code === 'CONFLICT_STATE') {
        onConflict();
        return;
      }
      // Droits retirés en cours de session (C2) : relire le profil, comme ErrorBanner.
      if (err instanceof ApiFailure && err.status === 403) staff?.onForbidden();
      setFailure(err instanceof ApiFailure ? err : new ApiFailure({ status: 0, code: 'UNKNOWN' }));
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="classify-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <form
        className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <h2 id="classify-title" className="mb-4 text-lg font-semibold">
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
        <div className="mt-1 flex justify-between text-xs text-slate-500">
          <span role={fieldError ? 'alert' : undefined} className="text-red-700">
            {fieldError ? fieldError.message : ''}
          </span>
          <span>{t('classify.counter', { n: reason.length })}</span>
        </div>
        {failure && !fieldError ? (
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
