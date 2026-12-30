// Mission B (retrait des remboursements de solde, ADR-302, ADR-307, ADR-309 ; FR-013, SC-001, C-005) : le contrat
// servi ne contient plus rien du remboursement de solde, des réclamations tardives, du rendu partiel en espèces
// ni des espèces dues, et n'ajoute rien. Modèle : `contract-gateway-v2.spec.ts`, ici dans l'autre sens.
//
// Base de comparaison de « aucun ajout » : le dernier commit qui a touché le contrat avant la mission B
// (`e5cd2052`, correctif de la mission A). `main` ne la remplace pas : il n'a pas encore les missions A et 12b-2,
// dont les ajouts sont déjà dans la cible. Base absente : le test ÉCHOUE (il ne passe jamais en silence).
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

const BASE_COMMIT = 'e5cd2052';
const CONTRACT = 'packages/contracts/openapi.yaml';
const ROOT = join(__dirname, '../../../../..');
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

const isObj = (v: Json | undefined): v is Obj =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const obj = (v: Json | undefined): Obj => (isObj(v) ? v : {});
const arr = (v: Json | undefined): Json[] => (Array.isArray(v) ? v : []);

/** Mission J (ADR-313, WP04) : les dix-neuf ajouts décidés le 03/12/2026, ni plus ni moins. */
const ADDED_BY_J = [
  '/paths/~1ledgers~1{ledger_id}~1desk-debt-writeoffs~1approval-requests : ajouté',
  '/paths/~1ledgers~1{ledger_id}~1desk-debt : ajouté',
  '/paths/~1ledgers~1{ledger_id}~1operator-payout-justification : ajouté',
  '/paths/~1platform~1cash-position : ajouté',
  '/paths/~1platform~1issuance-coverage : ajouté',
  '/components/schemas/TransactionType/enum/24 : élément ajouté',
  '/components/schemas/ApprovalAction/enum/24 : élément ajouté',
  '/components/schemas/FundsModel : ajouté',
  '/components/schemas/Event/properties/funds_model : ajouté',
  '/components/schemas/DeskDebt : ajouté',
  '/components/schemas/DeskDebtWriteoffRequest : ajouté',
  '/components/schemas/OperatorPayoutJustification : ajouté',
  '/components/schemas/OperatorPayoutJustificationLine : ajouté',
  '/components/schemas/PlatformCashPosition : ajouté',
  '/components/schemas/PlatformCashEvent : ajouté',
  '/components/schemas/PlatformCashAccount : ajouté',
  '/components/schemas/IssuanceCoverage : ajouté',
  '/components/schemas/IssuanceCoverageItem : ajouté',
  '/components/schemas/Anomaly/properties/kind/enum/21 : élément ajouté',
];
// Audit du back-office, UX-044 (ADR-376) : `cash_refund_single_max` renommée, vue ici comme trois ajouts.
const ADDED_BY_ADR_361 = ['Event', 'EventCreate', 'EventUpdate'].map(
  (name) => `/components/schemas/${name}/properties/deposit_cash_return_single_max : ajouté`,
);
const withoutJ = (found: string[]): string[] =>
  found.filter((entry) => !ADDED_BY_J.includes(entry) && !ADDED_BY_ADR_361.includes(entry));

function loadBase(): Obj {
  try {
    const text = execFileSync('git', ['show', `${BASE_COMMIT}:${CONTRACT}`], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return parse(text) as Obj;
  } catch (error) {
    throw new Error(
      `Contrat de base introuvable (git show ${BASE_COMMIT}:${CONTRACT}) : le checkout doit avoir ` +
        `l'historique de la cible. ${String(error)}`,
    );
  }
}

const OPERATIONS_REMOVED: ReadonlyArray<readonly [string, string, string]> = [
  ['createMyRefundRequest', 'post', '/me/refund-requests'],
  ['listMyRefundRequests', 'get', '/me/refund-requests'],
  ['listRefundRequests', 'get', '/refund-requests'],
  ['createRefundRequest', 'post', '/refund-requests'],
  ['decideRefundRequestAsHolder', 'post', '/refund-requests/{refund_request_id}/holder-decision'],
  ['approveRefundRequest', 'post', '/refund-requests/{refund_request_id}/approve'],
  ['confirmRefundRequest', 'post', '/refund-requests/{refund_request_id}/confirm'],
  ['rejectRefundRequest', 'post', '/refund-requests/{refund_request_id}/reject'],
  ['postLateClaim', 'post', '/ledgers/{ledger_id}/late-claims'],
  ['postLateAdjustment', 'post', '/ledgers/{ledger_id}/late-adjustments'],
  ['requestLateChargeback', 'post', '/chargebacks/{chargeback_id}/approval-requests'],
  ['refundCashDue', 'post', '/media/{media_id}/cash-due-refunds'],
  ['refundPartialCash', 'post', '/media/{media_id}/partial-cash-refunds'],
];
const SCHEMAS_REMOVED = [
  'PartialCashRefundCreate',
  'PartialCashRefund',
  'CashDueRefundRequest',
  'CashDueRefundResult',
  'LateClaimRequest',
  'LateClaimResult',
  'RefundRequestStatus',
  'RefundRequestCreate',
  'RefundRequest',
  'LateAdjustmentRequest',
  'RefundRequestBackofficeCreate',
];
/** Propriétés retirées : schéma, chemin de la propriété (liste de clés). */
const PROPERTIES_REMOVED: ReadonlyArray<readonly [string, string[]]> = [
  ['MediaReleaseRequest', ['settle_balance']],
  ['MediaReleaseResponse', ['balance_refund_transaction_id']],
  ['Event', ['refund_deadline']],
  ['Event', ['refund_deadline_source']],
  ['Event', ['cash_partial_refund_enabled']],
  ['Event', ['refund_new_number_max']],
  ['Event', ['refund_new_number_hold_hours']],
  ['EventCreate', ['refund_deadline']],
  ['EventCreate', ['cash_partial_refund_enabled']],
  ['EventUpdate', ['refund_deadline']],
  ['EventUpdate', ['cash_partial_refund_enabled']],
  ['EventUpdate', ['refund_new_number_max']],
  ['EventUpdate', ['refund_new_number_hold_hours']],
  ['Wallet', ['refund']],
  ['JurisdictionProfile', ['min_refund_window_days']],
  ['JurisdictionProfile', ['late_claim_years']],
  ['JurisdictionProfileCreate', ['min_refund_window_days']],
  ['JurisdictionProfileCreate', ['late_claim_years']],
  ['RemainingBalances', ['cash_due_total']],
];
/** Valeurs d'énumération retirées : schéma, chemin de l'énumération (liste de clés), valeurs. */
const ENUM_VALUES_REMOVED: ReadonlyArray<readonly [string, string[], string[]]> = [
  ['TransactionType', ['enum'], ['WALLET_REFUND', 'BREAKAGE_REVERSAL']],
  ['EventStatus', ['enum'], ['REFUND_WINDOW']],
  ['DeviceConfig', ['properties', 'event', 'properties', 'status', 'enum'], ['REFUND_WINDOW']],
  ['EdgeEventSettings', ['properties', 'status', 'enum'], ['REFUND_WINDOW']],
  ['ClosingStep', ['enum'], ['OPERATOR_FEE_REGULARIZATION']],
  ['ApprovalAction', ['enum'], ['WALLET_REFUND', 'LATE_CLAIM', 'LATE_CHARGEBACK']],
  ['Anomaly', ['properties', 'kind', 'enum'], ['LATE_CHARGEBACK', 'CASH_TOPUP_OVER_LIMIT']],
  [
    'ProblemCode',
    ['enum'],
    ['REFUND_NOT_ALLOWED', 'REFUND_WINDOW_CLOSED', 'REFUND_ALREADY_OPEN', 'LATE_CLAIM_INVALID'],
  ],
  ['JurisdictionProfile', ['properties', 'breakage_destination', 'enum'], ['NONE']],
  ['JurisdictionProfileCreate', ['properties', 'breakage_destination', 'enum'], ['NONE']],
];
/** Noms retirés de `required` : schéma, noms. */
const REQUIRED_REMOVED: ReadonlyArray<readonly [string, string[]]> = [
  ['Wallet', ['refund']],
  ['JurisdictionProfile', ['late_claim_years']],
  [
    'Event',
    [
      'refund_deadline',
      'refund_deadline_source',
      'refund_new_number_max',
      'refund_new_number_hold_hours',
    ],
  ],
  ['RemainingBalances', ['cash_due_total']],
];
/** Mots qui ne doivent plus figurer nulle part dans le contrat (noms, valeurs, textes, exemples). */
const WORDS_FORBIDDEN = [
  'refundCashDue',
  'refundPartialCash',
  'createMyRefundRequest',
  'listMyRefundRequests',
  'RefundRequest',
  'PartialCash',
  'CashDue',
  'LateClaim',
  'LateAdjust',
  'postLateClaim',
  'requestLateChargeback',
  'refund-requests',
  'late-claims',
  'late-adjustments',
  'cash-due-refunds',
  'partial-cash-refunds',
  'WALLET_REFUND',
  'BREAKAGE_REVERSAL',
  'REFUND_WINDOW',
  'REFUND_NOT_ALLOWED',
  'REFUND_ALREADY_OPEN',
  'LATE_CLAIM',
  'LATE_CHARGEBACK',
  'CASH_TOPUP_OVER_LIMIT',
  'OPERATOR_FEE_REGULARIZATION',
  'REFUND_DEADLINE_REACHED',
  'refund_deadline',
  'refund_new_number',
  'refund_policy',
  'cash_partial_refund',
  'min_refund_window',
  'late_claim',
  'settle_balance',
  'balance_refund',
  'cash_due',
  'L-ESP-A-RENDRE',
  'Remboursements',
];
/**
 * Textes réécrits (opérations et schémas gardés), seuls changements de chaîne admis par rapport à la base : un
 * pointeur par texte. Ni valeur, ni clé, ni type ne change ailleurs.
 */
export const REWRITTEN_TEXTS = [
  // ADR-376 : le texte nomme la clé renommée.
  '/components/parameters/ApprovalToken/description',
  // Mission J (ADR-313) : « détenteur du guichet ».
  '/components/schemas/FundsHolder/description',
  '/info/description',
  '/paths/~1media~1{media_id}~1release/post/description',
  '/paths/~1cash-sessions/post/description',
  '/paths/~1operators~1{operator_id}~1events/post/description',
  '/paths/~1operators~1{operator_id}~1media-batches~1{batch_id}~1closure/post/description',
  '/paths/~1operators~1{operator_id}~1events~1{event_id}~1closing-steps/get/summary',
  '/paths/~1operators~1{operator_id}~1events~1{event_id}~1closing-steps/get/description',
  '/paths/~1operators~1{operator_id}~1events~1{event_id}~1remaining-balances/get/description',
  '/paths/~1ledgers~1{ledger_id}~1accounts~1{account_id}~1statements/post/description',
  '/paths/~1webhooks~1{provider}~1{psp_config_id}/post/description',
  '/components/responses/Conflict/description',
  '/components/schemas/Problem/properties/violations/items/properties/field/description',
  '/components/schemas/Problem/properties/violations/items/properties/rule/description',
  '/components/schemas/ProblemCode/description',
  '/components/schemas/StatusCondition/properties/code/description',
  '/components/schemas/Balance/properties/paid/description',
  '/components/schemas/Balance/properties/promo/description',
  '/components/schemas/MoneyMovement/description',
  '/components/schemas/SaleVendor/description',
  '/components/schemas/ApprovalAction/description',
  '/components/schemas/ApprovalRequest/properties/target_id/description',
  '/components/schemas/ApprovalRequest/properties/result/description',
  '/components/schemas/Event/description',
  '/components/schemas/EventUpdate/description',
  '/components/schemas/ClosingStep/description',
  '/paths/~1operators~1{operator_id}~1config-versions/post/description',
  '/paths/~1operators~1{operator_id}~1events~1{event_id}~1config/get/description',
  '/paths/~1operators~1{operator_id}~1events~1{event_id}~1remaining-balances/get/responses/200/content/text~1csv/example',
];

const operationsOf = (doc: Obj): Map<string, { method: string; path: string }> => {
  const found = new Map<string, { method: string; path: string }>();
  for (const [path, item] of Object.entries(obj(doc.paths))) {
    for (const method of METHODS) {
      const op = obj(item)[method];
      if (isObj(op) && typeof op.operationId === 'string')
        found.set(op.operationId, { method, path });
    }
  }
  return found;
};
const schemaOf = (doc: Obj, name: string): Obj => obj(obj(obj(doc.components).schemas)[name]);
const at = (node: Json | undefined, keys: string[]): Json | undefined =>
  keys.reduce<Json | undefined>((n, k) => (isObj(n) ? n[k] : undefined), node);

/** Ce qui reste du domaine retiré dans `doc` (liste vide : rien). */
export function leftovers(doc: Obj): string[] {
  const out: string[] = [];
  const ops = operationsOf(doc);
  for (const [id, method, path] of OPERATIONS_REMOVED) {
    if (ops.has(id)) out.push(`opération ${id}`);
    if (isObj(obj(doc.paths)[path]) && method in obj(obj(doc.paths)[path]))
      out.push(`${method} ${path}`);
  }
  for (const path of Object.keys(obj(doc.paths))) {
    if (
      /refund-requests|late-claims|late-adjustments|cash-due-refunds|partial-cash-refunds/.test(
        path,
      )
    )
      out.push(`chemin ${path}`);
  }
  for (const name of SCHEMAS_REMOVED)
    if (name in obj(obj(doc.components).schemas)) out.push(`schéma ${name}`);
  if ('RefundRequestId' in obj(obj(doc.components).parameters))
    out.push('paramètre RefundRequestId');
  if (arr(doc.tags).some((t) => isObj(t) && t.name === 'Remboursements')) out.push('étiquette');
  for (const [name, keys] of PROPERTIES_REMOVED) {
    const holder = at(schemaOf(doc, name), ['properties', ...keys.slice(0, -1)]);
    if (isObj(holder) && keys[keys.length - 1]! in holder) out.push(`${name}.${keys.join('.')}`);
  }
  for (const [name, keys, values] of ENUM_VALUES_REMOVED) {
    const list = arr(at(schemaOf(doc, name), keys));
    for (const v of values) if (list.includes(v)) out.push(`${name} : valeur ${v}`);
  }
  for (const [name, names] of REQUIRED_REMOVED) {
    const required = arr(schemaOf(doc, name).required);
    for (const n of names) if (required.includes(n)) out.push(`${name}.required : ${n}`);
  }
  const text = JSON.stringify(doc);
  for (const word of WORDS_FORBIDDEN) if (text.includes(word)) out.push(`mot « ${word} »`);
  return out;
}

/** Ce qui doit rester : caution, seuil d'espèces, connexion du festivalier, codes OTP. */
export function missing(doc: Obj): string[] {
  const out: string[] = [];
  const ops = operationsOf(doc);
  for (const id of ['refundDeposit', 'releaseMedia', 'takeDeposit'])
    if (!ops.has(id)) out.push(`opération ${id}`);
  const properties = obj(schemaOf(doc, 'Event').properties);
  if (!('deposit_cash_return_single_max' in properties))
    out.push('Event.deposit_cash_return_single_max');
  if (!('deposit_cash_return_single_max' in obj(schemaOf(doc, 'EventUpdate').properties)))
    out.push('EventUpdate.deposit_cash_return_single_max');
  if (!('refund_deposit_by' in obj(schemaOf(doc, 'MediaReleaseRequest').properties)))
    out.push('MediaReleaseRequest.refund_deposit_by');
  if (!Object.keys(obj(doc.paths)).some((p) => p.startsWith('/customer-auth')))
    out.push('routes /customer-auth');
  const codes = arr(schemaOf(doc, 'ProblemCode').enum);
  for (const code of ['OTP_INVALID', 'OTP_RATE_LIMITED', 'WALLET_LIMIT_EXCEEDED'])
    if (!codes.includes(code)) out.push(`ProblemCode ${code}`);
  return out;
}

const canonical = (v: Json | undefined): string => {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (isObj(v))
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`)
      .join(',')}}`;
  return JSON.stringify(v ?? null);
};

const TEXT_KEYS = new Set(['description', 'summary', 'example']);
const esc = (k: string): string => k.replace(/~/g, '~0').replace(/\//g, '~1');

/**
 * Ajouts de `next` par rapport à `base` (C-005) : clé, valeur d'énumération ou de liste, élément, paramètre,
 * réponse ou propriété qui n'existe pas dans la base. Les chaînes `description` et `summary` peuvent changer :
 * leur pointeur est rendu dans `texts`.
 */
export function additions(
  base: Json | undefined,
  next: Json | undefined,
  pointer: string,
  texts: string[],
): string[] {
  if (isObj(next)) {
    if (!isObj(base)) return [`${pointer} : change de nature`];
    return Object.keys(next).flatMap((key) =>
      key in base
        ? additions(base[key], next[key], `${pointer}/${esc(key)}`, texts)
        : [`${pointer}/${esc(key)} : ajouté`],
    );
  }
  if (Array.isArray(next)) {
    if (!Array.isArray(base)) return [`${pointer} : change de nature`];
    const out: string[] = [];
    const used = new Set<number>();
    next.forEach((item, i) => {
      const where = `${pointer}/${i}`;
      const exact = base.findIndex((b, j) => !used.has(j) && canonical(b) === canonical(item));
      if (exact >= 0) return void used.add(exact);
      if (isObj(item)) {
        for (let j = 0; j < base.length; j += 1) {
          if (used.has(j)) continue;
          const trial: string[] = [];
          if (additions(base[j], item, where, trial).length === 0) {
            texts.push(...trial);
            used.add(j);
            return;
          }
        }
      }
      out.push(`${where} : élément ajouté`);
    });
    return out;
  }
  if (base === next) return [];
  if (typeof next === 'string' && typeof base === 'string') {
    const key = pointer.slice(pointer.lastIndexOf('/') + 1);
    if (TEXT_KEYS.has(key)) {
      texts.push(pointer);
      return [];
    }
  }
  return [`${pointer} : valeur modifiée`];
}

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

describe('contrat : retrait des remboursements de solde (mission B, ADR-307)', () => {
  const base = loadBase();

  it('la base de comparaison contient encore le domaine retiré (garde du test lui-même)', () => {
    expect(leftovers(base).length).toBeGreaterThan(40);
  });

  it('les 13 opérations, leurs chemins, les 11 schémas, le paramètre et l’étiquette sont absents', () => {
    const out = leftovers(next).filter((o) => !o.startsWith('mot '));
    expect(out).toEqual([]);
    expect(OPERATIONS_REMOVED).toHaveLength(13);
    expect(SCHEMAS_REMOVED).toHaveLength(11);
  });

  it('chaque champ, valeur et nom de required du tableau de api-changes.md est absent', () => {
    expect(leftovers(next)).toEqual([]);
  });

  it('caution, seuil d’espèces, routes /customer-auth et codes OTP_* sont encore là', () => {
    expect(missing(next)).toEqual([]);
  });

  it('aucun ajout par rapport à la base (C-005) : seuls des textes sont réécrits', () => {
    const texts: string[] = [];
    expect(withoutJ(additions(base, next, '', texts))).toEqual([]);
    expect(texts.sort()).toEqual([...REWRITTEN_TEXTS].sort());
  });

  it('mutation : remettre refundCashDue dans une copie fait rougir le cas des opérations', () => {
    const copy = structuredClone(next);
    const paths = obj(copy.paths);
    paths['/media/{media_id}/cash-due-refunds'] = {
      post: { operationId: 'refundCashDue', responses: {} },
    };
    expect(leftovers(copy)).toEqual(expect.arrayContaining(['opération refundCashDue']));
  });

  it('mutation : ajouter un champ, une valeur, une opération ou un retrait fait rougir le cas « aucun ajout »', () => {
    const run = (mutate: (doc: Obj) => void): string[] => {
      const copy = structuredClone(next);
      mutate(copy);
      return withoutJ(additions(base, copy, '', []));
    };
    expect(run(() => undefined)).toEqual([]);
    expect(
      run((d) => {
        obj(schemaOf(d, 'Wallet').properties).nouveau = { type: 'string' };
      }),
    ).toHaveLength(1);
    expect(
      run((d) => {
        (schemaOf(d, 'EventStatus').enum as Json[]).push('NOUVEAU');
      }),
    ).toHaveLength(1);
    expect(
      run((d) => {
        obj(d.paths)['/nouveau'] = { get: { operationId: 'nouveau' } };
      }),
    ).toHaveLength(1);
    expect(
      run((d) => {
        obj(obj(obj(obj(d.paths)['/me/wallets']).get).responses)['418'] = {};
      }),
    ).toHaveLength(1);
    // Un texte réécrit hors de la liste est vu par la comparaison des pointeurs.
    const texts: string[] = [];
    const copy = structuredClone(next);
    obj(schemaOf(copy, 'MediaReleaseRequest')).description = 'autre texte';
    additions(base, copy, '', texts);
    expect(texts.sort()).not.toEqual([...REWRITTEN_TEXTS].sort());
  });

  it('mutation : retirer refundDeposit fait rougir le cas « ce qui reste »', () => {
    const copy = structuredClone(next);
    for (const item of Object.values(obj(copy.paths))) delete obj(item).post;
    expect(missing(copy)).toEqual(expect.arrayContaining(['opération refundDeposit']));
  });
});
