'use client';
// Retrait d'un administrateur (`revokePlatformAdmin`) : réauthentification récente et clé d'idempotence exigées ;
// refus de l'API (soi-même ou dernier administrateur `403`, déjà retiré `409`, inconnu `404`) affichés clairement.
import { useEffect, useRef } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT, type TFunction } from '@/lib/i18n';
import { SUPERADMINS_MESSAGES } from './messages';

type Revoked = Ok<'revokePlatformAdmin'>;

export function revokeRefusal(f: ApiFailure, t: TFunction, tc: TFunction): string {
  if (f.status === 403) return t('revoke.forbidden');
  if (f.status === 409) return t('revoke.already');
  if (f.status === 404) return t('revoke.unknown');
  return messageForFailure(f, tc);
}

export function RevokeAdminDialog({
  assignmentId,
  name,
  onClose,
  onDone,
}: {
  assignmentId: string;
  name: string;
  onClose: () => void;
  onDone: (r: Revoked) => void;
}) {
  const t = useT(SUPERADMINS_MESSAGES);
  const tc = useCommonT();
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) =>
      bffPost<Revoked>('revokePlatformAdmin', { assignment_id: assignmentId }, undefined, {
        idempotencyKey,
      }),
    { onSuccess: (r) => onDoneRef.current(r) },
  );
  const { pending, failure, needsReauth } = state;
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('revoke.title')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        className="w-full max-w-[520px] rounded-r2 bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending) void submit();
        }}
      >
        <h2 className="mb-2 text-[17px] font-semibold">{t('revoke.title')}</h2>
        <p className="mb-4 text-sm text-ink2">{t('revoke.summary', { name })}</p>
        <Banner tone="warn" className="mb-4">
          {tc('write.destructiveWarning')}
        </Banner>
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {failure && !needsReauth ? (
          <Banner tone="danger" className="mt-3">
            {revokeRefusal(failure, t, tc)}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('cancel')}
          </Button>
          <Button type="submit" variant="destructive" disabled={pending}>
            {pending ? tc('write.sending') : t('revoke.confirm')}
          </Button>
        </div>
      </form>
    </div>
  );
}
