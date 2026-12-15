'use client';
// UX-045 : désactivation d'un compte (`disableUser`), définitive. L'API juge : un ORGANIZER_ADMIN ne désactive que
// son propre personnel (ADR-359).
import { useQueryClient } from '@tanstack/react-query';
import { WriteDialog } from '@/components/write-dialog';
import { bffPost } from '@/lib/api/bff-client';
import { useT } from '@/lib/i18n';
import { STAFF_MESSAGES } from './messages';

export function DisableUserDialog({
  operatorId,
  userId,
  userName,
  onClose,
}: {
  operatorId: string;
  userId: string;
  userName: string;
  onClose: () => void;
}) {
  const t = useT(STAFF_MESSAGES);
  const qc = useQueryClient();
  return (
    <WriteDialog<unknown>
      title={t('disable.title')}
      summary={t('disable.summary', { name: userName })}
      destructive
      confirmLabel={t('disable.confirm')}
      run={(idempotencyKey) =>
        bffPost('disableUser', { operator_id: operatorId, user_id: userId }, undefined, {
          idempotencyKey,
        })
      }
      onDone={() => {
        void qc.invalidateQueries({ queryKey: ['listUsers'] });
        void qc.invalidateQueries({ queryKey: ['bounded', 'listUsers'] });
        onClose();
      }}
      onClose={onClose}
    />
  );
}
