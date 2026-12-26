// Intégration : OP-N391 (mission MU), qui ferme la borne OP-N160 (b). L'organisateur n'a plus de
// rôle de versement (SPEC §11.4) : il ne voit plus la demande d'un lot, ni par sa lecture ni dans
// la liste, et ne peut toujours ni la décider, ni l'exporter.
import { ownerRows } from '../../support/media-fixtures';
import { IBAN, PayoutWorld } from './payout-fixtures';

jest.setTimeout(120_000);

describe('lot de versements et organisateur (OP-N391)', () => {
  let p: PayoutWorld;
  beforeAll(async () => {
    p = await PayoutWorld.create();
  }, 240_000);
  afterAll(async () => {
    await p.close();
  });

  const OPERATOR_MSISDN = '+221770000009';

  it('ni lecture, ni liste, ni décision, ni export', async () => {
    const royalty = await p.payee('PLATFORM', 5_000);
    const legal = await p.payee('LEGAL', 4_000);
    const asked = await p.request([
      p.line(royalty, 1_000, { method: 'BANK_TRANSFER', msisdn: undefined, iban: IBAN }),
      p.line(legal, 1_000, { msisdn: OPERATOR_MSISDN }),
    ]);
    expect(asked.status).toBe(202);
    const id = String(asked.body.approval_request_id);
    const before = await p.txCount('PAYOUT_INITIATED');

    for (const one of [p.w.organizerAdminA, p.organizerAdmin2]) {
      const read = await p.bo('GET', `/approval-requests/${id}`, one);
      expect([read.status, read.body.code]).toEqual([404, 'NOT_FOUND']);
      const list = await p.bo('GET', '/approval-requests?limit=200', one);
      expect(list.status).toBe(200);
      expect(list.text).not.toContain(id);
      for (const text of [read.text, list.text]) {
        expect(text).not.toContain(IBAN);
        expect(text).not.toContain(OPERATOR_MSISDN);
        expect(text).not.toContain('770000009');
        expect(text).not.toContain('enc:v1:');
      }
      // Sans décision possible : approuver et refuser rendent 403, la demande reste PENDING.
      expect((await p.approve(id, one)).status).toBe(403);
      const rejected = await p.bo('POST', `/approval-requests/${id}/reject`, one, {
        note: 'Non conforme',
      });
      expect(rejected.status).toBe(403);
      const exported = await p.bo('GET', `/ledgers/${p.ledger}/payout-batches/${id}/export`, one);
      expect(exported.status).toBe(403);
      expect(exported.text).not.toContain(IBAN);
      expect(exported.text).not.toContain(OPERATOR_MSISDN);
    }

    // L'administrateur du prestataire, lui, la lit et la voit dans sa liste.
    const state = await p.bo('GET', `/approval-requests/${id}`, p.w.operatorAdminA);
    expect(state.body.status).toBe('PENDING');
    expect((await p.bo('GET', '/approval-requests?limit=200', p.w.operatorAdminA)).text).toContain(
      id,
    );
    expect(await p.txCount('PAYOUT_INITIATED')).toBe(before);
    expect(await p.payoutsOf(id)).toHaveLength(0);
    const decisions = await ownerRows<{ n: number }>(
      `SELECT count(*)::int AS n FROM audit_log
        WHERE object_id = $1 AND action IN ('APPROVAL_APPROVED', 'APPROVAL_REJECTED', 'APPROVAL_FAILED')`,
      [id],
    );
    expect(decisions[0]!.n).toBe(0);
  });
});
