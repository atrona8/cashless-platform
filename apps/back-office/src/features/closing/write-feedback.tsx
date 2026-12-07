'use client';
import Link from 'next/link';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import type { ApiFailure } from '@/lib/api/bff-client';
import type { WriteState } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { CLOSING_MESSAGES } from './messages';

/** Réauthentification demandée, ou échec de l'écriture ; une condition manquante est nommée (409, 422). */
export function WriteFeedback({
  state,
  reauthenticate,
  named422,
  hideDefinitive,
}: {
  state: WriteState;
  reauthenticate: () => void;
  /** `422` nommé comme condition : seulement pour la transition (l'exécution n'en déclare pas). */
  named422?: boolean;
  /** Le parent affiche déjà les refus définitifs (4xx) : pas de doublon. */
  hideDefinitive?: boolean;
}) {
  const { failure, needsReauth } = state;
  if (needsReauth) return <ReauthPrompt onReauthenticate={reauthenticate} />;
  if (!failure) return null;
  if (hideDefinitive && isDefinitiveRefusal(failure)) return null;
  return <FailureBanner failure={failure} named422={named422} />;
}

/** Refus 4xx définitif : l'API l'enregistre sous la clé d'idempotence et le rejoue (nouvelle clé au nouvel essai). */
export function isDefinitiveRefusal(f: ApiFailure): boolean {
  return (
    f.status >= 400 && f.status < 500 && f.status !== 401 && f.status !== 408 && f.status !== 429
  );
}

export function FailureBanner({ failure, named422 }: { failure: ApiFailure; named422?: boolean }) {
  const t = useT(CLOSING_MESSAGES);
  const tc = useCommonT();
  const named = failure.status === 409 || (named422 === true && failure.status === 422);
  const text = named
    ? failure.detail
      ? t('error.condition', { detail: failure.detail })
      : t('error.conditionUnnamed')
    : messageForFailure(failure, tc);
  return <Banner tone="danger">{text}</Banner>;
}

/** `202` : bandeau or, lien vers la demande ; jamais présenté comme un succès. */
export function PendingBanner({ approvalRequestId }: { approvalRequestId: string }) {
  const t = useT(CLOSING_MESSAGES);
  const locale = useLocale();
  return (
    <Banner tone="gold">
      {t('pending.text')}{' '}
      <Link className="underline" href={`/${locale}/approvals/${approvalRequestId}`}>
        {t('pending.link')}
      </Link>
    </Banner>
  );
}
