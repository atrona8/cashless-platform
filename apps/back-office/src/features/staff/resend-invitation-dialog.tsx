'use client';
// UX-012 : renvoi du lien d'invitation (`sendUserInvitation`, ADR-360), à l'adresse du compte.
import { useState } from 'react';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { bffPost } from '@/lib/api/bff-client';
import { useT } from '@/lib/i18n';
import { STAFF_MESSAGES } from './messages';

export function ResendInvitationDialog({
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
  const [sent, setSent] = useState(false);
  return (
    <>
      {sent ? (
        <Banner tone="success" className="mt-3">
          {t('invite.resent', { name: userName })}
        </Banner>
      ) : (
        <WriteDialog<unknown>
          title={t('invite.resend.title')}
          summary={t('invite.resend.summary', { name: userName })}
          confirmLabel={t('invite.resend.confirm')}
          run={(idempotencyKey) =>
            bffPost('sendUserInvitation', { operator_id: operatorId, user_id: userId }, undefined, {
              idempotencyKey,
            })
          }
          onDone={() => setSent(true)}
          onClose={onClose}
        />
      )}
    </>
  );
}
