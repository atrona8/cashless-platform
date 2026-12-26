// Mission 9b, WP14 (FR-024, preuve de bout en bout après consolidation) : ni `approval_request` exposé par l'API ni
// `audit_log` ne portent un IBAN ou un numéro de paiement en clair.
//   - Versements (WP08) : IBAN et numéro masqués dans la demande exposée et dans l'audit : le test passe.
//   - Les blocs des remboursements de solde (`WALLET_REFUND`, demandes de remboursement du back-office) sont retirés
//     avec leur domaine (mission B, ADR-302, C-006).
import { ownerRows } from '../../support/media-fixtures';
import { PayoutWorld, IBAN, MSISDN } from '../payouts/payout-fixtures';

jest.setTimeout(600_000);

describe('versements : ni IBAN ni numéro en clair (WP08, FR-024)', () => {
  let p: PayoutWorld;
  beforeAll(async () => {
    p = await PayoutWorld.create();
  }, 300_000);
  afterAll(async () => p.close());

  it('demande exposée et audit d’un lot par virement et par Wave : valeurs masquées', async () => {
    const m1 = await p.payee('PLATFORM', 10_000);
    const m2 = await p.payee('LEGAL', 10_000);
    const { id } = await p.batch([
      p.line(m1, 1_000, { method: 'BANK_TRANSFER', iban: IBAN, msisdn: undefined }),
      p.line(m2, 1_000),
    ]);
    // OP-N391 : l'organisateur ne voit plus la demande ; le masquage se prouve sur une liste qui la
    // porte, celle de l'administrateur du prestataire.
    const hidden = await p.bo('GET', '/approval-requests', p.organizerAdmin2);
    expect(hidden.status).toBe(200);
    expect(JSON.stringify(hidden.body)).not.toContain(id);
    const exposed = await p.bo('GET', '/approval-requests', p.operatorAdmin2);
    expect(exposed.status).toBe(200);
    const text = JSON.stringify(exposed.body);
    expect(text).toContain(id);
    expect(text).not.toContain(IBAN);
    expect(text).not.toContain(MSISDN);
    const audit = await ownerRows<{ n: number }>(
      `SELECT count(*)::int AS n FROM audit_log WHERE (before::text LIKE ANY($1) OR after::text LIKE ANY($1))
          AND (after->>'target_id' = $2 OR before->>'target_id' = $2 OR object_id = $2)`,
      [[`%${IBAN}%`, `%${MSISDN}%`], p.ledger],
    );
    expect(audit[0]!.n).toBe(0);
  });
});
