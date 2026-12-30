'use client';
// ADR-477 : demande à deux dont le motif est la seule saisie (perte groupée, annulation d'une perte). Le serveur
// calcule le reste ; `WriteDialog` porte le double envoi, la réauthentification et le focus.
import type { ReactNode } from 'react';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { localFailure } from './local-failure';
import { checkReason, REASON_MAX } from './loss-input';
import { financeMessages } from './messages';

type Accepted = Ok<'requestOtherPaymentGroupLoss'>;

const BY_STATUS: Record<number, string> = {
  403: 'forbidden',
  404: 'notFound',
  409: 'conflict',
  422: 'unprocessable',
};

export function ReasonRequestDialog({
  title,
  summary,
  errorPrefix,
  send,
  onClose,
  onConflict,
  onDone,
}: {
  title: string;
  summary: ReactNode;
  /** Préfixe des phrases de refus propres à la demande. */
  errorPrefix: 'loss.group.err' | 'losses.err';
  send: (reason: string, idempotencyKey: string) => Promise<Accepted>;
  onClose: () => void;
  /** Refus `409` : la liste affichée n'est plus à jour. */
  onConflict: () => void;
  onDone: (approvalRequestId: string) => void;
}) {
  const t = useT(financeMessages);
  return (
    <WriteDialog<Accepted>
      title={title}
      summary={summary}
      reason={{ label: t('loss.reason'), required: true, maxLength: REASON_MAX }}
      confirmLabel={t('loss.send')}
      describeFailure={(f) => {
        // Premier envoi encore en traitement : phrase commune, pas un refus.
        const key = f.code === 'IDEMPOTENCY_KEY_IN_PROGRESS' ? undefined : BY_STATUS[f.status];
        return key ? t(`${errorPrefix}.${key}`) : undefined;
      }}
      run={async (idempotencyKey, reason) => {
        const invalid = checkReason(reason);
        if (invalid) throw localFailure(422, t(`loss.invalid.${invalid}`)); // aucun appel
        try {
          return await send(reason, idempotencyKey);
        } catch (err) {
          if (err instanceof ApiFailure && err.status === 409) onConflict();
          throw err;
        }
      }}
      onClose={onClose}
      onDone={(r) => onDone(r.approval_request_id)}
    />
  );
}
