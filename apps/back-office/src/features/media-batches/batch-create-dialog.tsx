'use client';
// Création d'un lot (`createMediaBatch`) : champs du contrat, `422` sous le champ. Une caution a toujours un mode
// et inversement : le mode n'est choisi (et envoyé) que si la caution est positive. Ne dépend que de `useWrite`.
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { BATCH_MESSAGES, enumLabel } from './messages';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCAL = 'LOCAL';
const KINDS = ['PUBLIC', 'STAFF', 'VIP'] as const;
const KEY_MODES = ['SHARED', 'DEDICATED'] as const;
const REUSE = ['SINGLE_USE', 'PERSONAL', 'POOL'] as const;
const DEPOSIT_MODES = ['FROM_BALANCE', 'SEPARATE'] as const;
const FIELDS = [
  '/organizer_id',
  '/kind',
  '/quantity',
  '/key_index',
  '/key_mode',
  '/reuse_policy',
  '/event_id',
  '/print_order_ref',
  '/preload_promo_amount',
  '/deposit_amount',
  '/deposit_mode',
];
const SELECT =
  'h-9 w-full rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2';

function fieldFailure(pointer: string, message: string): ApiFailure {
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

/** Entier décimal strict (pas de signe, d'exposant ni de décimale) dans l'intervalle donné. */
function intIn(text: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}

export function BatchCreateDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const t = useT(BATCH_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const { operatorId, profile } = useStaff();
  // Organisateurs de la personne ; à défaut, identifiant saisi (le contrat l'exige).
  const organizers = [
    ...new Set(
      profile.assignments
        .filter((a) => a.scope_type === 'ORGANIZER' && a.scope_id)
        .map((a) => a.scope_id as string),
    ),
  ];
  const [form, setForm] = useState({
    organizerId: organizers[0] ?? '',
    kind: 'PUBLIC' as string,
    quantity: '',
    keyIndex: '0',
    keyMode: 'SHARED' as string,
    reuse: 'SINGLE_USE' as string,
    eventId: '',
    printRef: '',
    preload: '0',
    deposit: '0',
    depositMode: '',
  });
  const formRef = useRef(form);
  formRef.current = form;
  const msgRef = useRef<Record<string, string>>({});
  msgRef.current = {
    organizer: t('create.organizer.invalid'),
    quantity: t('create.quantity.invalid'),
    keyIndex: t('create.keyIndex.invalid'),
    event: t('create.event.invalid'),
    preload: t('create.preload.invalid'),
    deposit: t('create.deposit.invalid'),
    depositMode: t('create.depositMode.required'),
  };
  const onCreatedRef = useRef(onCreated);
  onCreatedRef.current = onCreated;

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<Ok<'createMediaBatch'>> => {
      const f = formRef.current;
      const m = msgRef.current;
      if (!UUID.test(f.organizerId.trim())) throw fieldFailure('/organizer_id', m.organizer!);
      const quantity = intIn(f.quantity, 1, 1_000_000);
      if (quantity === null) throw fieldFailure('/quantity', m.quantity!);
      const keyIndex = intIn(f.keyIndex, 0, 65535);
      if (keyIndex === null) throw fieldFailure('/key_index', m.keyIndex!);
      const eventId = f.eventId.trim();
      if (eventId && !UUID.test(eventId)) throw fieldFailure('/event_id', m.event!);
      const preload = intIn(f.preload, 0, Number.MAX_SAFE_INTEGER);
      if (preload === null) throw fieldFailure('/preload_promo_amount', m.preload!);
      const deposit = intIn(f.deposit, 0, Number.MAX_SAFE_INTEGER);
      if (deposit === null) throw fieldFailure('/deposit_amount', m.deposit!);
      if (deposit > 0 && !f.depositMode) throw fieldFailure('/deposit_mode', m.depositMode!);
      const body: Record<string, unknown> = {
        organizer_id: f.organizerId.trim(),
        kind: f.kind,
        quantity,
        key_index: keyIndex,
        key_mode: f.keyMode,
        reuse_policy: f.reuse,
      };
      if (eventId) body.event_id = eventId;
      if (f.printRef.trim()) body.print_order_ref = f.printRef.trim();
      if (preload > 0) body.preload_promo_amount = preload;
      if (deposit > 0) {
        body.deposit_amount = deposit;
        body.deposit_mode = f.depositMode;
      }
      return bffPost<Ok<'createMediaBatch'>>(
        'createMediaBatch',
        { operator_id: operatorId },
        body,
        { idempotencyKey },
      );
    },
    {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: ['listMediaBatches'] });
        onCreatedRef.current();
      },
    },
  );
  const { pending, failure, needsReauth } = state;

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);

  const fe = (pointer: string): string | undefined =>
    failure?.fieldErrors.find((x) => x.pointer === pointer)?.message;
  const err = (pointer: string) => {
    const text = fe(pointer);
    return (
      <div role={text ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
        {text ?? ''}
      </div>
    );
  };
  const showBanner =
    failure !== null &&
    !needsReauth &&
    !failure.fieldErrors.some((e) => FIELDS.includes(e.pointer));
  const set = (patch: Partial<typeof form>): void => setForm((f) => ({ ...f, ...patch }));
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending) void submit();
  };
  const hasDeposit = Number(form.deposit) > 0;
  const select = (
    key: 'kind' | 'keyMode' | 'reuse',
    label: string,
    values: readonly string[],
    prefix: string,
    pointer: string,
  ) => (
    <div className="mt-3">
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <select
        id={`${id}-${key}`}
        className={SELECT}
        value={form[key]}
        disabled={pending}
        onChange={(e) => set({ [key]: e.target.value })}
      >
        {values.map((v) => (
          <option key={v} value={v}>
            {enumLabel(t, prefix, v)}
          </option>
        ))}
      </select>
      {err(pointer)}
    </div>
  );
  const input = (
    key: 'quantity' | 'keyIndex' | 'eventId' | 'printRef' | 'preload' | 'deposit',
    label: string,
    pointer: string,
    extra?: { numeric?: boolean; maxLength?: number },
  ) => (
    <div className="mt-3">
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <Input
        id={`${id}-${key}`}
        value={form[key]}
        inputMode={extra?.numeric ? 'numeric' : undefined}
        maxLength={extra?.maxLength}
        disabled={pending}
        aria-invalid={Boolean(fe(pointer))}
        onChange={(e) => set({ [key]: e.target.value })}
      />
      {err(pointer)}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
    >
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6">
        <form onSubmit={onSubmit} autoComplete="off">
          <h2 id={`${id}-title`} className="mb-3 text-lg font-semibold">
            {t('create.title')}
          </h2>
          <Label htmlFor={`${id}-organizer`}>{t('create.organizer')}</Label>
          {organizers.length > 1 ? (
            <select
              id={`${id}-organizer`}
              className={SELECT}
              value={form.organizerId}
              disabled={pending}
              onChange={(e) => set({ organizerId: e.target.value })}
            >
              {organizers.map((o) => (
                <option key={o} value={o}>
                  {o.slice(0, 8)}
                </option>
              ))}
            </select>
          ) : (
            <Input
              id={`${id}-organizer`}
              value={form.organizerId}
              readOnly={organizers.length === 1}
              disabled={pending}
              aria-invalid={Boolean(fe('/organizer_id'))}
              onChange={(e) => set({ organizerId: e.target.value })}
            />
          )}
          {err('/organizer_id')}
          {select('kind', t('create.kind'), KINDS, 'kind', '/kind')}
          {input('quantity', t('create.quantity'), '/quantity', { numeric: true })}
          {input('keyIndex', t('create.keyIndex'), '/key_index', { numeric: true })}
          {select('keyMode', t('create.keyMode'), KEY_MODES, 'keyMode', '/key_mode')}
          {select('reuse', t('create.reuse'), REUSE, 'reuse', '/reuse_policy')}
          {input('eventId', t('create.event'), '/event_id')}
          {input('printRef', t('create.printRef'), '/print_order_ref', { maxLength: 200 })}
          {input('preload', t('create.preload'), '/preload_promo_amount', { numeric: true })}
          {input('deposit', t('create.deposit'), '/deposit_amount', { numeric: true })}
          <div className="mt-3">
            <Label htmlFor={`${id}-depositMode`}>{t('create.depositMode')}</Label>
            <select
              id={`${id}-depositMode`}
              className={SELECT}
              value={hasDeposit ? form.depositMode : ''}
              disabled={pending || !hasDeposit}
              onChange={(e) => set({ depositMode: e.target.value })}
            >
              <option value="">{t('create.depositMode.choose')}</option>
              {DEPOSIT_MODES.map((v) => (
                <option key={v} value={v}>
                  {enumLabel(t, 'depositMode', v)}
                </option>
              ))}
            </select>
            {err('/deposit_mode')}
          </div>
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
              {t('create.cancel')}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? tc('write.sending') : t('create.confirm')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
