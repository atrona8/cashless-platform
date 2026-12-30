// C-002 : le contrat de la mission 9b n'ajoute que ce que `contract-additions.md` liste, validé
// par le porteur le 17/11/2026, et ne modifie rien d'existant. Base : contrat de la fin de la 9a.
import { withoutAuditAu1 } from './audit-au1-strip';
import { withoutAuditAuMerchantAdmins } from './audit-au-merchant-admins-strip';
import { withoutMission14o } from './mission-14o-strip';
import { withoutMissionAl } from './mission-al-strip';
import { withoutMissionRe } from './mission-re-strip';
import { withoutMissionMu } from './mission-mu-strip';
import { withoutMissionRs } from './mission-rs-strip';
import { withoutAuditAuKcSync } from './audit-au-kc-sync-strip';
import { withoutAuditAuVendors } from './audit-au-vendors-strip';
import { withoutAuditAu3 } from './audit-au3-strip';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { withoutMission14f } from './mission-14f-strip';
import { withoutMission14h } from './mission-14h-strip';
import { withoutMission14i } from './mission-14i-strip';
import { withoutMission14k } from './mission-14k-strip';
import { withoutMission14m } from './mission-14m-strip';
import { withoutMissionW } from './mission-w-strip';
import { withoutStaffAccounts } from './staff-accounts-strip';
import { join } from 'node:path';
import { parse } from 'yaml';
import { withoutContractStep1 } from './gateway-v2-strip';

/** Fin de la 9a (fusion de la PR #17) : base de comparaison de la mission. */
const BASE_COMMIT = 'b537c16d';
const CONTRACT = 'packages/contracts/openapi.yaml';
const ROOT = join(__dirname, '../../../../..');
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

function loadBase(): Obj {
  let text: string;
  try {
    text = execFileSync('git', ['show', `${BASE_COMMIT}:${CONTRACT}`], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    throw new Error(
      `Contrat de base introuvable (git show ${BASE_COMMIT}:${CONTRACT}) : ` +
        'le checkout doit avoir ' +
        `l'historique de la 9a. ${String(error)}`,
    );
  }
  return parse(text) as Obj;
}

const base = loadBase();
// Étape 1 du contrat 2.0 (ADR-277, ADR-305) et mission 14f (C-001) : leurs ajouts sont retirés ici, gardés par
// `contract-step1-2.0.spec.ts` et `mission-14f-strip.ts` (la 14f d'abord : ses codes sont en fin de liste).
const next = withoutContractStep1(
  withoutMission14f(
    withoutMission14h(
      withoutMission14i(
        withoutMission14k(
          withoutMission14m(
            withoutMissionW(
              withoutStaffAccounts(
                withoutAuditAu3(
                  withoutAuditAu1(
                    withoutAuditAuMerchantAdmins(
                      withoutAuditAuVendors(
                        withoutAuditAuKcSync(
                          withoutMission14o(
                            withoutMissionRs(
                              withoutMissionMu(
                                withoutMissionAl(
                                  withoutMissionRe(
                                    parse(readFileSync(join(ROOT, CONTRACT), 'utf8')),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ) as Obj,
              ) as never,
            ) as never,
          ),
        ),
      ),
    ),
  ),
) as Obj;

const ADDED_OPERATIONS = [
  'listEventClosingSteps',
  'previewEventClosingStep',
  'executeEventClosingStep',
  'getEventRemainingBalances',
  'listPayoutEntitlements',
  'requestPayoutBatch',
  'listPayouts',
  'exportPayoutBatch',
  'confirmPayout',
  'importAccountStatement',
  'listStatementLines',
  'matchStatementLine',
  'getLedgerReconciliation',
  // Mission B (retrait des remboursements, ADR-307) : `postLateAdjustment` et `createRefundRequest` sont retirés
  // du contrat, donc de cette liste (20 -> 18 opérations).
  'getPartyStatement',
  'getMyWalletStatement',
  'listAccountMappings',
  'createAccountMappingVersion',
  'exportAccounting',
];
const ADDED_SCHEMAS = [
  'ClosingStep',
  'ClosingStepState',
  'ClosingStepPreview',
  'ClosingStepResult',
  'RemainingBalances',
  'PayoutEntitlement',
  'PayoutBatchRequest',
  'PayoutLine',
  'Payout',
  'PayoutConfirm',
  'StatementImportResult',
  'StatementLine',
  'StatementLineMatch',
  'AccountReconciliation',
  // Mission B (ADR-307) : `LateAdjustmentRequest` et `RefundRequestBackofficeCreate` sont retirés du contrat
  // (19 -> 17 schémas).
  'PartyStatement',
  'AccountMapping',
  'AccountMappingVersion',
];
const ADDED_PATHS = [
  '/operators/{operator_id}/events/{event_id}/closing-steps',
  '/operators/{operator_id}/events/{event_id}/closing-steps/{step}/preview',
  '/operators/{operator_id}/events/{event_id}/closing-steps/{step}',
  '/operators/{operator_id}/events/{event_id}/remaining-balances',
  '/ledgers/{ledger_id}/payout-entitlements',
  '/ledgers/{ledger_id}/payout-batches/approval-requests',
  '/ledgers/{ledger_id}/payouts',
  '/ledgers/{ledger_id}/payout-batches/{approval_request_id}/export',
  '/payouts/{payout_id}/confirm',
  '/ledgers/{ledger_id}/accounts/{account_id}/statements',
  '/ledgers/{ledger_id}/statement-lines',
  '/statement-lines/{statement_line_id}/match',
  '/ledgers/{ledger_id}/reconciliation',
  // Mission B (ADR-307) : `/ledgers/{ledger_id}/late-adjustments` est retiré du contrat (18 -> 17 chemins).
  '/operators/{operator_id}/events/{event_id}/statements/{party_kind}',
  '/me/wallets/{wallet_id}/statement',
  '/operators/{operator_id}/account-mappings',
  '/operators/{operator_id}/accounting-exports',
];
// Mission B (ADR-307) : `REFUND_DEADLINE_REACHED` est retirée de la description (3 -> 2 codes ajoutés).
const ADDED_CONDITION_CODES = ['NO_OPEN_CASH_SESSION', 'CLOSING_STEPS_DONE'];
// Texte de la puce tel que l'analyseur YAML le rend (indentation du bloc retirée).
const PROBLEM_BULLET =
  "- `PAYOUT_EXCEEDS_ENTITLEMENT` (409, `CL055`) : montant d'un versement supérieur au droit net " +
  'disponible du\n' +
  '  bénéficiaire, versements en cours déduits (mission 9b).\n';

/**
 * Mission serveur-app-festivalier (10a), décision du porteur du 20/11/2026, ADR-225 : trois ajouts rétrocompatibles
 * au contrat, inscrits dans `contract-baseline.json`. Ce sont les SEULS écarts admis, par chemin exact ; chacun est
 * vérifié à part (`contrat de la mission 10a`) et tout autre écart reste un échec.
 */
const ADDED_BY_10A = [
  "paths['/kyc-verifications/{kyc_verification_id}/revoke'].post.responses.422 : clé ajoutée",
  "paths['/operators/{operator_id}/media-batches/{batch_id}/claim-code-associations'].post.requestBody.content['text/csv'].schema.description : valeur modifiée",
  'components.schemas.ClaimCodeAssociationResult.properties.rejected.items.properties.reason.enum : longueur modifiée',
];

/**
 * Mission remboursement-partiel-especes (9c, décision du porteur du 23/11/2026, ADR-233) : ses ajouts (opération
 * `refundPartialCash`, schémas `PartialCashRefundCreate` et `PartialCashRefund`, propriété `cash_partial_refund_enabled`
 * d'`Event` et d'`EventUpdate`, quatre descriptions) sont retirés du contrat par la mission B (ADR-307) : les listes
 * qui les portaient disparaissent, et `contract-refund-removal.spec.ts` prouve leur absence.
 *
 * Mission B (retrait des remboursements de solde, décision du porteur du 01/12/2026, ADR-307) : seuls retraits et
 * réécritures de texte admis par rapport à la fin de la 9a. Liste explicite, un pointeur par écart, sans motif large ;
 * le détail (opérations, schémas, champs, valeurs) est gardé par `contract-refund-removal.spec.ts`.
 */
const REMOVED_BY_B = [
  'info.description : valeur modifiée',
  'tags : longueur modifiée',
  "paths['/media/{media_id}/release'].post.description : valeur modifiée",
  "paths['/media/{media_id}/release'].post.requestBody.content['application/json'].example.settle_balance : retiré",
  "paths['/media/{media_id}/release'].post.responses.200.content['application/json'].example.balance_refund_transaction_id : retiré",
  "paths['/media/{media_id}/release'].post.responses.200.content['application/json'].example.cash_to_hand_back : retiré",
  "paths['/media/{media_id}/cash-due-refunds'] : retiré",
  "paths['/cash-sessions'].post.description : valeur modifiée",
  "paths['/chargebacks/{chargeback_id}/approval-requests'] : retiré",
  "paths['/me/wallets'].get.responses.200.content['application/json'].example.data[0].refund : retiré",
  "paths['/me/refund-requests'] : retiré",
  "paths['/refund-requests'] : retiré",
  "paths['/refund-requests/{refund_request_id}/holder-decision'] : retiré",
  "paths['/refund-requests/{refund_request_id}/approve'] : retiré",
  "paths['/refund-requests/{refund_request_id}/confirm'] : retiré",
  "paths['/refund-requests/{refund_request_id}/reject'] : retiré",
  "paths['/ledgers/{ledger_id}/late-claims'] : retiré",
  "paths['/operators/{operator_id}/events'].post.description : valeur modifiée",
  "paths['/operators/{operator_id}/media-batches/{batch_id}/closure'].post.description : valeur modifiée",
  'components.parameters.RefundRequestId : retiré',
  'components.responses.Conflict.description : valeur modifiée',
  'components.schemas.Problem.properties.violations.items.properties.field.description : valeur modifiée',
  'components.schemas.Problem.properties.violations.items.properties.rule.description : valeur modifiée',
  'components.schemas.TransactionType.enum : longueur modifiée',
  'components.schemas.Balance.properties.paid.description : valeur modifiée',
  'components.schemas.Balance.properties.promo.description : valeur modifiée',
  'components.schemas.DeviceConfig.properties.event.properties.status.enum : longueur modifiée',
  'components.schemas.MoneyMovement.description : valeur modifiée',
  'components.schemas.MediaReleaseRequest.properties.settle_balance : retiré',
  'components.schemas.MediaReleaseResponse.properties.balance_refund_transaction_id : retiré',
  'components.schemas.SaleVendor.description : valeur modifiée',
  'components.schemas.EdgeEventSettings.properties.status.enum : longueur modifiée',
  'components.schemas.CashDueRefundRequest : retiré',
  'components.schemas.CashDueRefundResult : retiré',
  'components.schemas.LateClaimRequest : retiré',
  'components.schemas.LateClaimResult : retiré',
  'components.schemas.ApprovalAction.description : valeur modifiée',
  'components.schemas.ApprovalAction.enum : longueur modifiée',
  'components.schemas.ApprovalRequest.properties.target_id.description : valeur modifiée',
  'components.schemas.ApprovalRequest.properties.result.description : valeur modifiée',
  'components.schemas.Wallet.required : longueur modifiée',
  'components.schemas.Wallet.properties.refund : retiré',
  'components.schemas.RefundRequestStatus : retiré',
  'components.schemas.RefundRequestCreate : retiré',
  'components.schemas.RefundRequest : retiré',
  'components.schemas.EventStatus.enum : longueur modifiée',
  'components.schemas.JurisdictionProfile.required : longueur modifiée',
  'components.schemas.JurisdictionProfile.properties.min_refund_window_days : retiré',
  'components.schemas.JurisdictionProfile.properties.breakage_destination.enum : longueur modifiée',
  'components.schemas.JurisdictionProfile.properties.late_claim_years : retiré',
  'components.schemas.JurisdictionProfileCreate.properties.min_refund_window_days : retiré',
  'components.schemas.JurisdictionProfileCreate.properties.breakage_destination.enum : longueur modifiée',
  'components.schemas.JurisdictionProfileCreate.properties.late_claim_years : retiré',
  'components.schemas.Event.description : valeur modifiée',
  'components.schemas.Event.required : longueur modifiée',
  'components.schemas.Event.properties.refund_deadline : retiré',
  'components.schemas.Event.properties.refund_deadline_source : retiré',
  'components.schemas.Event.properties.refund_new_number_max : retiré',
  'components.schemas.Event.properties.refund_new_number_hold_hours : retiré',
  'components.schemas.EventCreate.properties.refund_deadline : retiré',
  'components.schemas.EventUpdate.description : valeur modifiée',
  'components.schemas.EventUpdate.properties.refund_deadline : retiré',
  'components.schemas.EventUpdate.properties.refund_new_number_max : retiré',
  'components.schemas.EventUpdate.properties.refund_new_number_hold_hours : retiré',
];
/** Opérations de la fin de la 9a retirées par la mission B (les trois autres retirées sont des ajouts de 9b et 9c). */
const REMOVED_OPERATIONS_B = [
  'createMyRefundRequest',
  'listMyRefundRequests',
  'listRefundRequests',
  'decideRefundRequestAsHolder',
  'approveRefundRequest',
  'confirmRefundRequest',
  'rejectRefundRequest',
  'postLateClaim',
  'requestLateChargeback',
  'refundCashDue',
];
/** Chemins de la fin de la 9a retirés par la mission B (aucune méthode ne reste). */
const REMOVED_PATHS_B = [
  '/me/refund-requests',
  '/refund-requests',
  '/refund-requests/{refund_request_id}/holder-decision',
  '/refund-requests/{refund_request_id}/approve',
  '/refund-requests/{refund_request_id}/confirm',
  '/refund-requests/{refund_request_id}/reject',
  '/ledgers/{ledger_id}/late-claims',
  '/chargebacks/{chargeback_id}/approval-requests',
  '/media/{media_id}/cash-due-refunds',
];
/** Valeurs de `ProblemCode` retirées par la mission B (la base de la 9a les porte toutes les quatre). */
const REMOVED_PROBLEM_CODES = [
  'REFUND_NOT_ALLOWED',
  'REFUND_WINDOW_CLOSED',
  'REFUND_ALREADY_OPEN',
  'LATE_CLAIM_INVALID',
];

/**
 * Mission routes-backoffice (11b), décision du porteur du 24/11/2026, ADR-235 : onze opérations (dix chemins), dix-huit
 * schémas et quatre propriétés facultatives, inscrits dans `contract-baseline.json`. Listes explicites, sans
 * tolérance générale : tout autre ajout reste un échec. Base de comparaison inchangée (fin de la 9a), avec les
 * ajouts de la 9c et de la 11b en listes séparées, comme le fichier le fait déjà pour la 9c.
 */
/**
 * Mission adaptateurs-fournisseurs-choisis (12b-1), décision du porteur du 26/11/2026 (D9) : trois différences
 * exactes de `receivePspWebhook` et de `pspHmac`, inscrites dans `contract-baseline.json`. Aucun motif large.
 */
const ADDED_BY_12B1 = [
  "paths['/webhooks/{provider}/{psp_config_id}'].post.description : valeur modifiée",
  "paths['/webhooks/{provider}/{psp_config_id}'].post.requestBody.content.application/x-www-form-urlencoded : clé ajoutée",
  'components.securitySchemes.pspHmac.description : valeur modifiée',
];
/** Mission 12b-2 (D5, ADR-241) : quatre pointeurs exacts, voir `device-keys-503.spec.ts`. */
const ADDED_BY_12B2 = [
  "paths['/device-enrollments'].post.description : valeur modifiée",
  "paths['/device-enrollments'].post.responses.503 : clé ajoutée",
  "paths['/device-tokens/refresh'].post.description : valeur modifiée",
  "paths['/device-tokens/refresh'].post.responses.503 : clé ajoutée",
];
/** Mission A (passerelle reportée en V2, ADR-307, ADR-308) : seize pointeurs exacts, voir `contract-gateway-v2.spec.ts`. */
const ADDED_BY_A = [
  "paths['/ledgers/{ledger_id}/debit-authority'].post.description : valeur modifiée",
  "paths['/ledgers/{ledger_id}/debit-authority'].post.responses.422 : clé ajoutée",
  "paths['/edge/handovers/current'].get.description : valeur modifiée",
  "paths['/edge/handovers/current'].get.x-release : clé ajoutée",
  "paths['/edge/handovers/{handover_id}/ack'].post.description : valeur modifiée",
  "paths['/edge/handovers/{handover_id}/ack'].post.x-release : clé ajoutée",
  "paths['/edge/handovers/{handover_id}/release'].post.description : valeur modifiée",
  "paths['/edge/handovers/{handover_id}/release'].post.x-release : clé ajoutée",
  "paths['/edge/replication-feed'].get.description : valeur modifiée",
  "paths['/edge/replication-feed'].get.x-release : clé ajoutée",
  "paths['/edge/sync-batches'].post.description : valeur modifiée",
  "paths['/edge/sync-batches'].post.x-release : clé ajoutée",
  'components.schemas.OfflinePolicy.properties.cash_topup_offline.description : valeur modifiée',
  'components.schemas.OfflinePolicy.properties.cash_topup_offline.deprecated : clé ajoutée',
  'components.schemas.OfflinePolicyLevel.properties.cash_topup_offline.description : valeur modifiée',
  'components.schemas.OfflinePolicyLevel.properties.cash_topup_offline.deprecated : clé ajoutée',
];
const GATEWAY_V2_ONLY_BULLET =
  '- `GATEWAY_V2_ONLY` (422, `CL070`) : passerelle locale reportée en V2 (ADR-304) ; SQLSTATE `CL070`.\n';
const ADDED_BY_11B = [
  'components.schemas.DeviceAdmin.properties.device_model : clé ajoutée',
  'components.schemas.DeviceAdmin.properties.nfc_level : clé ajoutée',
  'components.schemas.DeviceEnrollmentRequest.properties.device_model : clé ajoutée',
  'components.schemas.HeartbeatRequest.properties.device_model : clé ajoutée',
];
const ADDED_OPERATIONS_11B = [
  'getStaffProfile',
  'listEventSales',
  'getSale',
  'listAnomalies',
  'classifyAnomaly',
  'searchMedia',
  'getWalletOverview',
  'searchCustomerByPhone',
  'listPhoneModels',
  'upsertPhoneModel',
  'deletePhoneModel',
];
/**
 * Mission J (conversion en UV, ADR-313, WP04) : ajouts et retraits décidés par le porteur le 03/12/2026 ; le
 * retrait d'`issuer` est une entrée `admitted_removals` de `contract-baseline.json`.
 */
// Audit du back-office, UX-044 (ADR-376) : clé renommée dans les trois schémas de l'événement, et le texte qui la nomme.
const CHANGED_BY_ADR_361 = [
  'components.parameters.ApprovalToken.description : valeur modifiée',
  ...['Event', 'EventCreate', 'EventUpdate'].flatMap((name) => [
    `components.schemas.${name}.properties.cash_refund_single_max : retiré`,
    `components.schemas.${name}.properties.deposit_cash_return_single_max : clé ajoutée`,
  ]),
];
const ADDED_BY_J = [
  'components.schemas.FundsHolder.description : valeur modifiée',
  'components.schemas.Event.properties.issuer : retiré',
  'components.schemas.Event.properties.funds_model : clé ajoutée',
  'components.schemas.EventCreate.properties.issuer : retiré',
  'components.schemas.EventUpdate.properties.issuer : retiré',
];
const ADDED_OPERATIONS_J = [
  'getDeskDebt',
  'requestDeskDebtWriteoff',
  'getOperatorPayoutJustification',
  'getPlatformCashPosition',
  'listIssuanceCoverage',
];
const ADDED_PATHS_J = [
  '/ledgers/{ledger_id}/desk-debt',
  '/ledgers/{ledger_id}/desk-debt-writeoffs/approval-requests',
  '/ledgers/{ledger_id}/operator-payout-justification',
  '/platform/cash-position',
  '/platform/issuance-coverage',
];
const ADDED_SCHEMAS_J = [
  'DeskDebt',
  'DeskDebtWriteoffRequest',
  'FundsModel',
  'IssuanceCoverage',
  'IssuanceCoverageItem',
  'OperatorPayoutJustification',
  'OperatorPayoutJustificationLine',
  'PlatformCashAccount',
  'PlatformCashEvent',
  'PlatformCashPosition',
];
const ADDED_SCHEMAS_11B = [
  'StaffProfile',
  'StaffAssignment',
  'SalePage',
  'SaleSummary',
  'SaleDetail',
  'SaleDetailLine',
  'AnomalyPage',
  'Anomaly',
  'AnomalyClassificationCreate',
  'MediaSearchResult',
  'WalletOverview',
  'CustomerSearchRequest',
  'CustomerSearchResult',
  'PhoneModel',
  'PhoneModelPage',
  'PhoneModelUpsert',
  'DeviceModel',
  'NfcLevel',
];
const ADDED_PATHS_11B = [
  '/staff/me',
  '/events/{event_id}/sales',
  '/sales/{transaction_id}',
  '/anomalies',
  '/anomalies/{anomaly_id}/classification',
  '/search/media',
  '/search/wallets/{wallet_id}',
  '/search/customers',
  '/phone-models',
  '/phone-models/{manufacturer}/{model}',
];

function obj(value: Json | undefined, what: string): Obj {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${what} : objet attendu`);
  }
  return value;
}

function operations(doc: Obj): Map<string, { method: string; path: string; op: Obj }> {
  const found = new Map<string, { method: string; path: string; op: Obj }>();
  for (const [path, item] of Object.entries(obj(doc.paths, 'paths'))) {
    for (const [method, op] of Object.entries(obj(item, path))) {
      if (!METHODS.includes(method)) continue;
      const operation = obj(op, `${method} ${path}`);
      const id = operation.operationId;
      if (typeof id !== 'string') throw new Error(`${method} ${path} : operationId absent`);
      if (found.has(id)) throw new Error(`operationId en double : ${id}`);
      found.set(id, { method, path, op: operation });
    }
  }
  return found;
}

/** Chemins où des clés peuvent être ajoutées (le contenu exact des ajouts est vérifié à part). */
const EXTENSIBLE = new Set(['paths', 'components.schemas']);
/** Textes qui changent, avec la règle propre à chacun (vérifiée dans les tests de description). */
const EDITED_TEXT = new Set([
  'components.schemas.ProblemCode.description',
  'components.schemas.StatusCondition.properties.code.description',
  'components.parameters.IdempotencyKey.description',
]);
const EXTENDED_ENUM = 'components.schemas.ProblemCode.enum';

/** Chemin d'une opération du contrat : `paths['/chemin'].get` (méthode HTTP), sans plus profond. */
const OPERATION_PATH = /^paths\['[^']+'\]\.(get|put|post|patch|delete|options|head|trace)$/;

/** Écarts entre le contrat de base et le nouveau : l'existant reste à l'identique. */
function violations(a: Json, b: Json | undefined, path: string, out: string[]): void {
  if (b === undefined) {
    out.push(`${path} : retiré`);
  } else if (Array.isArray(a)) {
    if (!Array.isArray(b)) return void out.push(`${path} : n'est plus une liste`);
    if (path === EXTENDED_ENUM) {
      // Mission B (ADR-307) : les quatre codes retirés ne comptent plus parmi les valeurs existantes.
      const kept = a.filter((v) => !REMOVED_PROBLEM_CODES.includes(String(v)));
      if (JSON.stringify(b.slice(0, kept.length)) !== JSON.stringify(kept)) {
        out.push(`${path} : valeurs existantes modifiées ou réordonnées`);
      }
      return;
    }
    if (a.length !== b.length) return void out.push(`${path} : longueur modifiée`);
    a.forEach((item, i) => violations(item, b[i], `${path}[${i}]`, out));
  } else if (typeof a === 'object' && a !== null) {
    if (typeof b !== 'object' || b === null || Array.isArray(b)) {
      return void out.push(`${path} : n'est plus un objet`);
    }
    for (const [key, value] of Object.entries(a)) {
      const sub = /^[A-Za-z0-9_]+$/.test(key) ? `${path}.${key}` : `${path}['${key}']`;
      violations(value, b[key], sub.replace(/^\./, ''), out);
    }
    if (!EXTENSIBLE.has(path)) {
      for (const key of Object.keys(b)) {
        // `x-roles` (11b, WP04) : seule clé ajoutée admise sur une opération existante ; sa présence et ses
        // valeurs sont gardées par tools/contract-stability/x-roles/x-roles.test.mjs.
        // Exemption au niveau de l'OPÉRATION seulement (`paths['<chemin>'].<méthode>['x-roles']`) : posée dans un
        // paramètre, une réponse ou un schéma, elle reste refusée (WP10, décision du porteur du 25/11/2026).
        if (key === 'x-roles' && OPERATION_PATH.test(path)) continue;
        if (!(key in a)) out.push(`${path}.${key} : clé ajoutée`);
      }
    }
  } else if (a !== b && !EDITED_TEXT.has(path)) {
    out.push(`${path} : valeur modifiée`);
  }
}

function hasRefOneOf(node: Json | undefined): boolean {
  if (Array.isArray(node)) return node.some(hasRefOneOf);
  if (typeof node !== 'object' || node === null) return false;
  const one = node.oneOf;
  if (Array.isArray(one) && one.some((x) => typeof x === 'object' && x !== null && '$ref' in x)) {
    return true;
  }
  return Object.values(node).some(hasRefOneOf);
}

describe('contrat de la mission 9b (C-002)', () => {
  const baseOps = operations(base);
  const nextOps = operations(next);

  it('conserve tout operationId de la base, avec la même méthode et le même chemin', () => {
    for (const [id, { method, path }] of baseOps) {
      // Mission B (ADR-307) : dix opérations de la base sont retirées, une par une (voir REMOVED_OPERATIONS_B).
      if (REMOVED_OPERATIONS_B.includes(id)) continue;
      const now = nextOps.get(id);
      expect(now ? `${now.method} ${now.path}` : `${id} absent`).toBe(`${method} ${path}`);
    }
  });

  it('conserve tout chemin de la base et toutes ses méthodes', () => {
    const basePaths = obj(base.paths, 'paths');
    const nextPaths = obj(next.paths, 'paths');
    for (const [path, item] of Object.entries(basePaths)) {
      // Mission B (ADR-307) : neuf chemins de la base sont retirés en entier (voir REMOVED_PATHS_B).
      if (REMOVED_PATHS_B.includes(path)) continue;
      const now = obj(nextPaths[path], `chemin ${path} absent`);
      for (const method of Object.keys(obj(item, path))) {
        expect(method in now ? method : `${method} ${path} absent`).toBe(method);
      }
    }
  });

  it('ne modifie ni ne retire rien d existant (champs, required, enum, réponses)', () => {
    const found: string[] = [];
    violations(base, next, '', found);
    // Seuls les ajouts de la 10a (ADR-225), de la 11b (ADR-235), de la 12b-1 (D9), de la 12b-2 et de la mission A, et
    // les retraits de la mission B (ADR-307) sont admis ; chacun est vérifié à part.
    expect(
      found.filter(
        (entry) =>
          !ADDED_BY_10A.includes(entry) &&
          !REMOVED_BY_B.includes(entry) &&
          !ADDED_BY_11B.includes(entry) &&
          !ADDED_BY_12B1.includes(entry) &&
          !ADDED_BY_12B2.includes(entry) &&
          !ADDED_BY_A.includes(entry) &&
          !ADDED_BY_J.includes(entry) &&
          !CHANGED_BY_ADR_361.includes(entry),
      ),
    ).toEqual([]);
  });

  it('x-roles : exemption au niveau de l’opération seulement (mutation : paramètre, réponse, schéma)', () => {
    interface Op {
      responses: Record<string, Record<string, unknown>>;
      parameters?: Record<string, unknown>[];
      [key: string]: unknown;
    }
    interface Doc {
      paths: Record<string, Record<string, Op>>;
      components: { schemas: Record<string, Record<string, unknown>> };
    }
    const METHODS = ['get', 'put', 'post', 'patch', 'delete'];
    const plant = (mutate: (doc: Doc) => void): string[] => {
      const doc = JSON.parse(JSON.stringify(base)) as Doc;
      mutate(doc);
      const found: string[] = [];
      violations(base, doc as unknown as Json, '', found);
      return found.filter((e) => e.includes('x-roles'));
    };
    const first = (doc: Doc, withParameters = false): Op => {
      for (const ops of Object.values(doc.paths))
        for (const [method, op] of Object.entries(ops))
          if (METHODS.includes(method) && (!withParameters || (op.parameters?.length ?? 0) > 0))
            return op;
      throw new Error('aucune opération');
    };
    // Sur l'opération : admis.
    expect(plant((d) => (first(d)['x-roles'] = ['OPERATOR_ADMIN']))).toEqual([]);
    // Dans une réponse, un schéma de composant, un paramètre : refusé.
    const response = (d: Doc) => Object.values(first(d).responses)[0]!;
    expect(plant((d) => (response(d)['x-roles'] = ['OPERATOR_ADMIN'])).length).toBeGreaterThan(0);
    expect(
      plant((d) => (Object.values(d.components.schemas)[0]!['x-roles'] = ['OPERATOR_ADMIN']))
        .length,
    ).toBeGreaterThan(0);
    expect(
      plant((d) => (first(d, true).parameters![0]!['x-roles'] = ['CASHIER'])).length,
    ).toBeGreaterThan(0);
  });

  it('contrat de la mission 10a (ADR-225) : exactement les trois ajouts décidés, rien de plus', () => {
    const found: string[] = [];
    violations(base, next, '', found);
    expect(found.filter((entry) => ADDED_BY_10A.includes(entry)).sort()).toEqual(
      [...ADDED_BY_10A].sort(),
    );
    const at = (doc: Obj, ...keys: string[]): Json | undefined =>
      keys.reduce<Json | undefined>(
        (node, key) => (typeof node === 'object' && node !== null ? (node as Obj)[key] : undefined),
        doc,
      );
    // 1. `422` sur revokeKycVerification : la réponse commune, rien d'autre ne change dans les réponses.
    const revoke = [
      'paths',
      '/kyc-verifications/{kyc_verification_id}/revoke',
      'post',
      'responses',
    ];
    const before = Object.keys(at(base, ...revoke) as Obj);
    const after = at(next, ...revoke) as Obj;
    expect(Object.keys(after).filter((code) => !before.includes(code))).toEqual(['422']);
    expect(after['422']).toEqual({ $ref: '#/components/responses/Unprocessable' });
    // 2. description du corps text/csv : seule la description change (même type), colonne `printed_number`.
    const csv = [
      'paths',
      '/operators/{operator_id}/media-batches/{batch_id}/claim-code-associations',
      'post',
      'requestBody',
      'content',
      'text/csv',
      'schema',
    ];
    expect({ ...(at(next, ...csv) as Obj), description: null }).toEqual({
      ...(at(base, ...csv) as Obj),
      description: null,
    });
    expect(at(next, ...csv, 'description')).toContain('printed_number');
    // 3. motifs de rejet : les anciennes valeurs, dans l'ordre, puis exactement les deux nouveaux.
    const reason = [
      'components',
      'schemas',
      'ClaimCodeAssociationResult',
      'properties',
      'rejected',
      'items',
      'properties',
      'reason',
    ];
    const oldReasons = at(base, ...reason, 'enum') as string[];
    expect(at(next, ...reason, 'enum')).toEqual([
      ...oldReasons,
      'BAD_PRINTED_NUMBER',
      'PRINTED_NUMBER_TAKEN',
    ]);
  });

  it('contrat de la mission B (ADR-307) : exactement les retraits décidés, rien de plus', () => {
    const found: string[] = [];
    violations(base, next, '', found);
    // Les 64 écarts de texte, de liste et de champ de REMOVED_BY_B, ni plus ni moins (aucun n'est une valeur ajoutée).
    expect(found.filter((entry) => REMOVED_BY_B.includes(entry)).sort()).toEqual(
      [...REMOVED_BY_B].sort(),
    );
    // Les ajouts de la 9c (ADR-233) ont disparu avec leur mission : plus aucune opération, aucun schéma, aucun champ.
    expect(nextOps.has('refundPartialCash')).toBe(false);
    const schemas = (doc: Obj): Obj => obj(obj(doc.components, 'c').schemas, 's');
    for (const name of ['PartialCashRefundCreate', 'PartialCashRefund'])
      expect(name in schemas(next)).toBe(false);
    for (const name of ['Event', 'EventUpdate'])
      expect(
        'cash_partial_refund_enabled' in obj(obj(schemas(next)[name], name).properties, 'p'),
      ).toBe(false);
    // Dix opérations et neuf chemins de la base retirés, et aucun autre.
    expect([...baseOps.keys()].filter((id) => !nextOps.has(id)).sort()).toEqual(
      [...REMOVED_OPERATIONS_B].sort(),
    );
    const nextPaths = Object.keys(obj(next.paths, 'paths'));
    expect(
      Object.keys(obj(base.paths, 'paths'))
        .filter((p) => !nextPaths.includes(p))
        .sort(),
    ).toEqual([...REMOVED_PATHS_B].sort());
    // ProblemCode : exactement les quatre codes retirés, les autres valeurs gardées dans l'ordre.
    const codes = (doc: Obj): string[] =>
      (obj(schemas(doc).ProblemCode, 'p').enum as string[] | undefined) ?? [];
    expect(codes(base).filter((c) => !codes(next).includes(c))).toEqual(REMOVED_PROBLEM_CODES);
  });

  it('contrat de la mission 11b (ADR-235) : exactement les ajouts décidés, rien de plus', () => {
    const found: string[] = [];
    violations(base, next, '', found);
    expect(found.filter((entry) => ADDED_BY_11B.includes(entry)).sort()).toEqual(
      [...ADDED_BY_11B].sort(),
    );
    // Onze opérations, dix chemins, dix-huit schémas : les listes ci-dessus, ni plus ni moins.
    const newOps = [...nextOps.keys()].filter(
      (id) =>
        !baseOps.has(id) && !ADDED_OPERATIONS.includes(id) && !ADDED_OPERATIONS_J.includes(id),
    );
    expect(newOps.sort()).toEqual([...ADDED_OPERATIONS_11B].sort());
    expect(newOps).toHaveLength(11);
    const basePaths = Object.keys(obj(base.paths, 'paths'));
    const newPaths = Object.keys(obj(next.paths, 'paths')).filter(
      (p) => !basePaths.includes(p) && !ADDED_PATHS.includes(p) && !ADDED_PATHS_J.includes(p),
    );
    expect(newPaths.sort()).toEqual([...ADDED_PATHS_11B].sort());
    const schemas = (doc: Obj): Obj => obj(obj(doc.components, 'c').schemas, 's');
    const newSchemas = Object.keys(schemas(next)).filter(
      (n) => !(n in schemas(base)) && !ADDED_SCHEMAS.includes(n) && !ADDED_SCHEMAS_J.includes(n),
    );
    expect(newSchemas.sort()).toEqual([...ADDED_SCHEMAS_11B].sort());
    expect(newSchemas).toHaveLength(18);
    // Aucun paramètre, réponse ni en-tête de composant nouveau ; aucun code d'erreur nouveau (D10).
    for (const section of ['parameters', 'responses', 'headers', 'securitySchemes']) {
      const keys = (doc: Obj): string[] =>
        Object.keys(obj(obj(doc.components, 'c')[section], section));
      expect(keys(next).filter((k) => !keys(base).includes(k))).toEqual([]);
    }
    const codes = (doc: Obj): Json[] => (obj(schemas(doc).ProblemCode, 'p').enum as Json[]) ?? [];
    // Mission B (ADR-307) : les quatre codes de remboursement et de réclamation tardive sont retirés de la base.
    expect(codes(next)).toEqual([
      ...codes(base).filter((c) => !REMOVED_PROBLEM_CODES.includes(String(c))),
      'PAYOUT_EXCEEDS_ENTITLEMENT',
      'GATEWAY_V2_ONLY',
    ]);
    // Propriétés ajoutées à l'existant : facultatives, jamais dans `required`, `required` inchangé.
    for (const name of ['DeviceAdmin', 'DeviceEnrollmentRequest', 'HeartbeatRequest']) {
      expect(obj(schemas(next)[name], name).required).toEqual(
        obj(schemas(base)[name], name).required,
      );
    }
    const props = (name: string): string[] =>
      Object.keys(obj(obj(schemas(next)[name], name).properties, 'p'));
    expect(props('HeartbeatRequest')).toContain('device_model');
    expect(props('DeviceEnrollmentRequest')).toContain('device_model');
    expect(props('DeviceAdmin')).toEqual(expect.arrayContaining(['device_model', 'nfc_level']));
    // Toute opération ajoutée : x-process public, sécurité par défaut (jeton du personnel), `x-roles` présent (WP04).
    for (const id of ADDED_OPERATIONS_11B) {
      const entry = nextOps.get(id);
      expect(entry?.op['x-process']).toBe('public');
      expect(entry?.op.security).toBeUndefined();
      expect(Array.isArray(entry?.op['x-roles']) && entry.op['x-roles'].length > 0).toBe(true);
    }
    // Idempotency-Key exigée pour le classement seulement.
    const keyed = (id: string): boolean =>
      JSON.stringify(nextOps.get(id)?.op.parameters ?? []).includes(
        '#/components/parameters/IdempotencyKey',
      );
    expect(ADDED_OPERATIONS_11B.filter(keyed)).toEqual(['classifyAnomaly']);
    // Aucun champ de portefeuille ni de festivalier dans les ventes (noms de propriétés, pas les descriptions).
    const field = /"[a-z_]*(wallet|customer|phone|msisdn)[a-z_]*":\{/i;
    for (const name of ['SaleSummary', 'SaleDetail', 'SaleDetailLine', 'SalePage']) {
      expect([name, field.test(JSON.stringify(schemas(next)[name]))]).toEqual([name, false]);
    }
  });

  it('ajoute exactement les 18 opérations listées', () => {
    const added = [...nextOps.keys()].filter(
      (id) =>
        !baseOps.has(id) && !ADDED_OPERATIONS_11B.includes(id) && !ADDED_OPERATIONS_J.includes(id),
    );
    expect(added.sort()).toEqual([...ADDED_OPERATIONS].sort());
    // 20 - 2 : moins `postLateAdjustment` et `createRefundRequest`, retirés par la mission B (ADR-307).
    expect(added).toHaveLength(18);
  });

  it('ajoute exactement 17 chemins (plus aucune méthode ajoutée à /refund-requests)', () => {
    const basePaths = Object.keys(obj(base.paths, 'paths'));
    const added = Object.keys(obj(next.paths, 'paths')).filter(
      (p) => !basePaths.includes(p) && !ADDED_PATHS_11B.includes(p) && !ADDED_PATHS_J.includes(p),
    );
    // 18 - 1 : moins `/ledgers/{ledger_id}/late-adjustments`, retiré par la mission B (ADR-307). Le 19e
    // ajout (`POST /refund-requests`) disparaît avec le chemin entier, retiré lui aussi.
    expect(added.sort()).toEqual([...ADDED_PATHS].sort());
    expect(added).toHaveLength(17);
    expect('/refund-requests' in obj(next.paths, 'paths')).toBe(false);
    expect(nextOps.has('createRefundRequest')).toBe(false);
  });

  it('ajoute exactement les 17 schémas listés', () => {
    const baseSchemas = Object.keys(obj(obj(base.components, 'c').schemas, 's'));
    const added = Object.keys(obj(obj(next.components, 'c').schemas, 's')).filter(
      (name) =>
        !baseSchemas.includes(name) &&
        !ADDED_SCHEMAS_11B.includes(name) &&
        !ADDED_SCHEMAS_J.includes(name),
    );
    expect(added.sort()).toEqual([...ADDED_SCHEMAS].sort());
    // 19 - 2 : moins `LateAdjustmentRequest` et `RefundRequestBackofficeCreate`, retirés par la mission B (ADR-307).
    expect(added).toHaveLength(17);
  });

  it('ajoute à ProblemCode la seule valeur PAYOUT_EXCEEDS_ENTITLEMENT et sa puce', () => {
    const code = (doc: Obj): Obj =>
      obj(obj(obj(doc.components, 'c').schemas, 's').ProblemCode, 'p');
    // Mission B (ADR-307) : la base privée de ses quatre codes retirés (REMOVED_PROBLEM_CODES).
    const baseValues = (code(base).enum as string[]).filter(
      (c) => !REMOVED_PROBLEM_CODES.includes(c),
    );
    // Mission A (ADR-307, ADR-308) : `GATEWAY_V2_ONLY` suit, avec sa puce (gardée par `contract-gateway-v2.spec.ts`).
    expect((code(next).enum as string[]).slice(baseValues.length)).toEqual([
      'PAYOUT_EXCEEDS_ENTITLEMENT',
      'GATEWAY_V2_ONLY',
    ]);
    // Mission B (ADR-307) : trois puces retirées (REFUND_*) et une parenthèse de `CONFLICT_STATE` réécrite.
    const baseText = (code(base).description as string)
      .replace(/^- `(REFUND_NOT_ALLOWED|REFUND_WINDOW_CLOSED|REFUND_ALREADY_OPEN)` .*\n/gm, '')
      .replace(
        "(ex. demande de\n  remboursement qui n'est pas `REQUESTED` à l'approbation ; opération en espèces sans session de caisse\n  ouverte pour le terminal, ADR-89).",
        '(ex. opération en espèces\n  sans session de caisse ouverte pour le terminal, ADR-89).',
      )
      .replace(
        "(remplacement, restitution avec espèces dues, rendu d'espèces sans somme due, lot, caution).",
        '(remplacement, lot, caution).',
      );
    expect(
      (code(next).description as string)
        .replace(PROBLEM_BULLET, '')
        .replace(GATEWAY_V2_ONLY_BULLET, ''),
    ).toBe(baseText);
    expect(code(next).description).toContain('`PAYOUT_EXCEEDS_ENTITLEMENT` (409, `CL055`)');
  });

  it('ajoute exactement deux codes à la description de StatusCondition.code', () => {
    const description = (doc: Obj): string => {
      const schema = obj(obj(obj(doc.components, 'c').schemas, 's').StatusCondition, 'sc');
      const props = obj(schema.properties, 'props');
      return String(obj(props.code, 'code').description);
    };
    const codes = (text: string): Set<string> =>
      new Set([...text.matchAll(/`([A-Z][A-Z0-9_]+)`/g)].map((m) => m[1] as string));
    const before = codes(description(base));
    const after = codes(description(next));
    expect([...before].filter((c) => !after.has(c))).toEqual([]);
    expect([...after].filter((c) => !before.has(c)).sort()).toEqual(
      [...ADDED_CONDITION_CODES].sort(),
    );
    // PSP_RECONCILED passe de la liste « externe » à la liste « calculée » : même valeur.
    expect(description(next)).toMatch(/POSITIONS_SETTLED[^.]*PSP_RECONCILED[^.]*\(calculée/);
    expect(description(next)).not.toMatch(/EXTERNAL[^.]*PSP_RECONCILED/);
  });

  it('n ajoute que exportPayoutBatch à la liste des routes à réponse non conservée', () => {
    const text = (doc: Obj): string =>
      String(obj(obj(obj(doc.components, 'c').parameters, 'p').IdempotencyKey, 'k').description);
    expect(text(next).replace(', `exportPayoutBatch`', '')).toBe(text(base));
    expect(text(next)).toContain('`exportPayoutBatch`');
  });

  it('déclare toute opération ajoutée x-process: public, sans sécurité propre', () => {
    for (const id of ADDED_OPERATIONS) {
      const entry = nextOps.get(id);
      expect(entry?.op['x-process']).toBe('public');
      expect(entry?.op.security).toBeUndefined();
    }
  });

  it('toute écriture ajoutée porte Idempotency-Key, aucune lecture ne la porte', () => {
    for (const id of ADDED_OPERATIONS) {
      const entry = nextOps.get(id);
      const params = JSON.stringify(entry?.op.parameters ?? []);
      const keyed = params.includes('#/components/parameters/IdempotencyKey');
      expect([id, keyed]).toEqual([id, entry?.method !== 'get']);
    }
  });

  it('n ajoute aucun oneOf de $ref dans les schémas ajoutés (piège Dart)', () => {
    const schemas = obj(obj(next.components, 'c').schemas, 's');
    for (const name of ADDED_SCHEMAS)
      expect([name, hasRefOneOf(schemas[name])]).toEqual([name, false]);
  });

  it('aucun schéma de lecture ajouté ne porte IBAN ni numéro de destination', () => {
    const schemas = obj(obj(next.components, 'c').schemas, 's');
    for (const name of ['Payout', 'PayoutEntitlement', 'StatementLine', 'PartyStatement']) {
      const text = JSON.stringify(schemas[name]);
      expect([name, /"(iban|msisdn)"/.test(text)]).toEqual([name, false]);
    }
  });

  it('contrat de la mission 12b-1 (D9) : exactement trois différences, un 4e changement reste refusé', () => {
    const found: string[] = [];
    violations(base, next, '', found);
    expect(found.filter((entry) => ADDED_BY_12B1.includes(entry)).sort()).toEqual(
      [...ADDED_BY_12B1].sort(),
    );
    // Mutation : un changement hors des trois pointeurs exacts n'est pas exempté.
    const mutated = structuredClone(next);
    const comps = obj(mutated.components, 'c');
    obj(comps.securitySchemes, 's').pspHmac = { type: 'apiKey', in: 'header', name: 'X-Autre' };
    const after: string[] = [];
    violations(base, mutated, '', after);
    const refused = after.filter(
      (e) =>
        !ADDED_BY_10A.includes(e) &&
        !REMOVED_BY_B.includes(e) &&
        !ADDED_BY_11B.includes(e) &&
        !ADDED_BY_12B1.includes(e) &&
        !ADDED_BY_12B2.includes(e) &&
        !ADDED_BY_J.includes(e),
    );
    expect(refused.length).toBeGreaterThan(0);
  });
});
