'use client';
// Demandes à deux personnes sur les clés des bracelets : nouvelle clé, rotation, retrait (ADR-74). L'écran ne
// change jamais l'objet lui-même : la réponse 202 renvoie vers la demande, rien n'est mis à jour en local. Aucune
// valeur de clé n'est saisie ni affichée ; rien n'est journalisé. À faire relire par une personne.
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import type { Ok } from '@/lib/api/types';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { TAG_KEYS_MESSAGES, enumLabel } from './messages';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EVENT_POINTER = '/dedicated_event_id';

export type RequestResult = { kind: 'created'; approvalRequestId: string } | { kind: 'conflict' };

/** Bandeau or de la réponse 202 (ou avis de conflit), avec le lien vers la demande. */
export function RequestOutcome({ outcome }: { outcome: RequestResult | null }) {
  const t = useT(TAG_KEYS_MESSAGES);
  const locale = useLocale();
  if (!outcome) return null;
  if (outcome.kind === 'conflict') {
    return (
      <Banner tone="warn" className="mb-4">
        {t('conflict')}
      </Banner>
    );
  }
  return (
    <Banner tone="gold" className="mb-4">
      {t('created')}{' '}
      <Link className="underline" href={`/${locale}/approvals/${outcome.approvalRequestId}`}>
        {t('created.link')}
      </Link>
    </Banner>
  );
}

function invalidate(qc: ReturnType<typeof useQueryClient>, keyIndex?: string): void {
  void qc.invalidateQueries({ queryKey: ['listApprovalRequests'] });
  void qc.invalidateQueries({ queryKey: ['listTagKeys'] });
  void qc.invalidateQueries({ queryKey: ['listTagKeyJobs'] });
  if (keyIndex !== undefined) void qc.invalidateQueries({ queryKey: ['getTagKey'] });
}

/** Rotation ou retrait : aucun corps. Le retrait est destructeur, avertissement avant la confirmation. */
export function KeyActionDialog({
  operatorId,
  keyIndex,
  action,
  onDone,
  onClose,
}: {
  operatorId: string;
  keyIndex: number;
  action: 'rotate' | 'retire';
  onDone: (r: RequestResult) => void;
  onClose: () => void;
}) {
  const t = useT(TAG_KEYS_MESSAGES);
  const qc = useQueryClient();
  const retire = action === 'retire';
  const run = async (idempotencyKey: string): Promise<RequestResult> => {
    const params = { operator_id: operatorId, key_index: String(keyIndex) };
    try {
      const r = retire
        ? await bffPost<Ok<'requestTagKeyRetirement'>>(
            'requestTagKeyRetirement',
            params,
            undefined,
            {
              idempotencyKey,
            },
          )
        : await bffPost<Ok<'requestDekRotation'>>('requestDekRotation', params, undefined, {
            idempotencyKey,
          });
      invalidate(qc);
      return { kind: 'created', approvalRequestId: r.approval_request_id };
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409) {
        invalidate(qc, String(keyIndex));
        return { kind: 'conflict' };
      }
      throw err;
    }
  };
  return (
    <WriteDialog
      title={t(`${action}.title`)}
      summary={
        <>
          {retire ? (
            <Banner tone="danger" className="mb-2">
              {t('retire.warning')}
            </Banner>
          ) : null}
          <p>{t(`${action}.summary`, { index: keyIndex })}</p>
        </>
      }
      destructive={retire}
      confirmLabel={t(`${action}.confirm`)}
      run={run}
      onDone={onDone}
      onClose={onClose}
    />
  );
}

/** Nouvelle clé : portée et, si dédiée, événement (identifiant). Aucune valeur de clé. */
export function CreateKeyDialog({
  operatorId,
  onDone,
  onClose,
}: {
  operatorId: string;
  onDone: (r: RequestResult) => void;
  onClose: () => void;
}) {
  const t = useT(TAG_KEYS_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const [scope, setScope] = useState<'SHARED' | 'DEDICATED'>('SHARED');
  const [eventId, setEventId] = useState('');
  const formRef = useRef({ scope, eventId });
  formRef.current = { scope, eventId };
  const invalidMsg = t('create.event.invalid');
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const root = useRef<HTMLDivElement>(null);

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<RequestResult> => {
      const f = formRef.current;
      const body: Record<string, string> = { scope: f.scope };
      if (f.scope === 'DEDICATED') {
        if (!UUID.test(f.eventId.trim())) {
          throw new ApiFailure({
            status: 400,
            code: 'VALIDATION_FAILED',
            fieldErrors: [{ pointer: EVENT_POINTER, message: invalidMsg }],
          });
        }
        body.dedicated_event_id = f.eventId.trim();
      }
      try {
        const r = await bffPost<Ok<'requestTagKey'>>(
          'requestTagKey',
          { operator_id: operatorId },
          body,
          { idempotencyKey },
        );
        invalidate(qc);
        return { kind: 'created', approvalRequestId: r.approval_request_id };
      } catch (err) {
        if (err instanceof ApiFailure && err.status === 409) {
          invalidate(qc);
          return { kind: 'conflict' };
        }
        throw err;
      }
    },
    { onSuccess: (r) => onDoneRef.current(r) },
  );
  const { pending, failure, needsReauth } = state;

  useEffect(() => {
    root.current?.querySelector<HTMLElement>('select')?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);

  const eventError = failure?.fieldErrors.find((e) => e.pointer === EVENT_POINTER)?.message;
  const showBanner = failure !== null && !needsReauth && !eventError;
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending) void submit();
  };

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
    >
      <form
        className="w-full max-w-[520px] rounded-r2 bg-surface p-6"
        onSubmit={onSubmit}
        autoComplete="off"
      >
        <h2 id={`${id}-title`} className="mb-2 text-[17px] font-semibold">
          {t('create.title')}
        </h2>
        <p className="mb-4 text-sm text-ink2">{t('create.summary')}</p>
        <Label htmlFor={`${id}-scope`}>{t('create.scope')}</Label>
        <select
          id={`${id}-scope`}
          className="h-9 w-full rounded-r border border-line2 bg-surface px-2 text-sm"
          value={scope}
          disabled={pending}
          onChange={(e) => setScope(e.target.value === 'DEDICATED' ? 'DEDICATED' : 'SHARED')}
        >
          {(['SHARED', 'DEDICATED'] as const).map((s) => (
            <option key={s} value={s}>
              {enumLabel(t, 'scope', s)}
            </option>
          ))}
        </select>
        {scope === 'DEDICATED' ? (
          <>
            <Label htmlFor={`${id}-event`}>{t('create.event')}</Label>
            <Input
              id={`${id}-event`}
              value={eventId}
              disabled={pending}
              spellCheck={false}
              aria-invalid={Boolean(eventError)}
              onChange={(e) => setEventId(e.target.value)}
            />
            <div role={eventError ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
              {eventError ?? ''}
            </div>
          </>
        ) : null}
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {showBanner ? (
          <Banner tone="danger" className="mt-3">
            {messageForFailure(failure, tc)}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {tc('write.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tc('write.sending') : t('create.confirm')}
          </Button>
        </div>
      </form>
    </div>
  );
}
