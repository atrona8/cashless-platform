// Ce que montre une résolution (contrat `AnomalyResolution`) : qui supporte le montant. Le montant et
// la partie débitée viennent de la base (`anomaly_resolution_plan`, `anomaly_resolution`).
import type { ResolutionForm, ResolutionPlan } from '../../offline/anomalies/anomaly-resolution';

export interface ResolutionDebit {
  party: 'WALLET' | ResolutionPlan['debitedParty'];
  amount: number;
}

/**
 * Vente tardive : la part du portefeuille est toujours dite, même nulle (portefeuille bloqué : 0
 * pris au festivalier). Perte au commerçant : close sans écriture, aucune partie débitée.
 */
export function debitsOf(
  form: ResolutionForm,
  debitedParty: ResolutionPlan['debitedParty'],
  amount: bigint,
  walletDebit: bigint,
): ResolutionDebit[] {
  if (form === 'INDEMNITY' && debitedParty === 'MERCHANT') return [];
  if (form !== 'LATE_SALE') return [{ party: debitedParty, amount: Number(amount) }];
  const rest = amount - walletDebit;
  return [
    { party: 'WALLET', amount: Number(walletDebit) },
    ...(rest > 0n ? [{ party: debitedParty, amount: Number(rest) }] : []),
  ];
}
