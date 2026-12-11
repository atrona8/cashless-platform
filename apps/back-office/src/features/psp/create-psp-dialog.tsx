'use client';
// Création d'un brouillon de configuration PSP. Le champ `secret_ref` porte une RÉFÉRENCE du coffre, jamais un
// secret : motif contrôlé avant l'envoi, jamais journalisé, vidé après l'envoi. Les refus de l'API sur ce champ
// s'affichent par un texte fixe (la valeur saisie n'est jamais répétée). Écriture par `useWrite` (clé stable,
// réauthentification) : `WriteDialog` ne porte pas de champs de formulaire. À faire relire par une personne.
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import type { Ok } from '@/lib/api/types';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { PSP_MESSAGES, enumLabel } from './messages';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useObjectName } from '@/lib/names/use-object-name';
import { useStaff } from '@/lib/staff/staff-context';
import { useModalFocus } from '@/components/ui/use-modal-focus';

export const SECRET_REF_PATTERN = /^psp\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,100}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const METHODS = ['WAVE', 'ORANGE_MONEY', 'CARD'] as const;
type Method = (typeof METHODS)[number];
/** Fournisseurs compatibles avec chaque moyen (contrat : `PspProvider` et `PspConfigurationProvider`). */
const PROVIDERS: Record<Method, readonly string[]> = {
  WAVE: ['WAVE'],
  ORANGE_MONEY: ['ORANGE_MONEY'],
  CARD: ['PAYDUNYA', 'STRIPE'],
};

type Created = Ok<'createPspConfiguration'>;
export interface Form {
  method: Method;
  provider: string;
  holder: string;
  secretRef: string;
  isDefault: boolean;
  validFrom: string;
  validUntil: string;
}
const EMPTY: Form = {
  method: 'WAVE',
  provider: 'WAVE',
  holder: '',
  secretRef: '',
  isDefault: false,
  validFrom: '',
  validUntil: '',
};

const LOCAL = 'LOCAL';

/**
 * Pré-remplissage du remplacement (`?method=&provider=&holder=`) : méthode, fournisseur et titulaire seulement,
 * chacun contrôlé ; jamais la référence du secret. `null` si rien d'exploitable.
 */
export function parsePrefill(
  params: { get(name: string): string | null } | null,
): Partial<Form> | null {
  if (!params) return null;
  const method = params.get('method');
  if (!METHODS.includes(method as Method)) return null;
  const m = method as Method;
  const provider = params.get('provider');
  const holder = params.get('holder');
  return {
    method: m,
    provider: provider && PROVIDERS[m].includes(provider) ? provider : PROVIDERS[m][0]!,
    holder: holder && UUID.test(holder) ? holder : '',
  };
}

const toIso = (local: string): string | null => {
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

function fieldFailure(pointer: string, message: string): ApiFailure {
  // `reason: 'LOCAL'` : contrôle de l'écran (texte à nous) ; sinon refus de l'API (jamais son texte).
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

type EventRow = { funds_holder?: string; funds_holder_party_id?: string | null };

/**
 * Titulaires possibles des fonds (demande du porteur du 11/12/2026 : un choix, plus une saisie d'identifiant) :
 * l'organisateur, le prestataire, et les tiers détenteurs des fonds des événements de cet organisateur. Un titulaire
 * pré-rempli (remplacement) absent de la liste y est ajouté tel quel. L'API reste juge (`holder_party_id`).
 */
function useHolderOptions(organizerId: string, current: string) {
  const t = useT(PSP_MESSAGES);
  const { operatorId } = useStaff();
  const organizerName = useObjectName('organizer', organizerId);
  const operatorName = useObjectName('operator', operatorId);
  const events = useCursorList<EventRow>('listEvents', {
    operator_id: operatorId,
    organizer_id: organizerId,
  });
  const named = (role: string, name: string | undefined, partyId: string) =>
    `${t(`create.holder.${role}`)} — ${name ?? partyId.slice(0, 8)}`;
  const options: { value: string; label: string }[] = [
    { value: organizerId, label: named('organizer', organizerName, organizerId) },
  ];
  if (operatorId)
    options.push({ value: operatorId, label: named('operator', operatorName, operatorId) });
  for (const e of events.items) {
    const party = e.funds_holder === 'THIRD_PARTY' ? e.funds_holder_party_id : null;
    if (party && !options.some((o) => o.value === party))
      options.push({ value: party, label: named('thirdParty', undefined, party) });
  }
  if (current && !options.some((o) => o.value === current))
    options.push({ value: current, label: current });
  return options;
}

export function CreatePspDialog({
  organizerId,
  initial,
  onDone,
  onClose,
}: {
  organizerId: string;
  initial?: Partial<Form>;
  onDone: (created: Created) => void;
  onClose: () => void;
}) {
  const t = useT(PSP_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const [form, setForm] = useState<Form>({ ...EMPTY, ...initial });
  const formRef = useRef(form);
  formRef.current = form;
  const holderOptions = useHolderOptions(organizerId, form.holder);
  const msgRef = useRef({ holder: '', secret: '', dates: '' });
  msgRef.current = {
    holder: t('create.holder.invalid'),
    secret: t('create.secretRef.invalid'),
    dates: t('create.dates.invalid'),
  };
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const root = useRef<HTMLDivElement>(null);

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<Created> => {
      const f = formRef.current;
      const m = msgRef.current;
      // Contrôles avant l'envoi (aucun appel) ; l'API juge aussi.
      if (!UUID.test(f.holder.trim())) throw fieldFailure('/holder_party_id', m.holder);
      if (!SECRET_REF_PATTERN.test(f.secretRef.trim())) throw fieldFailure('/secret_ref', m.secret);
      const body: Record<string, unknown> = {
        method: f.method,
        provider: f.provider,
        holder_party_id: f.holder.trim(),
        secret_ref: f.secretRef.trim(),
        is_default: f.isDefault,
      };
      for (const [key, value] of [
        ['valid_from', f.validFrom],
        ['valid_until', f.validUntil],
      ] as const) {
        if (!value) continue;
        const iso = toIso(value);
        if (!iso) throw fieldFailure(`/${key}`, m.dates);
        body[key] = iso;
      }
      return bffPost<Created>('createPspConfiguration', { organizer_id: organizerId }, body, {
        idempotencyKey,
      });
    },
    {
      onSuccess: (created) => {
        setForm(EMPTY); // le champ de la référence est vidé après l'envoi
        void qc.invalidateQueries({ queryKey: ['listPspConfigurations'] });
        onDoneRef.current(created);
      },
    },
  );
  const { pending, failure, needsReauth } = state;

  // Un refus de l'API sur la référence vide aussi le champ : la valeur refusée n'est pas gardée.
  const apiRefusal = failure !== null && failure.reason !== LOCAL;
  const refusedSecret = apiRefusal && failure.fieldErrors.some((e) => e.pointer === '/secret_ref');
  useEffect(() => {
    if (refusedSecret) setForm((f) => ({ ...f, secretRef: '' }));
  }, [refusedSecret, failure]);

  // Premier champ ciblé à l'ouverture ; Tab piégé, Échap et retour du focus par `useModalFocus`.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>('select')?.focus();
  }, []);
  useModalFocus(root, onClose, !pending);

  const set = (patch: Partial<Form>): void => setForm((f) => ({ ...f, ...patch }));
  const known = ['/provider', '/holder_party_id', '/secret_ref', '/valid_from', '/valid_until'];
  // Texte local pour un contrôle de l'écran ; texte fixe pour un refus de l'API (jamais le sien).
  const fe = (pointer: string): string | undefined => {
    const e = failure?.fieldErrors.find((x) => x.pointer === pointer);
    if (!e) return undefined;
    if (failure?.reason === LOCAL) return e.message;
    if (pointer === '/secret_ref') return t('create.secretRef.rejected');
    if (pointer === '/provider') return t('create.provider.rejected');
    return tc('errors.VALIDATION_FAILED');
  };
  const secretError = fe('/secret_ref');
  const showBanner =
    failure !== null && !needsReauth && !failure.fieldErrors.some((e) => known.includes(e.pointer));

  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (pending) return;
    void submit();
  };
  const err = (text: string | undefined) => (
    <div role={text ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
      {text ?? ''}
    </div>
  );
  const selectClass = 'h-9 w-full rounded-r border border-line2 bg-surface px-2 text-sm';

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6"
        onSubmit={onSubmit}
        autoComplete="off"
      >
        <h2 id={`${id}-title`} className="mb-3 text-lg font-semibold">
          {t('create.title')}
        </h2>
        <Label htmlFor={`${id}-method`}>{t('create.method')}</Label>
        <select
          id={`${id}-method`}
          className={selectClass}
          value={form.method}
          disabled={pending}
          onChange={(e) => {
            const method = e.target.value as Method;
            set({ method, provider: PROVIDERS[method][0]! });
          }}
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {enumLabel(t, 'method', m)}
            </option>
          ))}
        </select>
        <Label htmlFor={`${id}-provider`}>{t('create.provider')}</Label>
        <select
          id={`${id}-provider`}
          className={selectClass}
          value={form.provider}
          disabled={pending}
          aria-invalid={Boolean(fe('/provider'))}
          onChange={(e) => set({ provider: e.target.value })}
        >
          {PROVIDERS[form.method].map((p) => (
            <option key={p} value={p}>
              {enumLabel(t, 'provider', p)}
            </option>
          ))}
        </select>
        {err(fe('/provider'))}
        <Label htmlFor={`${id}-holder`}>{t('create.holder')}</Label>
        <select
          id={`${id}-holder`}
          className={selectClass}
          value={form.holder}
          disabled={pending}
          aria-invalid={Boolean(fe('/holder_party_id'))}
          onChange={(e) => set({ holder: e.target.value })}
        >
          <option value="" disabled>
            {t('create.holder.choose')}
          </option>
          {holderOptions.map((o) => (
            <option key={o.value} value={o.value} title={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {err(fe('/holder_party_id'))}
        <Label htmlFor={`${id}-secret`}>{t('create.secretRef')}</Label>
        <Input
          id={`${id}-secret`}
          value={form.secretRef}
          disabled={pending}
          spellCheck={false}
          autoComplete="off"
          aria-describedby={`${id}-secret-help`}
          aria-invalid={Boolean(secretError)}
          onChange={(e) => set({ secretRef: e.target.value })}
        />
        <p id={`${id}-secret-help`} className="mt-1 text-xs text-ink3">
          {t('create.secretRef.help')}
        </p>
        {err(secretError)}
        <label className="mb-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isDefault}
            disabled={pending}
            onChange={(e) => set({ isDefault: e.target.checked })}
          />
          {t('create.default')}
        </label>
        <Label htmlFor={`${id}-from`}>{t('create.validFrom')}</Label>
        <Input
          id={`${id}-from`}
          type="datetime-local"
          value={form.validFrom}
          disabled={pending}
          onChange={(e) => set({ validFrom: e.target.value })}
        />
        {err(fe('/valid_from'))}
        <Label htmlFor={`${id}-until`}>{t('create.validUntil')}</Label>
        <Input
          id={`${id}-until`}
          type="datetime-local"
          value={form.validUntil}
          disabled={pending}
          onChange={(e) => set({ validUntil: e.target.value })}
        />
        {err(fe('/valid_until'))}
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
