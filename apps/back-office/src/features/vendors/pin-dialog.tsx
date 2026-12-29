'use client';
// Création d'un vendeur (nom seul) et réinitialisation de son PIN (sans corps) : l'administrateur ne tape jamais de
// PIN (ADR-307, R-28). Le serveur rend, une seule fois, soit `pin` (mode `GENERATED`), soit `activation_code` et
// `activation_expires_at` (`SELF_CHOSEN`) ; le mode n'est jamais deviné ici, seule la forme de la réponse compte.
// Le secret vit dans l'état local de `SecretView` seulement : jamais d'adresse, de stockage, de cookie, de console,
// de cache de requêtes ni de titre de page ; il disparaît à la fermeture. Aucune reprise : un renvoi de la même clé
// reçoit `409` (réponse transitoire, E3) et la personne relance la réinitialisation.
// À faire relire par une personne.
import { useQueryClient } from '@tanstack/react-query';
import { useId, useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useModalFocus } from '@/components/ui/use-modal-focus';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { VENDOR_MESSAGES } from './messages';

const LOCAL = 'LOCAL';

export type PinDialogProps =
  | { kind: 'create'; merchantId: string; onClose: () => void; onDone: () => void }
  | { kind: 'pin'; vendorId: string; vendorName: string; onClose: () => void; onDone: () => void };

interface Secret {
  name: string;
  pin: string | null;
  code: string | null;
  expiresAt: string | null;
}

interface Answer {
  display_name?: string;
  pin?: string;
  activation_code?: string;
  activation_expires_at?: string;
}

export function PinDialog(props: PinDialogProps) {
  const t = useT(VENDOR_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const creating = props.kind === 'create';
  const [name, setName] = useState('');
  const [secret, setSecret] = useState<Secret | null>(null);
  const nameRef = useRef(name);
  nameRef.current = name;
  const propsRef = useRef(props);
  propsRef.current = props;
  // Après un envoi d'issue inconnue, le `409` peut dire « déjà fait » et non le plafond de vendeurs.
  const unknownOutcome = useRef(false);

  const { state, submit, reauthenticate, abandon } = useWrite(
    async (idempotencyKey: string): Promise<Answer | undefined> => {
      const p = propsRef.current;
      if (p.kind === 'create') {
        const label = nameRef.current.trim();
        if (label.length < 1 || label.length > 80) {
          throw new ApiFailure({
            status: 400,
            code: 'VALIDATION_FAILED',
            reason: LOCAL,
            fieldErrors: [{ pointer: '/display_name', message: '' }],
          });
        }
        try {
          return await bffPost<Answer>(
            'createVendor',
            { merchant_id: p.merchantId },
            { display_name: label },
            { idempotencyKey },
          );
        } catch (err) {
          if (err instanceof ApiFailure && (err.status === 0 || err.status >= 500)) {
            unknownOutcome.current = true;
          }
          throw err;
        }
      }
      return bffPost<Answer>('setVendorPin', { vendor_id: p.vendorId }, undefined, {
        idempotencyKey,
      });
    },
    {
      onSuccess: (answer) => {
        // Rechargement de la liste seulement : la réponse (secret) n'entre jamais dans le cache.
        void qc.invalidateQueries({ queryKey: ['listVendors'] });
        const p = propsRef.current;
        if (answer?.pin || answer?.activation_code) {
          setSecret({
            name: answer.display_name ?? (p.kind === 'pin' ? p.vendorName : nameRef.current.trim()),
            pin: answer.pin ?? null,
            code: answer.activation_code ?? null,
            expiresAt: answer.activation_expires_at ?? null,
          });
        } else {
          p.onDone();
        }
      },
    },
  );
  const { pending, failure, needsReauth } = state;
  const conflictText = (): string => {
    if (!creating) return t('secret.used');
    return unknownOutcome.current ? t('create.maybeDone') : t('create.cap');
  };
  const { onClose } = props;

  const root = useRef<HTMLDivElement>(null);
  useModalFocus(root, onClose, !pending && !secret);

  if (secret) {
    return (
      <SecretView
        secret={secret}
        onDone={() => {
          setSecret(null);
          propsRef.current.onDone();
        }}
      />
    );
  }

  const nameBad = failure?.fieldErrors.some((e) => e.pointer === '/display_name') ?? false;
  const showBanner = failure !== null && !needsReauth && !nameBad;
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        onSubmit={onSubmit}
        autoComplete="off"
        className="w-full max-w-[520px] rounded-r2 bg-surface p-6"
      >
        <h2 id={`${id}-title`} className="mb-2 text-[17px] font-semibold">
          {creating ? t('create.title') : t('pin.title')}
        </h2>
        <p className="mb-4 text-sm text-ink2">
          {creating ? t('create.help') : t('pin.help', { name: props.vendorName })}
        </p>
        {creating ? (
          <>
            <Label htmlFor={`${id}-name`}>{t('create.name')}</Label>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={80}
              disabled={pending}
              aria-invalid={nameBad}
              onChange={(e) => {
                // Nom changé pendant une reconnexion attendue : rien ne repart sans clic (OP-N401).
                abandon();
                setName(e.target.value);
              }}
            />
            <div role={nameBad ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
              {nameBad ? t('create.name.invalid') : ''}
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
            {failure.status === 409 && failure.code === 'CONFLICT_STATE'
              ? conflictText()
              : messageForFailure(failure, tc)}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('dialog.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tc('write.sending') : creating ? t('dialog.create') : t('pin.confirm')}
          </Button>
        </div>
      </form>
    </div>
  );
}

function SecretView({ secret, onDone }: { secret: Secret; onDone: () => void }) {
  const t = useT(VENDOR_MESSAGES);
  const locale = useLocale();
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [copy, setCopy] = useState<'idle' | 'ok' | 'failed'>('idle');
  // Pas d'Échap : fermer sans l'avoir transmis perdrait le secret (il ne sera plus affiché).
  useModalFocus(ref, onDone, false);
  const value = secret.pin ?? secret.code ?? '';
  const copyValue = (): void => {
    const write = navigator.clipboard?.writeText(value);
    if (!write) return setCopy('failed');
    write.then(
      () => setCopy('ok'),
      () => setCopy('failed'),
    );
  };
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <div className="w-full max-w-[520px] rounded-r2 bg-surface p-6">
        <h2 id={`${id}-title`} className="mb-2 text-[17px] font-semibold">
          {t('secret.title', { name: secret.name })}
        </h2>
        <Banner tone="warn" className="mb-4">
          {t('secret.once')}
        </Banner>
        <p className="text-sm text-ink2">
          {secret.pin !== null ? t('secret.pin') : t('secret.code')}
        </p>
        <p
          className="my-2 select-all text-center font-mono text-3xl font-semibold tracking-[0.3em]"
          data-testid="vendor-secret"
        >
          {value}
        </p>
        {secret.expiresAt ? (
          <p className="text-sm text-ink2">
            {t('secret.expires', { date: formatDateTime(secret.expiresAt, undefined, locale) })}
          </p>
        ) : null}
        {copy === 'ok' ? (
          <p role="status" className="mt-2 text-sm text-green">
            {t('secret.copied')}
          </p>
        ) : null}
        {copy === 'failed' ? (
          <p role="alert" className="mt-2 text-sm text-red">
            {t('secret.copyFailed')}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={copyValue}>
            {t('secret.copy')}
          </Button>
          <Button type="button" onClick={onDone}>
            {t('secret.done')}
          </Button>
        </div>
      </div>
    </div>
  );
}
