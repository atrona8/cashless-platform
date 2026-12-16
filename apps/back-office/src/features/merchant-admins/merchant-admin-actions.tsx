'use client';
// MCH-08 : actions d'une ligne, « Renvoyer l'invitation » et « Retirer ». Les boutons suivent `can_resend_invitation`
// et `can_remove` (calculés par l'API) et `operation-roles.ts` ; l'écran ne recopie aucune règle de droit.
// `404` (toute cause) : « Administrateur introuvable », la liste est relue ; `409` : la liste est relue et le
// dialogue reste lisible.
import { useState } from 'react';
import { WriteDialog } from '@/components/write-dialog';
import { Button } from '@/components/ui/button';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { MERCHANT_ADMINS_MESSAGES } from './messages';

export type MerchantAdminRow = Ok<'listMerchantAdmins'>['data'][number];
type Action = 'resend' | 'remove';

export function MerchantAdminActions({
  merchantId,
  row,
  onChanged,
  onGone,
  onDone,
}: {
  merchantId: string;
  row: MerchantAdminRow;
  /** Liste à relire (succès ou `409`). */
  onChanged: () => void;
  /** `404` : l'administrateur n'existe plus pour ce commerçant. */
  onGone: () => void;
  /** Confirmation affichée par l'écran après un succès. */
  onDone: (message: string) => void;
}) {
  const t = useT(MERCHANT_ADMINS_MESSAGES);
  const { can } = useStaff();
  const [open, setOpen] = useState<Action | null>(null);
  const showResend = row.can_resend_invitation && can('resendMerchantAdminInvitation');
  const showRemove = row.can_remove && can('removeMerchantAdmin');
  if (!showResend && !showRemove) return null;
  const params = { merchant_id: merchantId, assignment_id: row.assignment_id };
  const op =
    (name: 'resendMerchantAdminInvitation' | 'removeMerchantAdmin') =>
    async (idempotencyKey: string) => {
      try {
        return await bffPost<unknown>(name, params, undefined, { idempotencyKey });
      } catch (error) {
        if (error instanceof ApiFailure && error.status === 404) {
          setOpen(null);
          onGone();
        } else if (error instanceof ApiFailure && error.status === 409) onChanged();
        throw error;
      }
    };
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {showResend ? (
        <Button
          type="button"
          variant="secondary"
          aria-label={t('resend.button.for', { name: row.display_name })}
          onClick={() => setOpen('resend')}
        >
          {t('resend.button')}
        </Button>
      ) : null}
      {showRemove ? (
        <Button
          type="button"
          variant="secondary"
          aria-label={t('remove.button.for', { name: row.display_name })}
          onClick={() => setOpen('remove')}
        >
          {t('remove.button')}
        </Button>
      ) : null}
      {open === 'resend' ? (
        <WriteDialog<unknown>
          title={t('resend.title')}
          summary={t('resend.summary', { name: row.display_name })}
          confirmLabel={t('resend.confirm')}
          run={op('resendMerchantAdminInvitation')}
          onDone={() => {
            setOpen(null);
            onDone(t('resend.done', { name: row.display_name }));
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === 'remove' ? (
        <WriteDialog<unknown>
          title={t('remove.title')}
          summary={t('remove.summary', { name: row.display_name })}
          confirmLabel={t('remove.confirm')}
          destructive
          run={op('removeMerchantAdmin')}
          onDone={() => {
            setOpen(null);
            onChanged();
            onDone(t('remove.done', { name: row.display_name }));
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}
