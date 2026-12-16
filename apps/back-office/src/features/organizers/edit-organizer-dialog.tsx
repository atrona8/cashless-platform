'use client';
// OPE-04 : modifier la fiche d'un organisateur (`updateOrganizer`, `OPERATOR_ADMIN`).
import { useQueryClient } from '@tanstack/react-query';
import { PartyEditDialog } from '@/features/merchants/party-edit-dialog';
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { ORGANIZER_MESSAGES } from './messages';

export function EditOrganizerDialog({
  organizer,
  onClose,
}: {
  organizer: Ok<'getOrganizer'>;
  onClose: () => void;
}) {
  const t = useT(ORGANIZER_MESSAGES);
  const qc = useQueryClient();
  const reload = (): void => void qc.invalidateQueries({ queryKey: ['getOrganizer'] });
  return (
    <PartyEditDialog
      title={t('edit.title')}
      current={organizer}
      send={(patch, idempotencyKey) =>
        bffPost(
          'updateOrganizer',
          { operator_id: organizer.operator_id, organizer_id: organizer.organizer_id },
          patch,
          { idempotencyKey },
        )
      }
      onConflict={reload}
      onDone={(changed) => {
        if (changed) {
          reload();
          void qc.invalidateQueries({ queryKey: ['listOrganizers'] });
        }
        onClose();
      }}
      onClose={onClose}
    />
  );
}
