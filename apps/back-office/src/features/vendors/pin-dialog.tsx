'use client';
// Création d'un vendeur (nom + PIN) et nouveau PIN : le PIN est un secret à saisie unique (interfaces §0.5).
// Il vit dans l'état local seulement : champ `password`, envoyé une fois, VIDÉ dès la réponse quelle qu'elle soit
// (succès, refus ou erreur), jamais relu, affiché, gardé (adresse, stockage, console, cache) ni écrit dans un
// message. Un `422` ne l'affiche pas : message générique sous le champ. Après une réauthentification, la reprise
// automatique de `useWrite` trouve le champ vide : la personne le ressaisit (aucun PIN gardé en attente).
// À faire relire par une personne.
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { VENDOR_MESSAGES } from './messages';

const PIN_RE = /^[0-9]{6}$/;
const LOCAL = 'LOCAL';

function localFailure(pointer: string): ApiFailure {
  // Aucun texte du serveur ni de la saisie : seul le pointeur ; le message vient de la table de l'écran.
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message: '' }],
  });
}

export type PinDialogProps =
  | { kind: 'create'; merchantId: string; onClose: () => void; onDone: () => void }
  | { kind: 'pin'; vendorId: string; onClose: () => void; onDone: () => void };

export function PinDialog(props: PinDialogProps) {
  const t = useT(VENDOR_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const creating = props.kind === 'create';
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [reenter, setReenter] = useState(false);
  const nameRef = useRef(name);
  nameRef.current = name;
  const pinRef = useRef(pin);
  pinRef.current = pin;
  const sent = useRef(false);
  const propsRef = useRef(props);
  propsRef.current = props;

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<unknown> => {
      const p = propsRef.current;
      const secret = pinRef.current;
      const label = nameRef.current.trim();
      if (p.kind === 'create' && (label.length < 1 || label.length > 80)) {
        throw localFailure('/display_name');
      }
      if (!PIN_RE.test(secret)) {
        // Pas d'envoi ; si le champ est vide parce qu'il vient d'être vidé, on le dit.
        if (secret === '' && sent.current) setReenter(true);
        throw localFailure('/pin');
      }
      setReenter(false);
      try {
        return p.kind === 'create'
          ? await bffPost(
              'createVendor',
              { merchant_id: p.merchantId },
              { display_name: label, pin: secret },
              { idempotencyKey },
            )
          : await bffPost(
              'setVendorPin',
              { vendor_id: p.vendorId },
              { pin: secret },
              { idempotencyKey },
            );
      } finally {
        // Quelle que soit la réponse, le secret quitte l'état.
        sent.current = true;
        pinRef.current = '';
        setPin('');
      }
    },
    {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: ['listVendors'] });
        propsRef.current.onDone();
      },
    },
  );
  const { pending, failure, needsReauth } = state;
  const { onClose } = props;

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);

  const hasPointer = (pointer: string): boolean =>
    failure?.fieldErrors.some((e) => e.pointer === pointer) ?? false;
  const nameBad = hasPointer('/display_name');
  const pinBad = hasPointer('/pin') || hasPointer('/pin/0');
  // Jamais le texte du serveur pour le PIN : message de l'écran seulement.
  const pinMessage = pinBad ? (reenter ? t('pin.reenter') : t('pin.invalid')) : '';
  const showBanner = failure !== null && !needsReauth && !nameBad && !pinBad;
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending) void submit();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
    >
      <form
        onSubmit={onSubmit}
        autoComplete="off"
        className="w-full max-w-[520px] rounded-r2 bg-surface p-6"
      >
        <h2 id={`${id}-title`} className="mb-2 text-[17px] font-semibold">
          {creating ? t('create.title') : t('pin.title')}
        </h2>
        <p className="mb-4 text-sm text-ink2">{t('pin.help')}</p>
        {creating ? (
          <>
            <Label htmlFor={`${id}-name`}>{t('create.name')}</Label>
            <Input
              id={`${id}-name`}
              value={name}
              maxLength={80}
              disabled={pending}
              aria-invalid={nameBad}
              onChange={(e) => setName(e.target.value)}
            />
            <div role={nameBad ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
              {nameBad ? t('create.name.invalid') : ''}
            </div>
          </>
        ) : null}
        <Label htmlFor={`${id}-pin`}>{t('pin.label')}</Label>
        <Input
          id={`${id}-pin`}
          type="password"
          autoComplete="new-password"
          inputMode="numeric"
          maxLength={6}
          value={pin}
          disabled={pending}
          aria-invalid={pinBad}
          onChange={(e) => {
            setReenter(false);
            setPin(e.target.value.replace(/\D/g, ''));
          }}
        />
        <div role={pinBad ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
          {pinMessage}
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
