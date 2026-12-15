'use client';
// Création d'un lot (`createMediaBatch`) : champs du contrat, `422` sous le champ. Une caution a toujours un mode
// et inversement : le mode n'est choisi (et envoyé) que si la caution est positive. Ne dépend que de `useWrite`.
import { useQueryClient } from '@tanstack/react-query';
import { useId, useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useOptionsFrom } from '@/components/ui/use-options';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { BATCH_MESSAGES, enumLabel } from './messages';
import { useModalFocus } from '@/components/ui/use-modal-focus';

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

interface OrganizerRow {
  organizer_id: string;
  legal_name: string;
}
interface EventRow {
  event_id: string;
  name: string;
}
const organizerOption = (o: OrganizerRow) => ({
  value: o.organizer_id,
  label: `${o.legal_name} · ${o.organizer_id.slice(0, 8)}`,
});
const eventOption = (e: EventRow) => ({
  value: e.event_id,
  label: `${e.name} · ${e.event_id.slice(0, 8)}`,
});

function fieldFailure(pointer: string, message: string): ApiFailure {
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

/** Erreur de champ tirée du détail d'un `422` de règle des lots ; `null` si le détail ne nomme aucun champ. */
function fromDetail(failure: ApiFailure | null): { pointer: string; message: string } | null {
  if (failure?.status !== 422 || failure.fieldErrors.length > 0) return null;
  const match = /^([a-z_]+) ?: (.+)$/s.exec(failure.detail ?? '');
  if (!match || !FIELDS.includes(`/${match[1]}`)) return null;
  const text = match[2]!;
  return { pointer: `/${match[1]}`, message: text.charAt(0).toUpperCase() + text.slice(1) };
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
    keyIndex: '',
    keyMode: 'SHARED' as string,
    reuse: 'SINGLE_USE' as string,
    eventId: '',
    printRef: '',
    preload: '0',
    deposit: '0',
    depositMode: '',
  });
  // Choix lus : organisateurs du prestataire (si la personne n'en a pas un seul) et événements de l'organisateur.
  const organizerList = useCursorList<OrganizerRow>(
    'listOrganizers',
    { operator_id: operatorId },
    { limit: 100 },
  );
  const eventList = useCursorList<EventRow>(
    'listEvents',
    { operator_id: operatorId, organizer_id: form.organizerId || undefined },
    { limit: 100 },
  );
  const organizerOptions = useOptionsFrom(
    organizers.length > 1
      ? organizerList.items.filter((o) => organizers.includes(o.organizer_id))
      : organizerList.items,
    organizerOption,
  );
  const eventOptions = useOptionsFrom(eventList.items, eventOption);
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

  const root = useRef<HTMLDivElement>(null);
  useModalFocus(root, onClose, !pending);

  // UX-060 : un refus de règle des lots commence par le nom du champ (« key_index : … »), sans `errors[]`.
  const ruled = fromDetail(failure);
  const errors = ruled ? [ruled] : (failure?.fieldErrors ?? []);
  const fe = (pointer: string): string | undefined =>
    errors.find((x) => x.pointer === pointer)?.message;
  const err = (pointer: string) => {
    const text = fe(pointer);
    return (
      <div role={text ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
        {text ?? ''}
      </div>
    );
  };
  const showBanner =
    failure !== null && !needsReauth && !errors.some((e) => FIELDS.includes(e.pointer));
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
      <Combobox
        id={`${id}-${key}`}
        label={label}
        options={values.map((v) => ({ value: v, label: enumLabel(t, prefix, v) }))}
        value={form[key]}
        onChange={(v) => set({ [key]: v ?? '' })}
        disabled={pending}
        emptyText={t('combo.empty')}
      />
      {err(pointer)}
    </div>
  );
  const input = (
    key: 'quantity' | 'keyIndex' | 'printRef' | 'preload' | 'deposit',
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
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6">
        <form onSubmit={onSubmit} autoComplete="off">
          <h2 id={`${id}-title`} className="mb-3 text-lg font-semibold">
            {t('create.title')}
          </h2>
          {organizers.length === 1 ? (
            <>
              <Label htmlFor={`${id}-organizer`}>{t('create.organizer')}</Label>
              <Input
                id={`${id}-organizer`}
                value={form.organizerId}
                readOnly
                disabled={pending}
                aria-invalid={Boolean(fe('/organizer_id'))}
              />
            </>
          ) : (
            <Combobox
              id={`${id}-organizer`}
              label={t('create.organizer')}
              options={organizerOptions}
              value={form.organizerId || null}
              onChange={(v) => set({ organizerId: v ?? '', eventId: '' })}
              loading={organizerList.loading}
              error={organizerList.error ? t('combo.error') : null}
              disabled={pending}
              emptyText={t('combo.empty')}
            />
          )}
          {err('/organizer_id')}
          {select('kind', t('create.kind'), KINDS, 'kind', '/kind')}
          {input('quantity', t('create.quantity'), '/quantity', { numeric: true })}
          {input('keyIndex', t('create.keyIndex'), '/key_index', { numeric: true })}
          <p className="text-xs text-ink2">{t('create.keyIndex.hint')}</p>
          {select('keyMode', t('create.keyMode'), KEY_MODES, 'keyMode', '/key_mode')}
          {select('reuse', t('create.reuse'), REUSE, 'reuse', '/reuse_policy')}
          <div className="mt-3">
            <Combobox
              id={`${id}-eventId`}
              label={t('create.event')}
              options={[{ value: '', label: t('create.event.none') }, ...eventOptions]}
              value={form.eventId}
              onChange={(v) => set({ eventId: v ?? '' })}
              loading={eventList.loading}
              error={eventList.error ? t('combo.error') : null}
              disabled={pending}
              emptyText={t('combo.empty')}
            />
            {err('/event_id')}
          </div>
          {input('printRef', t('create.printRef'), '/print_order_ref', { maxLength: 200 })}
          {input('preload', t('create.preload'), '/preload_promo_amount', { numeric: true })}
          {input('deposit', t('create.deposit'), '/deposit_amount', { numeric: true })}
          <div className="mt-3">
            <Combobox
              id={`${id}-depositMode`}
              label={t('create.depositMode')}
              options={DEPOSIT_MODES.map((v) => ({
                value: v,
                label: enumLabel(t, 'depositMode', v),
              }))}
              value={hasDeposit ? form.depositMode || null : null}
              onChange={(v) => set({ depositMode: v ?? '' })}
              placeholder={t('create.depositMode.choose')}
              disabled={pending || !hasDeposit}
              emptyText={t('combo.empty')}
            />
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
