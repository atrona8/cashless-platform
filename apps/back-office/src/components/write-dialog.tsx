'use client';
// Dialogue générique des écritures (lots 05 à 11) : motif ou note, confirmation éventuellement destructive,
// erreurs par champ, invite de réauthentification. Les erreurs de l'API sont rendues en texte seulement.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT } from '@/lib/i18n';

export interface WriteDialogProps<T> {
  title: string;
  summary?: ReactNode;
  /** Champ motif ou note ; absent : aucun champ. `pointer` : pointeur JSON des erreurs de champ. */
  reason?: { label: string; required: boolean; maxLength?: number; pointer?: string };
  destructive?: boolean;
  confirmLabel?: string;
  /** Appelée avec la clé d'idempotence du dialogue (la même à chaque essai) et le texte saisi (rogné). */
  run: (idempotencyKey: string, reason: string) => Promise<T>;
  onDone: (result: T) => void;
  onClose: () => void;
}

const FOCUSABLE =
  'button:not([disabled]), textarea:not([disabled]), [href], input:not([disabled]), select:not([disabled])';

export function WriteDialog<T>({
  title,
  summary,
  reason,
  destructive,
  confirmLabel,
  run,
  onDone,
  onClose,
}: WriteDialogProps<T>) {
  const tc = useCommonT();
  const id = useId();
  const [text, setText] = useState('');
  const [localError, setLocalError] = useState(false);
  const textRef = useRef(text);
  textRef.current = text;
  // `onDone` aussi après une reprise suite à la réauthentification (le retour de `submit` n'y est lu par personne).
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const { state, submit, reauthenticate } = useWrite((key) => run(key, textRef.current.trim()), {
    onSuccess: (result) => onDoneRef.current(result),
  });
  const root = useRef<HTMLDivElement>(null);
  const { pending, failure, needsReauth } = state;

  // Focus piégé dans le dialogue ; Échap annule (sauf pendant l'envoi).
  useEffect(() => {
    const el = root.current;
    el?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !el) return;
      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !el.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !el.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);

  const onSubmit = async (): Promise<void> => {
    if (pending) return;
    if (reason?.required && text.trim().length === 0) {
      setLocalError(true); // aucun appel
      return;
    }
    setLocalError(false);
    await submit();
  };

  const pointer = reason?.pointer ?? '/reason';
  const fieldError = failure?.fieldErrors.find((e) => e.pointer === pointer)?.message;
  const showBanner = failure !== null && !fieldError && !needsReauth;
  const fieldId = `${id}-reason`;

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        className="w-full max-w-[520px] rounded-r2 bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void onSubmit();
        }}
      >
        <h2 id={`${id}-title`} className="mb-2 text-[17px] font-semibold">
          {title}
        </h2>
        {summary ? <div className="mb-4 text-sm text-ink2">{summary}</div> : null}
        {destructive ? (
          <Banner tone="warn" className="mb-4">
            {tc('write.destructiveWarning')}
          </Banner>
        ) : null}
        {reason ? (
          <>
            <Label htmlFor={fieldId}>{reason.label}</Label>
            <Textarea
              id={fieldId}
              value={text}
              maxLength={reason.maxLength}
              disabled={pending}
              aria-invalid={localError || Boolean(fieldError)}
              onChange={(e) => setText(e.target.value)}
            />
            <div
              role={localError || fieldError ? 'alert' : undefined}
              className="mt-1 text-xs text-red"
            >
              {localError ? tc('write.reasonEmpty') : (fieldError ?? '')}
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
          <Button
            type="submit"
            variant={destructive ? 'destructive' : 'default'}
            disabled={pending}
          >
            {pending ? tc('write.sending') : (confirmLabel ?? tc('write.confirm'))}
          </Button>
        </div>
      </form>
    </div>
  );
}
