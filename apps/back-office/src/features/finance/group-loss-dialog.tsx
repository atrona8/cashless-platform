'use client';
// ADR-477 : perte groupée des achats restants d'une caisse, pour un moyen. Montant et nombre sont ceux du serveur :
// affichés, jamais saisis ni envoyés.
import { Money } from '@/components/money';
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import type { Gap } from './loss-request-panel';
import { financeMessages } from './messages';
import { ReasonRequestDialog } from './reason-request-dialog';

export function GroupLossDialog({
  gap,
  currency,
  ...handlers
}: {
  gap: Gap;
  currency: string;
  onClose: () => void;
  onConflict: () => void;
  onDone: (approvalRequestId: string) => void;
}) {
  const t = useT(financeMessages);
  const rows: [string, React.ReactNode][] = [
    [t('loss.group.method'), t(`otherMethod.${gap.other_method}`)],
    [t('gaps.session'), gap.cash_session_id?.slice(0, 8)],
    [t('loss.group.count'), gap.remaining_count ?? '—'],
    [
      t('gaps.amount'),
      gap.loss_max_amount === undefined ? (
        '—'
      ) : (
        <Money minor={gap.loss_max_amount} currency={currency} />
      ),
    ],
  ];
  return (
    <ReasonRequestDialog
      {...handlers}
      title={t('loss.group.button')}
      errorPrefix="loss.group.err"
      summary={
        <>
          <p className="mb-2">{t('loss.group.help')}</p>
          <dl className="space-y-1">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-wrap gap-x-2">
                <dt className="font-semibold">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      }
      send={(reason, idempotencyKey) =>
        bffPost<Ok<'requestOtherPaymentGroupLoss'>>(
          'requestOtherPaymentGroupLoss',
          { ledger_id: gap.ledger_id },
          {
            cash_session_id: gap.cash_session_id,
            other_method: gap.other_method,
            reason,
          },
          { idempotencyKey },
        )
      }
    />
  );
}
