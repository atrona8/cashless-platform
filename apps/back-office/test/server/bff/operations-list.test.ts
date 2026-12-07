// Liste fermée : le registre du code est EXACTEMENT la liste de contracts/bff-operations.md (24 du premier lot +
// 27 du second) ; ajouter ou retirer une opération sans mettre à jour le contrat fait échouer ce test (C-001).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BFF_OPERATIONS } from '@/server/bff/operations';

const FIRST_LOT = [
  'getStaffProfile',
  'listEvents',
  'getEvent',
  'getResolvedEventConfig',
  'listEventSales',
  'getSale',
  'listAnomalies',
  'classifyAnomaly',
  'searchMedia',
  'getWalletOverview',
  'searchCustomerByPhone',
  'listDevices',
  'getDevice',
  'listPhoneModels',
  'listApprovalRequests',
  'getApprovalRequest',
  'getPartyStatement',
  'getEventRemainingBalances',
  'listCashSessions',
  'getCashSession',
  'listPayoutEntitlements',
  'listPayouts',
  'getLedgerReconciliation',
  'exportAccounting',
];

const MISSION = resolve(__dirname, '../../../../../kitty-specs/back-office-ecritures-01M90MS5');
const doc = readFileSync(resolve(MISSION, 'contracts/bff-operations.md'), 'utf8');
// Lignes de table : | Famille | `operationId` | `METHODE chemin` | É | rôles |
const rows = [...doc.matchAll(/^\|[^|]*\|\s*`(\w+)`\s*\|\s*`(GET|POST) ([^`]+)`\s*\|([^|]*)\|/gm)];

describe('liste fermée du relais : égalité avec contracts/bff-operations.md', () => {
  it('le contrat du second lot liste 27 opérations', () => {
    expect(rows).toHaveLength(27);
  });

  it('registre = 24 opérations du premier lot + 27 du contrat, ni plus ni moins', () => {
    const expected = [...FIRST_LOT, ...rows.map((r) => r[1]!)].sort();
    expect(expected).toHaveLength(51);
    expect(Object.keys(BFF_OPERATIONS).sort()).toEqual(expected);
  });

  it.each(rows.map((r) => [r[1]!, r[2]!, r[3]!, r[4]!.trim() === 'É'] as const))(
    '%s : méthode, chemin et marque d’écriture conformes au contrat',
    (name, method, path, isWrite) => {
      const op = BFF_OPERATIONS[name as keyof typeof BFF_OPERATIONS] as {
        method: string;
        path: string;
        write?: true;
        idempotent?: true;
      };
      expect(op.method).toBe(method);
      expect(op.path).toBe(path);
      expect(op.write === true).toBe(isWrite);
      expect(op.idempotent === true).toBe(isWrite);
    },
  );

  it('classifyAnomaly et blacklistMedia passent sous la garde', () => {
    expect(BFF_OPERATIONS.classifyAnomaly.write).toBe(true);
    expect(BFF_OPERATIONS.blacklistMedia.write).toBe(true);
  });

  it('corps : recoverMedia sans corps, importAccountStatement en CSV avec ses trois paramètres', () => {
    expect(BFF_OPERATIONS.recoverMedia.body).toBe('none');
    expect(BFF_OPERATIONS.importAccountStatement.body).toBe('csv');
    expect([...BFF_OPERATIONS.importAccountStatement.query]).toEqual([
      'source',
      'statement_date',
      'closing_balance',
    ]);
  });
});
