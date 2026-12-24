'use client';
import { ObjectLabel } from '@/components/object-label';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { useT } from '@/lib/i18n';
import { payoutsMessages } from './messages';

/** Nom du bénéficiaire selon son type (lu dans les droits) ; type inconnu : 8 caractères, jamais l'UUID entier. */
export function PayeeLabel({ kind, id }: { kind: string | undefined; id: string }) {
  const tg = useT(COHERENCE_MESSAGES);
  if (kind === 'LEGAL') return <LegalLabel />;
  if (kind === 'PLATFORM') return <span title={id}>{tg('party.PLATFORM')}</span>;
  if (kind === undefined) return <span title={id}>{id.slice(0, 8)}</span>;
  return <PartyLabel kind={kind} id={id} />;
}

export function PartyLabel({ kind, id }: { kind: string; id: string }) {
  const tg = useT(COHERENCE_MESSAGES);
  if (kind === 'ORGANIZER') return <ObjectLabel type="organizer" id={id} />;
  if (kind === 'OPERATOR') return <ObjectLabel type="operator" id={id} />;
  if (kind === 'MERCHANT') return <ObjectLabel type="merchant" id={id} />;
  if (kind === 'PLATFORM') return <span title={id}>{tg('party.PLATFORM')}</span>;
  return <span title={id}>{id.slice(0, 8)}</span>;
}

/** Compte prévu par la loi : sans titulaire (son identifiant technique est celui du prestataire). */
export function LegalLabel() {
  const t = useT(payoutsMessages);
  return <span>{t('beneficiary.LEGAL')}</span>;
}
