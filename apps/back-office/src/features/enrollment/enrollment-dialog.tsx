'use client';
// Code d'enrôlement (ORG-10). Le code n'est rendu qu'une fois par l'API : il vit dans l'état du composant seulement
// (jamais dans l'adresse, le stockage, la console ni le cache de requêtes) et s'efface à la fermeture. Après une
// erreur qui n'est pas un refus définitif (réseau, 5xx, délai), la demande a peut-être abouti : l'API refuse le rejeu
// de la même clé, donc aucun nouvel envoi n'est offert ; la personne repart d'un formulaire neuf (nouvelle clé).
import { useObjectNames } from '@/lib/names/use-object-name';
import { useSaleFilterData } from '@/features/sales/use-sale-filters';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { isDefinitiveRefusal } from '@/lib/api/refusal';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ENROLLMENT_MESSAGES } from './messages';
import { useModalFocus } from '@/components/ui/use-modal-focus';

type Created = Ok<'createDeviceEnrollmentCode'>;
type EventRow = { event_id: string; name: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCAL = 'LOCAL';
const MODES = ['CATALOG_POS', 'KEYPAD_TPE', 'TOPUP_DESK'] as const;
const KINDS = ['POS', 'TOPUP'] as const;
const FIELDS = ['/event_id', '/pos_id', '/personal_phone', '/expires_in_seconds'];

function fieldFailure(pointer: string, message: string): ApiFailure {
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

/** Réponse `202` éventuelle : une demande d'approbation à la place du code. */
function approvalIdOf(result: unknown): string | null {
  const id = (result as { approval_request_id?: unknown } | null)?.approval_request_id;
  return typeof id === 'string' ? id : null;
}

const SELECT =
  'h-9 w-full rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2';

export function EnrollmentDialog({
  initialEventId,
  onClose,
}: {
  initialEventId?: string;
  onClose: () => void;
}) {
  const t = useT(ENROLLMENT_MESSAGES);
  const locale = useLocale();
  const qc = useQueryClient();
  const id = useId();
  // Le code reste ici, dans l'état local, et nulle part ailleurs.
  const [created, setCreated] = useState<{ code: string; expiresAt: string } | null>(null);
  const [approvalId, setApprovalId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  // Échap ferme, sauf pendant l'envoi (`busy`) et sur l'écran du code : le code n'est rendu qu'une fois, on ne le
  // quitte que par l'accusé (`acknowledge`). Ce blocage est posé ici, il ne dépend pas de l'état du formulaire.
  const codeShown = created !== null;
  useModalFocus(root, onClose, !busy && !codeShown);

  const acknowledge = (): void => {
    setCreated(null);
    onClose();
  };
  const onCreated = (result: Created): void => {
    void qc.invalidateQueries({ queryKey: ['listDeviceEnrollmentCodes'] });
    const pendingId = approvalIdOf(result);
    if (pendingId && !result.code) {
      setApprovalId(pendingId);
      return;
    }
    setCreated({ code: result.code, expiresAt: result.expires_at });
  };

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6">
        {created ? (
          <>
            <h2 id={`${id}-title`} className="mb-3 text-lg font-semibold">
              {t('code.title')}
            </h2>
            <Banner tone="warn" className="mb-4">
              {t('code.warning')}
            </Banner>
            <p
              data-testid="enrollment-code"
              className="mb-2 select-all text-center font-mono text-2xl font-semibold tracking-wider text-ink"
            >
              {created.code}
            </p>
            <p className="mb-5 text-center text-sm text-ink2">
              {t('code.expires')} <DateTime iso={created.expiresAt} />
            </p>
            <div className="flex justify-end">
              <Button type="button" onClick={acknowledge}>
                {t('code.ack')}
              </Button>
            </div>
          </>
        ) : approvalId ? (
          <>
            <h2 id={`${id}-title`} className="mb-3 text-lg font-semibold">
              {t('dialog.title')}
            </h2>
            <Banner tone="gold">
              {t('pending.text')}{' '}
              <Link className="underline" href={`/${locale}/approvals/${approvalId}`}>
                {t('pending.link')}
              </Link>
            </Banner>
            <div className="mt-5 flex justify-end">
              <Button type="button" variant="ghost" onClick={onClose}>
                {t('dialog.cancel')}
              </Button>
            </div>
          </>
        ) : (
          <EnrollmentForm
            key={attempt}
            titleId={`${id}-title`}
            initialEventId={initialEventId}
            onCreated={onCreated}
            onRestart={() => setAttempt((n) => n + 1)}
            onClose={onClose}
            onBusy={setBusy}
          />
        )}
      </div>
    </div>
  );
}

function EnrollmentForm({
  titleId,
  initialEventId,
  onCreated,
  onRestart,
  onClose,
  onBusy,
}: {
  titleId: string;
  initialEventId?: string;
  onCreated: (created: Created) => void;
  onRestart: () => void;
  onClose: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useT(ENROLLMENT_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const { operatorId } = useStaff();
  const events = useCursorList<EventRow>('listEvents', { operator_id: operatorId }, { limit: 100 });
  const [form, setForm] = useState({
    eventId: initialEventId ?? '',
    posId: '',
    station: '',
    mode: 'CATALOG_POS' as string,
    kind: 'POS' as string,
    // Sans défaut : choix explicite (`null` tant que la personne n'a pas répondu).
    personalPhone: null as boolean | null,
    hours: '24',
  });
  const formRef = useRef(form);
  formRef.current = form;
  const msgRef = useRef({ event: '', pos: '', phone: '', hours: '' });
  msgRef.current = {
    event: t('dialog.event.required'),
    pos: t('dialog.pos.invalid'),
    phone: t('dialog.phone.required'),
    hours: t('dialog.hours.invalid'),
  };
  const onCreatedRef = useRef(onCreated);
  onCreatedRef.current = onCreated;

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<Created> => {
      const f = formRef.current;
      const m = msgRef.current;
      if (!UUID.test(f.eventId)) throw fieldFailure('/event_id', m.event);
      const posId = f.posId.trim();
      if (posId && !UUID.test(posId)) throw fieldFailure('/pos_id', m.pos);
      if (f.personalPhone === null) throw fieldFailure('/personal_phone', m.phone);
      const hours = Number(f.hours);
      if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
        throw fieldFailure('/expires_in_seconds', m.hours);
      }
      const body: Record<string, unknown> = {
        event_id: f.eventId,
        app_mode: f.personalPhone ? 'KEYPAD_TPE' : f.mode,
        kind: f.kind,
        personal_phone: f.personalPhone,
        expires_in_seconds: hours * 3600,
      };
      if (posId) body.pos_id = posId;
      if (f.station.trim()) body.station_name = f.station.trim();
      return bffPost<Created>('createDeviceEnrollmentCode', {}, body, { idempotencyKey });
    },
    { onSuccess: (result) => onCreatedRef.current(result) },
  );
  const { pending, failure, needsReauth } = state;
  // Ni refus définitif ni réauthentification : la demande a pu aboutir sans que le code nous revienne.
  const lost = failure !== null && !needsReauth && !isDefinitiveRefusal(failure);

  useEffect(() => onBusy(pending), [onBusy, pending]);
  // Le formulaire démonté (code ou demande affichés) ne laisse jamais `busy` à vrai derrière lui.
  useEffect(() => () => onBusy(false), [onBusy]);

  const fe = (pointer: string): string | undefined => {
    const e = failure?.fieldErrors.find((x) => x.pointer === pointer);
    if (!e) return undefined;
    return failure?.reason === LOCAL ? e.message : tc('errors.VALIDATION_FAILED');
  };
  const err = (text: string | undefined) => (
    <div role={text ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
      {text ?? ''}
    </div>
  );
  const showBanner =
    failure !== null &&
    !lost &&
    !needsReauth &&
    !failure.fieldErrors.some((e) => FIELDS.includes(e.pointer));
  const locked = form.personalPhone === true;
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending && !lost) void submit();
  };
  const [chosenName] = useObjectNames(
    form.eventId ? [{ type: 'event' as const, id: form.eventId }] : [],
  );
  const eventOptions = [
    ...(form.eventId && !events.items.some((ev) => ev.event_id === form.eventId)
      ? [{ value: form.eventId, label: chosenName ?? form.eventId.slice(0, 8) }]
      : []),
    ...events.items.map((ev) => ({
      value: ev.event_id,
      label: ev.name,
      hint: ev.event_id.slice(0, 8),
    })),
  ];
  const pos = useSaleFilterData(form.eventId);
  const posOptions = pos.posOptions.map((o) => ({ value: o.id, label: o.name }));
  const set = (patch: Partial<typeof form>): void => setForm((f) => ({ ...f, ...patch }));

  return (
    <form onSubmit={onSubmit} autoComplete="off">
      <h2 id={titleId} className="mb-1 text-lg font-semibold">
        {t('dialog.title')}
      </h2>
      <p className="mb-4 text-sm text-ink2">{t('dialog.help')}</p>
      <Combobox
        id={`${id}-event`}
        label={t('dialog.event')}
        options={eventOptions}
        value={form.eventId || null}
        onChange={(v) => set({ eventId: v ?? '', posId: '' })}
        placeholder={t('dialog.event.choose')}
        emptyText={t('combo.empty')}
        loading={events.loading && events.items.length === 0}
        disabled={pending || lost}
      />
      {err(fe('/event_id'))}
      {/* Points de vente des commerçants de l'événement choisi (demande du porteur du 10/12/2026 : une liste,
          plus un identifiant à saisir). */}
      <Combobox
        id={`${id}-pos`}
        label={t('dialog.pos')}
        options={posOptions}
        value={form.posId || null}
        onChange={(v) => set({ posId: v ?? '' })}
        placeholder={t(form.eventId ? 'dialog.pos.choose' : 'dialog.pos.eventFirst')}
        emptyText={t('dialog.pos.none')}
        disabled={pending || lost || !form.eventId || !pos.posEnabled}
      />
      {err(fe('/pos_id'))}
      <Label htmlFor={`${id}-station`}>{t('dialog.station')}</Label>
      <Input
        id={`${id}-station`}
        value={form.station}
        maxLength={100}
        disabled={pending || lost}
        onChange={(e) => set({ station: e.target.value })}
      />
      <fieldset className="mt-4" disabled={pending || lost}>
        <legend className="text-[13px] font-medium text-ink2">{t('dialog.phone')}</legend>
        <p className="text-xs text-ink3">{t('dialog.phone.hint')}</p>
        <div className="mt-1 flex gap-4 text-sm">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name={`${id}-phone`}
              checked={form.personalPhone === true}
              onChange={() => set({ personalPhone: true, mode: 'KEYPAD_TPE' })}
            />
            {t('yes')}
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name={`${id}-phone`}
              checked={form.personalPhone === false}
              onChange={() => set({ personalPhone: false })}
            />
            {t('no')}
          </label>
        </div>
        {err(fe('/personal_phone'))}
      </fieldset>
      <Label htmlFor={`${id}-mode`}>{t('dialog.mode')}</Label>
      <select
        id={`${id}-mode`}
        className={SELECT}
        value={locked ? 'KEYPAD_TPE' : form.mode}
        disabled={pending || lost || locked}
        onChange={(e) => set({ mode: e.target.value })}
      >
        {MODES.map((m) => (
          <option key={m} value={m}>
            {t(`mode.${m}`)}
          </option>
        ))}
      </select>
      {locked ? <p className="mt-1 text-xs text-ink3">{t('dialog.mode.locked')}</p> : null}
      <div className="mt-4">
        <Label htmlFor={`${id}-kind`}>{t('dialog.kind')}</Label>
        <select
          id={`${id}-kind`}
          className={SELECT}
          value={form.kind}
          disabled={pending || lost}
          onChange={(e) => set({ kind: e.target.value })}
        >
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`kind.${k}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-4">
        <Label htmlFor={`${id}-hours`}>{t('dialog.hours')}</Label>
        <Input
          id={`${id}-hours`}
          type="number"
          min={1}
          max={168}
          value={form.hours}
          disabled={pending || lost}
          aria-invalid={Boolean(fe('/expires_in_seconds'))}
          onChange={(e) => set({ hours: e.target.value })}
        />
        {err(fe('/expires_in_seconds'))}
      </div>
      {needsReauth ? (
        <div className="mt-3">
          <ReauthPrompt onReauthenticate={reauthenticate} />
        </div>
      ) : null}
      {lost ? (
        <Banner tone="warn" className="mt-3">
          {t('lost.text')}
        </Banner>
      ) : null}
      {showBanner ? (
        <Banner tone="danger" className="mt-3">
          {messageForFailure(failure, tc)}
        </Banner>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
          {t('dialog.cancel')}
        </Button>
        {lost ? (
          <Button type="button" onClick={onRestart}>
            {t('lost.again')}
          </Button>
        ) : (
          <Button type="submit" disabled={pending}>
            {pending ? tc('write.sending') : t('dialog.confirm')}
          </Button>
        )}
      </div>
    </form>
  );
}
