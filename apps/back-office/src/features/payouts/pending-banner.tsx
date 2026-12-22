'use client';
import Link from 'next/link';
import { Banner } from '@/components/ui/banner';
import { Money } from '@/components/money';
import { useLocale, useT } from '@/lib/i18n';
import { payoutsMessages } from './messages';
import { PayeeLabel } from './payee-label';

export interface PendingBatch {
  approvalId: string;
  lines: Array<{ beneficiary: string; amount: number; currency: string; legal?: true }>;
}

/** Lecture des lignes figées dans la demande rendue (jamais recalculées, ni sommées). */
export function batchFromRequest(r: {
  approval_request_id: string;
  payload?: Record<string, unknown>;
}): PendingBatch {
  const raw = r.payload?.lines;
  const lines = Array.isArray(raw)
    ? raw.flatMap((l: unknown) => {
        const o = l as Record<string, unknown>;
        if (typeof o?.amount !== 'number' || typeof o.currency !== 'string') return [];
        const { amount, currency, beneficiary_party_id: id } = o;
        // La charge du compte légal porte l'identifiant du prestataire : sa nature se lit d'abord.
        if (o.beneficiary_kind === 'LEGAL') {
          return [
            {
              beneficiary: typeof id === 'string' ? id : '',
              amount,
              currency,
              legal: true as const,
            },
          ];
        }
        return typeof id === 'string' ? [{ beneficiary: id, amount, currency }] : [];
      })
    : [];
  return { approvalId: String(r.approval_request_id), lines };
}

/** `202` : demande créée, rien n'est payé. Bandeau or avec lien vers la demande. */
export function PendingBatchBanner({
  batch,
  kinds,
}: {
  batch: PendingBatch;
  /** Type du bénéficiaire par identifiant (droits de l'onglet) ; absent : 8 caractères. */
  kinds?: ReadonlyMap<string, string>;
}) {
  const t = useT(payoutsMessages);
  const locale = useLocale();
  return (
    <Banner tone="gold" role="status">
      <p>
        {t('pending.text')}{' '}
        <Link className="underline" href={`/${locale}/approvals/${batch.approvalId}`}>
          {t('pending.link')}
        </Link>
      </p>
      {batch.lines.length > 0 ? (
        <ul className="mt-1 list-disc pl-5 text-sm">
          {batch.lines.map((l, i) => (
            <li key={`${l.beneficiary}:${i}`}>
              <PayeeLabel kind={l.legal ? 'LEGAL' : kinds?.get(l.beneficiary)} id={l.beneficiary} />{' '}
              : <Money minor={l.amount} currency={l.currency} />
            </li>
          ))}
        </ul>
      ) : null}
    </Banner>
  );
}
