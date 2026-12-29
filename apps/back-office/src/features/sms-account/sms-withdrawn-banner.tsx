'use client';
// ADR-434, décision du porteur du 28/12/2026 : avertir l'administrateur dont le compte SMS est retiré. L'API n'a pas
// de champ « retiré » : réglage fermé (lecture du compte en `403`) ET un secret qu'il a lui-même saisi, visible dans
// SON journal d'audit (les écritures de la plateforme vont sur la sienne). Lecture en échec : aucun avertissement.
import { useQuery } from '@tanstack/react-query';
import { Banner } from '@/components/ui/banner';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { SMS_ACCOUNT_MESSAGES } from './messages';

/**
 * À appeler là où la lecture du compte est montée, pas après son échec : un nouvel abonné relance une requête en
 * échec, et un écran qui attend cette requête tournerait sans fin.
 */
export function useSmsAccountWithdrawn(): boolean {
  const { roles, operatorId } = useStaff();
  const admin = roles.has('OPERATOR_ADMIN');
  // Même clé que l'écran du compte : une seule lecture.
  const account = useQuery({
    queryKey: ['getOperatorSmsAccount', operatorId],
    queryFn: () =>
      bffGet<Ok<'getOperatorSmsAccount'>>('getOperatorSmsAccount', { operator_id: operatorId }),
    enabled: admin,
  });
  const closed = admin && account.error instanceof ApiFailure && account.error.code === 'FORBIDDEN';
  const history = useQuery({
    queryKey: ['listAuditEvents', 'own-sms-secret', operatorId],
    queryFn: () =>
      bffGet<Ok<'listAuditEvents'>>('listAuditEvents', {
        action: 'OPERATOR_SMS_ACCOUNT_UPDATED',
        object_type: 'operator_sms_account',
        object_id: operatorId,
        limit: 100,
      }),
    enabled: closed,
  });
  if (!closed) return false;
  return (history.data?.data ?? []).some(
    (e) => (e.after as { changed?: { secret?: string } } | null)?.changed?.secret === 'changed',
  );
}

export function SmsWithdrawnNotice({ className }: { className?: string }) {
  const t = useT(SMS_ACCOUNT_MESSAGES);
  return (
    <Banner tone="warn" className={className}>
      {t('withdrawn')}
    </Banner>
  );
}

/** Le bandeau de l'accueil : rien tant que le compte n'est pas connu comme retiré. */
export function SmsWithdrawnBanner({ className }: { className?: string }) {
  return useSmsAccountWithdrawn() ? <SmsWithdrawnNotice className={className} /> : null;
}
