import { AuditScreen } from '@/features/audit/audit-screen';
import { OperatorAuditReader } from '@/features/operator-audit/operator-audit-reader';

// COM-06 : la lecture croisée du journal d'un prestataire (plateforme) se pose dans l'écran ; elle se masque d'elle-même
// sans le droit.
export default function AuditPage() {
  return <AuditScreen extra={<OperatorAuditReader />} />;
}
