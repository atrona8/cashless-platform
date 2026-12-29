'use client';
// Formulaire du compte SMS. Le secret : jamais prérempli, envoyé seulement s'il est rempli, VIDÉ dès la réponse
// quelle qu'elle soit, jamais affiché ni écrit dans un message ; un refus ne le reprend pas. Après une
// réauthentification, la reprise automatique de `useWrite` trouve le champ vide : on ne repart pas sans lui, la
// personne le ressaisit (même discipline que le mot de passe SMTP). À faire relire par une personne.
import { useId, useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { SMS_ACCOUNT_MESSAGES } from './messages';
import type { SmsAccount } from './sms-account-section';

/** Liste fermée du contrat (`SmsProvider`) ; un test de dérive la compare au contrat. */
export const SMS_PROVIDERS = ['FAKE_A', 'FAKE_B'] as const;
type Provider = (typeof SMS_PROVIDERS)[number];
type FieldKey = 'provider' | 'sender' | 'secret';
const POINTERS: Record<string, FieldKey> = {
  '/provider': 'provider',
  '/sender_id': 'sender',
  '/secret': 'secret',
};
const SECRET_LOCAL = 'SECRET_LOCAL';

export function SmsAccountForm({
  operatorId,
  account,
  onSaved,
  onStart,
  own,
  onForbidden,
}: {
  operatorId: string;
  account: SmsAccount;
  onSaved: (next: SmsAccount) => void;
  onStart: () => void;
  /** Compte du prestataire connecté : un `403` dit que la plateforme ne l'autorise plus. */
  own: boolean;
  onForbidden: () => void;
}) {
  const t = useT(SMS_ACCOUNT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const id = useId();
  const [provider, setProvider] = useState<Provider | null>(account.provider);
  const [sender, setSender] = useState(account.sender_id ?? '');
  const [secret, setSecret] = useState('');
  const [reenter, setReenter] = useState(false);
  const values = useRef({ provider, sender });
  values.current = { provider, sender };
  const pending = useRef('');
  pending.current = secret;
  // Vrai si un secret est parti puis a été vidé sans succès : jamais renvoyé « sans ».
  const lost = useRef(false);
  // Vrai si le dernier envoi portait un secret : un refus sur `/secret` sans secret demande de le saisir.
  const sentSecret = useRef(false);

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<SmsAccount> => {
      const v = values.current;
      const secretValue = pending.current;
      if (secretValue === '' && lost.current) {
        setReenter(true);
        throw new ApiFailure({
          status: 400,
          code: 'VALIDATION_FAILED',
          reason: SECRET_LOCAL,
          fieldErrors: [{ pointer: '/secret', message: '' }],
        });
      }
      sentSecret.current = secretValue !== '';
      const body: Record<string, unknown> = { provider: v.provider, sender_id: v.sender.trim() };
      if (secretValue !== '') body.secret = secretValue;
      try {
        const result = await bffPost<SmsAccount>(
          'setOperatorSmsAccount',
          { operator_id: operatorId },
          body,
          { idempotencyKey },
        );
        lost.current = false;
        return result;
      } catch (e) {
        if (own && e instanceof ApiFailure && e.status === 403) onForbidden();
        if (secretValue !== '') lost.current = true;
        throw e;
      } finally {
        // Quelle que soit la réponse, le secret quitte l'état.
        pending.current = '';
        setSecret('');
      }
    },
    {
      onSuccess: onSaved,
    },
  );
  const { pending: sending, failure, needsReauth } = state;

  const apiField = (k: FieldKey): string | undefined => {
    const hit = failure?.fieldErrors.find((f) => POINTERS[f.pointer] === k);
    if (!hit) return undefined;
    // Jamais le texte du serveur pour le secret : message de l'écran seulement.
    if (k === 'secret') {
      if (reenter) return t('secret.reenter');
      return sentSecret.current ? t('secret.invalid') : t('secret.required');
    }
    if (k === 'sender') return t('sender.invalid');
    return hit.message || tc('errors.VALIDATION_FAILED');
  };
  const hasFieldError = failure?.fieldErrors.some((f) => POINTERS[f.pointer] !== undefined);
  let banner: string | undefined;
  if (failure && !needsReauth && !hasFieldError) {
    banner =
      failure.status === 403
        ? t(own ? 'own.closed' : 'error.forbidden')
        : messageForFailure(failure, tc);
  }
  const err = (k: FieldKey) => (
    <div role={apiField(k) ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
      {apiField(k) ?? ''}
    </div>
  );
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (sending) return;
    onStart();
    void submit();
  };

  return (
    <form noValidate autoComplete="off" onSubmit={onSubmit} className="max-w-xl space-y-3">
      <div>
        <Combobox
          id={`${id}-provider`}
          label={t('provider.label')}
          placeholder={t('provider.placeholder')}
          emptyText={t('provider.empty')}
          options={SMS_PROVIDERS.map((p) => ({ value: p, label: t(`provider.${p}`) }))}
          value={provider}
          onChange={(v) => setProvider(v as Provider | null)}
          disabled={sending}
        />
        {err('provider')}
      </div>
      <div>
        <Label htmlFor={`${id}-sender`}>{t('sender')}</Label>
        <Input
          id={`${id}-sender`}
          autoComplete="off"
          value={sender}
          maxLength={16}
          disabled={sending}
          onChange={(e) => setSender(e.target.value)}
        />
        {err('sender')}
        <p className="mt-1 text-xs text-ink3">{t('sender.help')}</p>
      </div>
      <div>
        <Label htmlFor={`${id}-secret`}>{t('secret')}</Label>
        <Input
          id={`${id}-secret`}
          type="password"
          autoComplete="new-password"
          maxLength={512}
          value={secret}
          disabled={sending}
          onChange={(e) => {
            lost.current = false;
            setReenter(false);
            setSecret(e.target.value);
          }}
        />
        {err('secret')}
        <p className="mt-1 text-xs text-ink3">{t('secret.help')}</p>
        <p className="mt-1 text-xs text-ink2">
          {account.secret_set
            ? account.secret_set_at
              ? t('secret.set', { date: formatDateTime(account.secret_set_at, undefined, locale) })
              : t('secret.setNoDate')
            : t('secret.unset')}
        </p>
      </div>
      {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
      {banner ? <Banner tone="danger">{banner}</Banner> : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={sending || provider === null || sender.trim() === ''}>
          {sending ? tc('write.sending') : t('save')}
        </Button>
      </div>
    </form>
  );
}
