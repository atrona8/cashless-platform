'use client';
// ORG-07 : modifier la fiche d'un commerçant (`updateMerchant`, `OPERATOR_ADMIN` et `ORGANIZER_ADMIN`).
import { useQueryClient } from '@tanstack/react-query';
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { MERCHANT_MESSAGES } from './messages';
import { PartyEditDialog } from './party-edit-dialog';

export function EditMerchantDialog({
  merchant,
  onClose,
}: {
  merchant: Ok<'getMerchant'>;
  onClose: () => void;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const qc = useQueryClient();
  const reload = (): void => void qc.invalidateQueries({ queryKey: ['getMerchant'] });
  return (
    <PartyEditDialog
      title={t('merchant.edit.title')}
      current={merchant}
      send={(patch, idempotencyKey) =>
        bffPost(
          'updateMerchant',
          { operator_id: merchant.operator_id, merchant_id: merchant.merchant_id },
          patch,
          { idempotencyKey },
        )
      }
      onConflict={reload}
      onDone={(changed) => {
        if (changed) {
          reload();
          void qc.invalidateQueries({ queryKey: ['listMerchants'] });
        }
        onClose();
      }}
      onClose={onClose}
    />
  );
}
