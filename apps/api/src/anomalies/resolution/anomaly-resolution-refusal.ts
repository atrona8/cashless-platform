// Refus de la base (migration 0154) → problèmes du contrat, avec un motif lisible ; aucun code
// nouveau. Seuls le SQLSTATE et le nom de contrainte sont lus, jamais le texte du message.
import { ProblemException } from '../../errors/problem';
import { isSqlError } from '../../errors/sqlstate-map';

/** Contrainte nommée par 0154 quand le montant dépasse le plafond par règlement (ADR-433). */
export const SETTLEMENT_CAP_CONSTRAINT = 'anomaly_settlement_cap';

export const isSettlementCap = (error: unknown): boolean =>
  isSqlError(error) && error.constraint === SETTLEMENT_CAP_CONSTRAINT;

export function refusal(error: unknown): unknown {
  if (!isSqlError(error)) return error;
  if (isSettlementCap(error))
    return new ProblemException('VALIDATION_FAILED', {
      status: 422,
      // L'API ne lit pas le réglage : aucun montant annoncé.
      detail:
        'Montant au-dessus du plafond par règlement de la plateforme, ou aucun plafond pour ' +
        'cette devise : l’anomalie reste ouverte. Seul l’exploitant de la plateforme peut ' +
        'régler ce plafond.',
      extensions: { reason: 'ANOMALY_SETTLEMENT_CAP' },
    });
  switch (error.code) {
    case 'CL001':
      return new ProblemException('VALIDATION_FAILED', {
        status: 422,
        detail:
          'Cette anomalie ne peut pas être résolue en l’état : données de l’opération ' +
          'incomplètes, statut de l’événement ou montant différent de celui enregistré.',
      });
    case 'CL003':
      return new ProblemException('LEDGER_LOCKED', { detail: 'Grand livre verrouillé.' });
    case 'CL066':
      return new ProblemException('NOT_FOUND');
    case 'CL068':
      return new ProblemException('CONFLICT_STATE', { detail: 'Anomalie déjà traitée.' });
    default:
      return error;
  }
}
