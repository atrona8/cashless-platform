'use client';
// UX-051 : demande d'annulation d'une vente au back-office (`reversePayment`, action à deux `SALE_REVERSAL`, SPEC 2.0
// §3.4). Rien n'est écrit au grand livre avant l'approbation par une seconde personne ; l'API juge des droits.
import Link from 'next/link';
import { useState } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { WriteDialog } from '@/components/write-dialog';
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { salesMessages } from './messages';

const REASONS = [
  'INPUT_ERROR',
  'CUSTOMER_CANCELLED',
  'PRODUCT_UNAVAILABLE',
  'DUPLICATE',
  'OTHER',
] as const;

export function SaleCancellation({ transactionId }: { transactionId: string }) {
  const t = useT(salesMessages);
  const locale = useLocale();
  const { can } = useStaff();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  if (!can('reversePayment')) return null;
  if (sent)
    return (
      <Banner tone="success" role="status" className="mb-6">
        <p className="text-sm">{t('cancel.sent')}</p>
        <Link className="text-sm underline" href={`/${locale}/approvals/${sent}`}>
          {t('cancel.view')}
        </Link>
      </Banner>
    );
  return (
    <div className="mb-6">
      <Button type="button" variant="ghost" onClick={() => setOpen(true)}>
        {t('cancel.button')}
      </Button>
      {open ? (
        <CancellationDialog
          transactionId={transactionId}
          onSent={(id) => {
            setSent(id);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

function CancellationDialog({
  transactionId,
  onSent,
  onClose,
}: {
  transactionId: string;
  onSent: (approvalRequestId: string) => void;
  onClose: () => void;
}) {
  const t = useT(salesMessages);
  const [reason, setReason] = useState('');
  // Exigé par le contrat ; figé à l'ouverture pour qu'un nouvel essai envoie le même corps sous la même clé.
  const [occurredAt] = useState(() => new Date().toISOString());
  return (
    <WriteDialog<Ok<'approveApprovalRequest'> | { approval_request_id: string }>
      title={t('cancel.title')}
      summary={
        <>
          <p className="mb-3">{t('cancel.summary')}</p>
          <Label htmlFor="cancel-reason">{t('cancel.reason')}</Label>
          <select
            id="cancel-reason"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm text-ink"
          >
            <option value="">{t('cancel.reason.choose')}</option>
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {t(`cancel.reason.${r}`)}
              </option>
            ))}
          </select>
        </>
      }
      reason={{ label: t('cancel.comment'), required: false, maxLength: 500, pointer: '/comment' }}
      confirmLabel={t('cancel.send')}
      run={(idempotencyKey, comment) =>
        bffPost(
          'reversePayment',
          { transaction_id: transactionId },
          { reason, ...(comment ? { comment } : {}), occurred_at: occurredAt },
          { idempotencyKey },
        )
      }
      onDone={(r) => onSent((r as { approval_request_id: string }).approval_request_id)}
      onClose={onClose}
    />
  );
}
