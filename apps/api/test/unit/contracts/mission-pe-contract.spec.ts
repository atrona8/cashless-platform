// Contrat de la mission PE (WP03 ; C-002, ADR-477) : les cinq ajouts acceptés par le porteur
// (`contracts/contract-delta.md`), rien de plus.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { MISSION_PE_CONTRACT, withoutMissionPe } from './mission-pe-strip';

type Obj = Record<string, unknown>;

const ROOT = join(__dirname, '../../../../..');
const spec = parse(readFileSync(join(ROOT, 'packages/contracts/openapi.yaml'), 'utf8')) as Obj;
const at = (doc: Obj, ...path: string[]): Obj =>
  path.reduce<Obj>((node, key) => node[key] as Obj, doc);
const LOSSES = '/ledgers/{ledger_id}/other-payment-losses';
const GROUP = `${LOSSES}/approval-requests`;
const CANCEL = `${LOSSES}/{loss_transaction_id}/cancellation/approval-requests`;
/** SHA-256 du contrat d'avant la mission, celui de RE (JSON du YAML lu, ordre du fichier). */
const BEFORE = 'd46f33bec83a89ad531238c04e23db210e32920778e457df321a6b7d635717ad';
const schema = (name: string): Obj => at(spec, 'components', 'schemas', name);

describe('contrat de la mission PE', () => {
  it('ajoute trois chemins, trois schémas et trois champs, change deux textes et une énumération', () => {
    expect(MISSION_PE_CONTRACT.added.map((path) => path.at(-1)).sort()).toEqual([
      LOSSES,
      GROUP,
      CANCEL,
      'OtherPaymentGroupLossRequest',
      'OtherPaymentLoss',
      'OtherPaymentLossCancellationRequest',
      'loss_max_amount',
      'loss_mode',
      'remaining_count',
    ]);
    expect(MISSION_PE_CONTRACT.restored.map(({ path }) => path.at(-1))).toEqual([
      'description',
      'description',
      'enum',
    ]);
  });

  it('sans ses ajouts, le contrat est exactement celui d’avant', () => {
    const before = JSON.stringify(withoutMissionPe(spec));
    expect(createHash('sha256').update(before).digest('hex')).toBe(BEFORE);
  });

  it('les deux actions s’ajoutent à la fin d’ApprovalAction', () => {
    expect((schema('ApprovalAction').enum as string[]).slice(-2)).toEqual([
      'OTHER_PAYMENT_GROUP_LOSS',
      'OTHER_PAYMENT_LOSS_CANCELLATION',
    ]);
  });

  it.each([
    [GROUP, 'post', 'requestOtherPaymentGroupLoss'],
    [CANCEL, 'post', 'requestOtherPaymentLossCancellation'],
    [LOSSES, 'get', 'listOtherPaymentLosses'],
  ])('%s : les rôles d’une perte simple, ni plus ni moins', (path, method, operationId) => {
    const operation = at(spec, 'paths', path, method);
    expect(operation.operationId).toBe(operationId);
    expect(operation['x-roles']).toEqual(['OPERATOR_ADMIN', 'ORGANIZER_ADMIN']);
    expect(operation.security).toEqual([{ humanBearer: [] }]);
  });

  it('les deux corps sont fermés : ni montant ni liste d’achats saisis', () => {
    expect(schema('OtherPaymentGroupLossRequest').additionalProperties).toBe(false);
    expect(Object.keys(at(schema('OtherPaymentGroupLossRequest'), 'properties'))).toEqual([
      'cash_session_id',
      'other_method',
      'reason',
    ]);
    expect(schema('OtherPaymentLossCancellationRequest').additionalProperties).toBe(false);
    expect(Object.keys(at(schema('OtherPaymentLossCancellationRequest'), 'properties'))).toEqual([
      'reason',
    ]);
  });

  it('les trois champs d’OtherPaymentGap restent facultatifs', () => {
    expect(schema('OtherPaymentGap').required).toEqual([
      'other_payment_id',
      'ledger_id',
      'tx_id',
      'other_method',
      'amount',
      'created_at',
    ]);
  });

  it('OtherPaymentLoss : ni nom de personne ni donnée du payeur', () => {
    const loss = at(schema('OtherPaymentLoss'), 'properties');
    expect(Object.keys(loss)).toEqual([
      'loss_transaction_id',
      'kind',
      'amount',
      'other_method',
      'cash_session_id',
      'reason',
      'created_at',
      'purchases',
    ]);
    expect(Object.keys(at(loss, 'purchases', 'items', 'properties'))).toEqual([
      'other_payment_id',
      'amount',
      'created_at',
    ]);
  });

  it('un ajout absent ou un changement différent lève une erreur', () => {
    const missing = structuredClone(spec);
    delete at(missing, 'paths')[GROUP];
    expect(() => withoutMissionPe(missing)).toThrow(/ajout introuvable/);
    const other = structuredClone(spec);
    const { path } = MISSION_PE_CONTRACT.restored[0]!;
    at(other, ...path.slice(0, -1))[path.at(-1)!] = 'autre';
    expect(() => withoutMissionPe(other)).toThrow(/changement introuvable/);
  });
});
