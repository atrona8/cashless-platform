// Règle de frais appliquée ou refusée (FR-007 ; SPECIFICATION §5.6, AL-051). Une seule fonction
// pour les deux services (prestataire, redevance de la plateforme) et la demande à deux
// `FEE_RULE_CHANGE`. La liste vient de ce que le moteur applique
// (`configuration/sql-config-resolver.ts` et les constructeurs) : toute autre combinaison ne
// produirait aucune ligne. Les règles déjà enregistrées restent lisibles ; rien ici ne les relit.
import type { TxClient } from '../../db/tenant-tx';
import { unprocessable, type FeeRuleInput } from '../platform/platform.dto';

interface Applied {
  /** `undefined` : le moteur ne lit ni compte débité ni compte crédité (configuration PSP). */
  payer?: string;
  beneficiary?: string;
  bases: readonly FeeRuleInput['basis'][];
  trigger: FeeRuleInput['trigger'];
}

/** `null` : rien ne prélève les règles de la portée, aucune n'est acceptée. */
export const APPLIED_FEE_RULES: Readonly<Record<FeeRuleInput['scope_type'], Applied | null>> = {
  PLATFORM_CONTRACT: {
    payer: 'OPE_REDEV',
    beneficiary: 'PLT_REDEV',
    bases: ['FEE_AMOUNT'],
    trigger: 'CLOSING',
  },
  OPERATOR_CONTRACT: {
    payer: 'ORG_FPREST',
    beneficiary: 'OPE_FRAIS',
    bases: ['TOPUP_AMOUNT', 'PER_MEDIA'],
    trigger: 'CLOSING',
  },
  // Frais d'activation, pris sur le premier crédit payé du rattachement (ADR-441).
  EVENT: {
    payer: 'WALLET_PAID',
    beneficiary: 'ORG_FFEST',
    bases: ['PER_MEDIA'],
    trigger: 'REALTIME',
  },
  PARTICIPATION: {
    payer: 'MERCHANT',
    beneficiary: 'ORG_COM',
    bases: ['SALE_AMOUNT'],
    trigger: 'REALTIME',
  },
  PSP_CONFIGURATION: { bases: ['TOPUP_AMOUNT'], trigger: 'REALTIME' },
};

/** 422 si le système n'appliquerait pas la règle. La taxe nommée est contrôlée à part (en base). */
export function assertFeeRuleApplied(input: FeeRuleInput): void {
  const applied = APPLIED_FEE_RULES[input.scope_type];
  const refuse = (why: string) =>
    unprocessable(`Règle de frais non appliquée par le système, donc refusée : ${why}.`);
  if (applied === null)
    throw refuse(`aucune règle de la portée ${input.scope_type} n'est prélevée pour l'instant`);
  if (!applied.bases.includes(input.basis))
    throw refuse(
      `la portée ${input.scope_type} n'applique que l'assiette ${applied.bases.join(' ou ')}`,
    );
  if (
    (applied.payer !== undefined && input.payer_purpose !== applied.payer) ||
    (applied.beneficiary !== undefined && input.beneficiary_purpose !== applied.beneficiary)
  )
    throw refuse(
      `la portée ${input.scope_type} débite ${applied.payer} et crédite ${applied.beneficiary}`,
    );
  if (input.trigger !== applied.trigger)
    throw refuse(`la portée ${input.scope_type} ne connaît que le déclencheur ${applied.trigger}`);
  if (!input.tax_inclusive)
    throw refuse('les frais sont toujours calculés taxe comprise (tax_inclusive = true)');
  if (input.basis === 'PER_MEDIA' && input.rate_bps !== 0)
    throw refuse("un frais par support n'a pas de taux (rate_bps = 0), seulement un montant fixe");
  // Un montant nul ou borné ne serait pas le montant fixe annoncé au festivalier.
  if (
    input.scope_type === 'EVENT' &&
    (BigInt(input.fixed_amount) <= 0n || input.min_amount !== null || input.max_amount !== null)
  )
    throw refuse(
      "les frais d'activation sont un montant fixe positif, sans minimum ni plafond propres",
    );
}

/**
 * Code de la taxe que le moteur applique à partir des taxes du profil (colonne `rules`) : la seule,
 * sinon `VAT` (même lecture que `sql-config-resolver.ts`).
 */
export const APPLIED_TAX_CODE_SQL = `(SELECT CASE WHEN count(*) = 1 THEN min(k) ELSE 'VAT' END
    FROM jsonb_object_keys(coalesce(rules->'taxes', '{}'::jsonb)) AS k)`;

/**
 * Verrou d'une configuration de frais (une portée et son objet), pris avant tout contrôle d'une
 * écriture et tenu jusqu'à la fin de la transaction : deux écritures simultanées se suivent, la
 * seconde voit la première. Ordre commun à toutes les voies : ligne d'idempotence ou demande
 * d'approbation, puis ce verrou, puis la chaîne d'audit (prise par l'écriture d'audit).
 */
export async function lockFeeScope(
  client: TxClient,
  scopeType: string,
  scopeId: string,
): Promise<void> {
  await client.query(
    `SELECT pg_advisory_xact_lock(hashtextextended('fee-rule:' || $1::text || ':' || $2::text, 0))`,
    [scopeType, scopeId],
  );
}
