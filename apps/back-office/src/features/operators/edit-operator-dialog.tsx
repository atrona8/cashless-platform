'use client';
// PLT-03 : modifier la fiche d'un prestataire (`updateOperator`, `PLATFORM_ADMIN`).
import { useQueryClient } from '@tanstack/react-query';
import { PartyEditDialog } from '@/features/merchants/party-edit-dialog';
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { OPERATOR_MESSAGES } from './messages';

export function EditOperatorDialog({
  operator,
  onClose,
}: {
  operator: Ok<'getOperator'>;
  onClose: () => void;
}) {
  const t = useT(OPERATOR_MESSAGES);
  const qc = useQueryClient();
  const reload = (): void => void qc.invalidateQueries({ queryKey: ['getOperator'] });
  return (
    <PartyEditDialog
      title={t('edit.title')}
      current={operator}
      send={(patch, idempotencyKey) =>
        bffPost('updateOperator', { operator_id: operator.operator_id }, patch, { idempotencyKey })
      }
      onConflict={reload}
      onDone={(changed) => {
        if (changed) {
          reload();
          void qc.invalidateQueries({ queryKey: ['listOperators'] });
        }
        onClose();
      }}
      onClose={onClose}
    />
  );
}
