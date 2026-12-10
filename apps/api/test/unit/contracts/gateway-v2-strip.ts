// Aide des tests de contrat figés avant la mission A : retire du contrat courant les seuls changements de la
// mission A (passerelle reportée en V2, ADR-307, ADR-308) pour retrouver le contrat de `main` d'avant. Ce n'est
// pas une suite de tests : les changements eux-mêmes sont gardés par `contract-gateway-v2.spec.ts`.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

const V2_SENTENCE =
  'Réservée à la V2 (SPEC 2.0, ADR-304) : le processus `edge` ne démarre pas en V1.\n';
const EDGE_OPERATIONS: ReadonlyArray<readonly [string, string]> = [
  ['/edge/handovers/current', 'get'],
  ['/edge/handovers/{handover_id}/ack', 'post'],
  ['/edge/handovers/{handover_id}/release', 'post'],
  ['/edge/replication-feed', 'get'],
  ['/edge/sync-batches', 'post'],
];
const AUTHORITY_SENTENCE = 'La cible `EDGE` est réservée à la V2';
const CASH_SENTENCE =
  'Toujours faux. Recharge en espèces hors ligne retirée (SPEC 2.0, ADR-307).\n';
const BULLET = /^- `GATEWAY_V2_ONLY` .*\n/m;

const STEP1_PROBLEM_CODES = ['PIN_TOO_WEAK', 'VENDOR_NOT_ALLOWED'];
const STEP1_APPROVAL_ACTIONS = [
  'APP_PSP_SELECTION',
  'EVENT_SETTLE',
  'EVENT_CLOSE',
  'OFFLINE_LIMITS_CHANGE',
];
// Puces et lignes de description ajoutées par l'étape 1 du contrat 2.0 (ADR-277, ADR-305), avec leurs lignes de suite.
const STEP1_BULLETS = /^ *- `(?:PIN_TOO_WEAK|VENDOR_NOT_ALLOWED)` .*\n(?: {2}.*\n)*/gm;

/**
 * Copie du contrat sans les ajouts de l'étape 1 du contrat 2.0 (deux codes d'erreur, quatre actions d'approbation) ;
 * gardés par `contract-step1-2.0.spec.ts`.
 */
export function withoutContractStep1(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const schemas = (copy.components as Obj).schemas as Obj;
  const problem = schemas.ProblemCode as Obj;
  problem.enum = (problem.enum as string[]).filter((v) => !STEP1_PROBLEM_CODES.includes(v));
  problem.description = String(problem.description).replace(STEP1_BULLETS, '');
  const action = schemas.ApprovalAction as Obj;
  action.enum = (action.enum as string[]).filter((v) => !STEP1_APPROVAL_ACTIONS.includes(v));
  const text = String(action.description);
  const at = text.indexOf('Cible 2.0 (ADR-303, ADR-305');
  action.description = at < 0 ? text : text.slice(0, at);
  return copy;
}

/** Copie du contrat sans les changements de la mission A. */
export function withoutMissionA(spec: Obj): Obj {
  const copy = withoutContractStep1(spec);
  const paths = copy.paths as Obj;
  for (const [path, method] of EDGE_OPERATIONS) {
    const op = (paths[path] as Obj)[method] as Obj;
    delete op['x-release'];
    op.description = String(op.description).replace(V2_SENTENCE, '');
  }
  const authority = (paths['/ledgers/{ledger_id}/debit-authority'] as Obj).post as Obj;
  delete (authority.responses as Obj)['422'];
  const text = String(authority.description);
  const at = text.indexOf(AUTHORITY_SENTENCE);
  authority.description = at < 0 ? text : text.slice(0, at);
  const schemas = (copy.components as Obj).schemas as Obj;
  const problem = schemas.ProblemCode as Obj;
  problem.enum = (problem.enum as string[]).filter((v) => v !== 'GATEWAY_V2_ONLY');
  problem.description = String(problem.description).replace(BULLET, '');
  for (const name of ['OfflinePolicy', 'OfflinePolicyLevel']) {
    const field = ((schemas[name] as Obj).properties as Obj).cash_topup_offline as Obj;
    delete field.deprecated;
    field.description = String(field.description).replace(CASH_SENTENCE, '');
  }
  return copy;
}
