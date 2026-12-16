'use client';
// Dialogue d'écriture à plusieurs champs, piloté par une liste de champs du schéma. Écriture par `useWrite` (clé
// stable, réauthentification, double clic) ; contrôles locaux avant tout envoi ; les refus de champ de l'API
// s'affichent sous le champ, la saisie est conservée.
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { MERCHANT_MESSAGES } from './messages';
import { useModalFocus } from '@/components/ui/use-modal-focus';

const LOCAL = 'LOCAL';

export interface Field {
  name: string;
  label: string;
  kind: 'text' | 'int' | 'select';
  required?: boolean;
  maxLength?: number;
  /** Entiers : bornes incluses. */
  min?: number;
  max?: number;
  options?: ReadonlyArray<{ value: string; label: string }>;
  pattern?: RegExp;
  /** Clé de message (fonctionnalité) affichée si `pattern` n'est pas respecté. */
  patternMessage?: string;
  hint?: string;
  /** Champ absent du corps tant que la condition est fausse. */
  showWhen?: (values: Record<string, string>) => boolean;
}

export function selectClass(): string {
  return [
    'flex h-9 w-full rounded-r border border-line2 bg-surface px-3 py-1 text-sm',
    'focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-ink',
    'disabled:cursor-not-allowed disabled:opacity-45',
  ].join(' ');
}

/** Fond et cadre d'un dialogue ; Échap ferme sauf pendant un envoi. */
export function Overlay({
  title,
  busy,
  onClose,
  children,
}: {
  title: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  useModalFocus(root, onClose, !busy);
  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6">
        <h2 id={`${id}-title`} className="mb-3 text-lg font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

function localFailure(pointer: string, message: string): ApiFailure {
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

export function FieldsDialog<R>({
  title,
  fields,
  initial,
  confirmLabel,
  notice,
  conflictMessage,
  call,
  onDone,
  onClose,
}: {
  title: string;
  fields: readonly Field[];
  initial?: Record<string, string>;
  confirmLabel: string;
  notice?: ReactNode;
  /** Texte d'un `409` (fiche modifiée entre-temps) : la saisie reste dans le dialogue. */
  conflictMessage?: string;
  /** Envoi du corps validé (clé d'idempotence fournie par `useWrite`). */
  call: (body: Record<string, string | number>, idempotencyKey: string) => Promise<R>;
  onDone: (result: R) => void;
  onClose: () => void;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    for (const f of fields) v[f.name] = initial?.[f.name] ?? '';
    return v;
  });
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const tRef = useRef(t);
  tRef.current = t;
  const callRef = useRef(call);
  callRef.current = call;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<R> => {
      const v = valuesRef.current;
      const m = tRef.current;
      const body: Record<string, string | number> = {};
      for (const f of fields) {
        if (f.showWhen && !f.showWhen(v)) continue;
        const raw = (v[f.name] ?? '').trim();
        const ptr = `/${f.name}`;
        if (raw === '') {
          if (f.required) throw localFailure(ptr, m('v.required'));
          continue;
        }
        if (f.kind === 'int') {
          if (!/^\d{1,15}$/.test(raw)) throw localFailure(ptr, m('v.int'));
          const n = Number(raw);
          if ((f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) {
            throw localFailure(ptr, m('v.range', { min: f.min ?? 0, max: f.max ?? 0 }));
          }
          body[f.name] = n;
        } else {
          if (f.maxLength !== undefined && raw.length > f.maxLength) {
            throw localFailure(ptr, m('v.tooLong', { max: f.maxLength }));
          }
          if (f.pattern && !f.pattern.test(raw)) {
            throw localFailure(ptr, m(f.patternMessage ?? 'v.required'));
          }
          body[f.name] = raw;
        }
      }
      return callRef.current(body, idempotencyKey);
    },
    { onSuccess: (r) => doneRef.current(r) },
  );
  const { pending, failure, needsReauth } = state;
  const pointers = fields.map((f) => `/${f.name}`);
  const fe = (pointer: string): string | undefined => {
    const e = failure?.fieldErrors.find((x) => x.pointer === pointer);
    if (!e) return undefined;
    return failure?.reason === LOCAL ? e.message : tc('errors.VALIDATION_FAILED');
  };
  const showBanner =
    failure !== null &&
    !needsReauth &&
    !failure.fieldErrors.some((e) => pointers.includes(e.pointer));
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending) void submit();
  };

  return (
    <Overlay title={title} busy={pending} onClose={onClose}>
      <form onSubmit={onSubmit} autoComplete="off">
        {notice}
        {fields.map((f, i) => {
          if (f.showWhen && !f.showWhen(values)) return null;
          const fid = `${id}-${f.name}`;
          const set = (value: string): void => setValues((s) => ({ ...s, [f.name]: value }));
          const msg = fe(`/${f.name}`);
          return (
            <div key={f.name} className="mb-1">
              {f.kind === 'select' ? (
                <Combobox
                  id={fid}
                  label={f.label}
                  options={f.options ?? []}
                  value={values[f.name] || null}
                  onChange={(v) => set(v ?? '')}
                  disabled={pending}
                  error={null}
                  emptyText={t('combo.empty')}
                  required={f.required}
                />
              ) : (
                <>
                  <Label htmlFor={fid}>{f.label}</Label>
                  <Input
                    id={fid}
                    value={values[f.name]}
                    disabled={pending}
                    autoFocus={i === 0}
                    inputMode={f.kind === 'int' ? 'numeric' : undefined}
                    aria-invalid={Boolean(msg)}
                    onChange={(e) => set(e.target.value)}
                  />
                </>
              )}
              {f.hint ? <p className="mt-1 text-xs text-ink3">{f.hint}</p> : null}
              <div role={msg ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
                {msg ?? ''}
              </div>
            </div>
          );
        })}
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {showBanner ? (
          <Banner tone="danger" className="mt-3">
            {conflictMessage && failure.status === 409
              ? conflictMessage
              : messageForFailure(failure, tc)}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {tc('write.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tc('write.sending') : confirmLabel}
          </Button>
        </div>
      </form>
    </Overlay>
  );
}
