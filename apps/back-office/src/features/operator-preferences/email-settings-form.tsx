'use client';
// Formulaire du compte d'envoi. Le mot de passe SMTP est un secret en écriture seule (interfaces
// §0.5) : jamais prérempli (la lecture n'en porte aucun), envoyé seulement s'il est rempli, VIDÉ
// dès la réponse quelle qu'elle soit (succès, refus ou erreur), jamais relu, affiché, gardé
// (adresse, stockage, console, cache) ni écrit dans un message ; un refus ne l'affiche pas (message
// de l'écran). Après une réauthentification, la reprise automatique de `useWrite` trouve le champ
// vide : on ne repart pas sans lui, la personne le ressaisit. À faire relire.
import { useId, useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { OPERATOR_PREFERENCES_MESSAGES } from './messages';

export type EmailSettings = Ok<'getOperatorEmailSettings'>;
export const SMTP_PORTS = [25, 465, 587, 2525] as const;
type Port = (typeof SMTP_PORTS)[number];
type FieldKey = 'from' | 'name' | 'host' | 'port' | 'username' | 'password';
const POINTERS: Record<string, FieldKey> = {
  '/from_address': 'from',
  '/display_name': 'name',
  '/smtp_host': 'host',
  '/smtp_port': 'port',
  '/smtp_username': 'username',
  '/password': 'password',
};
const PASSWORD_LOCAL = 'PASSWORD_LOCAL';

export function EmailSettingsForm({
  settings,
  onSaved,
}: {
  /** `null` : aucun compte d'envoi réglé. */
  settings: EmailSettings | null;
  onSaved: (next: EmailSettings) => void;
}) {
  const t = useT(OPERATOR_PREFERENCES_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const id = useId();
  const { operatorId } = useStaff();
  const [from, setFrom] = useState(settings?.from_address ?? '');
  const [name, setName] = useState(settings?.display_name ?? '');
  const [host, setHost] = useState(settings?.smtp_host ?? '');
  const [port, setPort] = useState<Port>((settings?.smtp_port as Port | undefined) ?? 587);
  const [username, setUsername] = useState(settings?.smtp_username ?? '');
  const [password, setPassword] = useState('');
  const [reenter, setReenter] = useState(false);
  const values = useRef({ from, name, host, port, username });
  values.current = { from, name, host, port, username };
  const secret = useRef('');
  secret.current = password;
  // Vrai si un mot de passe est parti puis a été vidé sans succès : jamais renvoyé « sans ».
  const lost = useRef(false);

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<EmailSettings> => {
      const v = values.current;
      const pw = secret.current;
      if (pw === '' && lost.current) {
        setReenter(true);
        throw new ApiFailure({
          status: 400,
          code: 'VALIDATION_FAILED',
          reason: PASSWORD_LOCAL,
          fieldErrors: [{ pointer: '/password', message: '' }],
        });
      }
      const body: Record<string, unknown> = {
        from_address: v.from,
        display_name: v.name,
        smtp_host: v.host,
        smtp_port: v.port,
        smtp_username: v.username,
      };
      if (pw !== '') body.password = pw;
      try {
        const saved = await bffPost<EmailSettings>(
          'setOperatorEmailSettings',
          { operator_id: operatorId },
          body,
          { idempotencyKey },
        );
        lost.current = false;
        return saved;
      } catch (e) {
        if (pw !== '') lost.current = true;
        throw e;
      } finally {
        // Quelle que soit la réponse, le secret quitte l'état.
        secret.current = '';
        setPassword('');
      }
    },
    { onSuccess: onSaved },
  );
  const { pending, failure, needsReauth } = state;

  const apiField = (k: FieldKey): string | undefined => {
    const hit = failure?.fieldErrors.find((f) => POINTERS[f.pointer] === k);
    if (!hit) return undefined;
    // Jamais le texte du serveur pour le mot de passe : message de l'écran seulement.
    if (k === 'password') return reenter ? t('password.reenter') : t('password.invalid');
    return hit.message || tc('errors.VALIDATION_FAILED');
  };
  const hasFieldError = failure?.fieldErrors.some((f) => POINTERS[f.pointer] !== undefined);
  let banner: string | undefined;
  if (failure && !needsReauth && !hasFieldError) {
    banner = failure.status === 403 ? t('error.forbidden') : messageForFailure(failure, tc);
  }
  const err = (k: FieldKey) => (
    <div role={apiField(k) ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
      {apiField(k) ?? ''}
    </div>
  );
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending) void submit();
  };

  return (
    <form noValidate autoComplete="off" onSubmit={onSubmit} className="max-w-xl space-y-3">
      <div>
        <Label htmlFor={`${id}-from`}>{t('field.from')}</Label>
        <Input
          id={`${id}-from`}
          type="email"
          autoComplete="off"
          value={from}
          maxLength={254}
          disabled={pending}
          onChange={(e) => setFrom(e.target.value)}
        />
        {err('from')}
      </div>
      <div>
        <Label htmlFor={`${id}-name`}>{t('field.name')}</Label>
        <Input
          id={`${id}-name`}
          autoComplete="off"
          value={name}
          maxLength={100}
          disabled={pending}
          onChange={(e) => setName(e.target.value)}
        />
        {err('name')}
      </div>
      <div>
        <Label htmlFor={`${id}-host`}>{t('field.host')}</Label>
        <Input
          id={`${id}-host`}
          autoComplete="off"
          value={host}
          maxLength={253}
          disabled={pending}
          onChange={(e) => setHost(e.target.value.trim())}
        />
        {err('host')}
      </div>
      <div>
        <Label htmlFor={`${id}-port`}>{t('field.port')}</Label>
        <select
          id={`${id}-port`}
          value={port}
          disabled={pending}
          onChange={(e) => setPort(Number(e.target.value) as Port)}
          className="flex h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm"
        >
          {SMTP_PORTS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        {err('port')}
      </div>
      <div>
        <Label htmlFor={`${id}-username`}>{t('field.username')}</Label>
        <Input
          id={`${id}-username`}
          autoComplete="off"
          value={username}
          maxLength={254}
          disabled={pending}
          onChange={(e) => setUsername(e.target.value)}
        />
        {err('username')}
      </div>
      <div>
        <Label htmlFor={`${id}-password`}>{t('field.password')}</Label>
        <Input
          id={`${id}-password`}
          type="password"
          autoComplete="new-password"
          maxLength={256}
          value={password}
          disabled={pending}
          onChange={(e) => {
            lost.current = false;
            setReenter(false);
            setPassword(e.target.value);
          }}
        />
        {err('password')}
        <p className="mt-1 text-xs text-ink3">{t('password.help')}</p>
        <p className="mt-1 text-xs text-ink2">
          {settings?.password_set
            ? settings.password_set_at
              ? t('password.set', {
                  date: formatDateTime(settings.password_set_at, undefined, locale),
                })
              : t('password.setNoDate')
            : t('password.unset')}
        </p>
      </div>
      {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
      {banner ? <Banner tone="danger">{banner}</Banner> : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? tc('write.sending') : t('save')}
        </Button>
      </div>
    </form>
  );
}
