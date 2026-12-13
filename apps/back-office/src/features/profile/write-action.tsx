'use client';
// Un geste d'écriture du profil : une clé d'idempotence par geste (`useWrite`), reprise après réauthentification,
// message d'erreur propre au profil. Le parent change la `key` du composant après un succès pour obtenir une clé
// neuve au geste suivant. Aucune valeur du profil dans un message d'erreur ni dans un journal.
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import type { ApiFailure } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT, type TFunction } from '@/lib/i18n';
import { PROFILE_MESSAGES } from './messages';

/** Texte d'un échec : codes du code à usage unique (délai d'attente compris), puis les textes communs. */
export function profileFailureText(f: ApiFailure, t: TFunction, tc: TFunction): string {
  switch (f.code) {
    case 'OTP_INVALID':
      return t(`phone.error.${f.code}`);
    case 'OTP_RATE_LIMITED':
      return f.retryAfterSeconds !== undefined
        ? t('phone.error.OTP_RATE_LIMITED', { s: f.retryAfterSeconds })
        : t('phone.error.OTP_RATE_LIMITED_NO_DELAY');
    default:
      return messageForFailure(f, tc);
  }
}

export function WriteAction({
  run,
  onDone,
  label,
  variant = 'default',
  disabled = false,
  onBeforeSubmit,
}: {
  run: (idempotencyKey: string) => Promise<unknown>;
  onDone: (result: unknown) => void;
  label: string;
  variant?: 'default' | 'secondary' | 'destructive';
  disabled?: boolean;
  /** Contrôle local avant l'envoi : faux, rien ne part. */
  onBeforeSubmit?: () => boolean;
}) {
  const t = useT(PROFILE_MESSAGES);
  const tc = useCommonT();
  const { state, submit, reauthenticate } = useWrite(run, { onSuccess: onDone });
  const { pending, failure, needsReauth } = state;
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Button
          type="button"
          variant={variant}
          disabled={pending || disabled}
          onClick={() => {
            if (onBeforeSubmit && !onBeforeSubmit()) return;
            void submit();
          }}
        >
          {pending ? tc('write.sending') : label}
        </Button>
      </div>
      {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
      {failure && !needsReauth ? (
        <Banner tone="danger" role="alert">
          {profileFailureText(failure, t, tc)}
        </Banner>
      ) : null}
    </div>
  );
}
