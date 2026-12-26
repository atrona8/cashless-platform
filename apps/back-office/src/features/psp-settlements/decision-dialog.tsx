'use client';
// PLT-13 : approbation ou refus d'un virement depuis son écran (`approveApprovalRequest`). Le montant est répété
// dans le titre, le résumé et le bouton. L'API reste seule juge (auteur, rôle, échéance, connexion récente).
import { WriteDialog } from '@/components/write-dialog';
import { NOTE_MAX, NOTE_POINTER, useDecision } from '@/features/approvals/use-decision';
import type { DecisionOutcome } from '@/features/approvals/use-decision';
import { useT } from '@/lib/i18n';
import { PSP_SETTLEMENT_MESSAGES } from './messages';

export function DecisionDialog({
  approvalRequestId,
  mode,
  vars,
  onDone,
  onClose,
}: {
  approvalRequestId: string;
  mode: 'approve' | 'reject';
  vars: { amount: string; psp: string; reference: string };
  onDone: (outcome: DecisionOutcome) => void;
  onClose: () => void;
}) {
  const t = useT(PSP_SETTLEMENT_MESSAGES);
  const { approve, reject, settle } = useDecision(approvalRequestId);
  const rejecting = mode === 'reject';
  return (
    <WriteDialog<DecisionOutcome>
      title={t(`${mode}.title`, vars)}
      summary={<p>{t(`${mode}.summary`, vars)}</p>}
      reason={{
        label: t(rejecting ? 'note.required' : 'note.optional'),
        required: rejecting,
        maxLength: NOTE_MAX,
        pointer: NOTE_POINTER,
      }}
      destructive={rejecting}
      confirmLabel={t(`${mode}.confirm`, vars)}
      run={rejecting ? reject : approve}
      onDone={(outcome) => {
        settle(outcome);
        onDone(outcome);
      }}
      onClose={onClose}
    />
  );
}
