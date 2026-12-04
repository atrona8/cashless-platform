// Intégration (mission J, WP05 ; FR-002, FR-003, FR-004, NFR-003, SC-001) : en modèle PLATFORM, les achats d'UV
// passent par `C-CONVERSION` dans la même transaction ; en LEGACY, les lignes sont celles d'avant.
import { randomUUID } from 'node:crypto';
import { MyWalletStatementService } from '../../../src/statements/my-wallet-statement.service';
import type { LedgerCommand } from '../../../src/ledger/types';
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { PlatformWorld } from './platform-fixtures';

describe('achats d’UV par C-CONVERSION (modèle PLATFORM)', () => {
  let x: PlatformWorld;

  beforeAll(async () => {
    x = await PlatformWorld.create();
  }, 240_000);
  afterAll(async () => {
    await x.close();
  });

  const only = <T>(rows: T[]): T => {
    expect(rows).toHaveLength(1);
    return rows[0]!;
  };

  /** Recharge en espèces écrite par le moteur (même commande que le service du guichet). */
  function cashCommand(
    ledgerId: string,
    eventId: string,
    walletId: string,
    cashDesk: string,
    amount: bigint,
    type: 'TOPUP_CASH' = 'TOPUP_CASH',
  ): LedgerCommand {
    return {
      type,
      idempotencyKey: `test-cash:${randomUUID()}`,
      occurredAt: new Date(),
      source: 'ONLINE',
      ledgerId,
      eventId,
      currency: 'XOF',
      payload: { walletId, cashDesk, amount },
    };
  }

  it('recharge Wave confirmée : réception sur A-PSP-WAVE de la plateforme, conversion, portefeuille', async () => {
    const wallet = await x.wallet();
    const topup = await x.pw.topup({ method: 'WAVE', amount: 20_000, wallet });
    expect(topup.row.configurationId).toBe(x.p.waveConfigurationId);
    const out = await x.pw.pay(topup.row, { paymentRef: 'pay-conv-1' });
    expect(out).toMatchObject({ disposition: 'PROCESSED', outcome: 'CREDITED' });
    const tx = only(await x.pw.transactions(topup.row.topupId));
    expect(tx.type).toBe('TOPUP');

    const lines = await x.lines(tx.id);
    const conversion = lines.filter((l) => l.code === 'C-CONVERSION');
    // Deux temps dans la même transaction : l'argent entre (crédit), puis sort en UV (débit), net nul.
    expect(conversion.map((l) => l.amount).sort()).toEqual(['-20000', '20000'].sort());
    expect(conversion.reduce((sum, l) => sum + BigInt(l.amount), 0n)).toBe(0n);
    const psp = lines.find((l) => l.code === 'A-PSP-WAVE' && BigInt(l.amount) > 0n)!;
    expect(psp.amount).toBe('20000');
    // Titulaire de l'argent reçu : la plateforme.
    expect(psp.owner).toBe(x.p.platformPartyId);
    const walletLine = only(lines.filter((l) => l.purpose === 'WALLET_PAID'));
    const credited = -BigInt(walletLine.amount);
    expect(credited).toBe(BigInt(await x.pw.paidBalance(wallet.walletId)));
    // Le débit de C-CONVERSION égale ce qui est crédité au portefeuille (garde 2 de la base).
    expect(BigInt(conversion.find((l) => BigInt(l.amount) > 0n)!.amount)).toBe(credited);
    expect(await x.balance(x.p.ledgerId, 'C-CONVERSION')).toBeGreaterThanOrEqual(0n);

    // Relevé du festivalier : un mouvement par transaction, le montant converti en UV.
    const csv = await x.pw.tx.run(x.w.ops.a, () =>
      x.pw.sw.api.app
        .get(MyWalletStatementService, { strict: false })
        .csv(
          { operatorId: x.w.ops.a, customerId: wallet.customer.customerId } as never,
          wallet.walletId,
        ),
    );
    expect(csv).toContain('TOPUP');
    expect(csv).toContain(String(credited));
  });

  it('recharge en espèces : la dette du guichet est le solde de la caisse, titulaire = détenteur du guichet', async () => {
    const wallet = await x.wallet();
    const before = await x.balance(x.p.ledgerId, x.p.cashCode);
    const result = await x.pw.tx.run(x.w.ops.a, (client) =>
      x.engine.execute(
        client,
        cashCommand(x.p.ledgerId, x.p.eventId, wallet.walletId, x.p.cashSerial, 5000n),
      ),
    );
    expect(result.replayed).toBe(false);
    const lines = await x.lines(result.transactionId!);
    const cash = only(lines.filter((l) => l.code === x.p.cashCode));
    expect(cash.amount).toBe('5000');
    const [holder] = await ownerRows<{ desk: string }>('SELECT ledger_desk_holder($1) AS desk', [
      x.p.ledgerId,
    ]);
    expect(cash.owner).toBe(holder!.desk);
    expect(cash.owner).not.toBe(x.p.platformPartyId);
    expect(await x.balance(x.p.ledgerId, x.p.cashCode)).toBe(before + 5000n);
    expect(
      lines
        .filter((l) => l.code === 'C-CONVERSION')
        .map((l) => l.amount)
        .sort(),
    ).toEqual(['-5000', '5000'].sort());
  });

  it('annulation au guichet (contre-passation) : conversion et dette défaites, C-CONVERSION à 0', async () => {
    const wallet = await x.wallet();
    const cashBefore = await x.balance(x.p.ledgerId, x.p.cashCode);
    const written = await x.pw.tx.run(x.w.ops.a, (client) =>
      x.engine.execute(
        client,
        cashCommand(x.p.ledgerId, x.p.eventId, wallet.walletId, x.p.cashSerial, 7000n),
      ),
    );
    const reversal = await x.pw.tx.run(x.w.ops.a, (client) =>
      x.engine.execute(client, {
        type: 'REVERSAL',
        idempotencyKey: `test-reversal:${randomUUID()}`,
        occurredAt: new Date(),
        source: 'ONLINE',
        ledgerId: x.p.ledgerId,
        eventId: x.p.eventId,
        currency: 'XOF',
        reversesId: written.transactionId!,
        payload: {},
      }),
    );
    expect(reversal.replayed).toBe(false);
    expect(await x.balance(x.p.ledgerId, x.p.cashCode)).toBe(cashBefore);
    expect(await x.balance(x.p.ledgerId, 'C-CONVERSION')).toBe(0n);
    expect(await x.pw.paidBalance(wallet.walletId)).toBe(0);
  });

  it('NFR-003 : 100 rejeux du même paiement confirmé → une seule transaction, une seule conversion', async () => {
    const wallet = await x.wallet();
    const topup = await x.pw.topup({ method: 'WAVE', amount: 10_000, wallet });
    const notification = x.pw.notification(topup.row, { paymentRef: 'pay-replay-1' });
    for (let i = 0; i < 100; i += 1) {
      await x.pw.run(x.pw.input(topup.row, notification));
    }
    const tx = only(await x.pw.transactions(topup.row.topupId));
    const conversion = (await x.lines(tx.id)).filter((l) => l.code === 'C-CONVERSION');
    expect(conversion).toHaveLength(2);
    expect(
      await x.pw.count(`SELECT 1 FROM journal_transaction WHERE metadata->>'psp_topup_id' = $1`, [
        topup.row.topupId,
      ]),
    ).toBe(1);
    expect(await x.balance(x.p.ledgerId, 'C-CONVERSION')).toBe(0n);
  });

  it('même parcours sur un grand livre LEGACY : lignes d’avant, aucun C-CONVERSION', async () => {
    const wallet = await x.wallet({ legacy: true });
    const topup = await x.pw.topup({ method: 'WAVE', amount: 20_000, wallet });
    await x.pw.pay(topup.row, { paymentRef: 'pay-legacy-1' });
    const tx = only(await x.pw.transactions(topup.row.topupId));
    const lines = await x.lines(tx.id);
    expect(lines.some((l) => l.code === 'C-CONVERSION')).toBe(false);
    expect(lines.some((l) => l.purpose === 'WALLET_PAID' && BigInt(l.amount) < 0n)).toBe(true);
    expect(lines.find((l) => l.code === 'A-PSP-WAVE' && BigInt(l.amount) > 0n)!.amount).toBe(
      '20000',
    );
    // Aucun compte C-CONVERSION dans un grand livre LEGACY.
    expect(
      await x.pw.count(`SELECT 1 FROM account WHERE ledger_id = $1 AND code = 'C-CONVERSION'`, [
        x.pw.ev.ledgerId,
      ]),
    ).toBe(0);
  });

  it('la base refuse un TOPUP PLATFORM sans conversion ou dont C-CONVERSION n’est pas soldé', async () => {
    const wallet = await x.wallet();
    const ids = await ownerRows<{ psp: string; conv: string; wal: string }>(
      `SELECT (SELECT id FROM account WHERE ledger_id = $1 AND code = 'A-PSP-WAVE') AS psp,
              (SELECT id FROM account WHERE ledger_id = $1 AND code = 'C-CONVERSION') AS conv,
              (SELECT id FROM account WHERE wallet_id = $2 AND purpose = 'WALLET_PAID') AS wal`,
      [x.p.ledgerId, wallet.walletId],
    );
    const { psp, conv, wal } = ids[0]!;
    const post = (lines: [string, number][]) =>
      withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.w.ops.a]);
        return db.query(
          `SELECT post_transaction($1, 'TOPUP', $2, now(), 'PSP_WEBHOOK', $3::jsonb)`,
          [
            x.p.ledgerId,
            `test-refusal:${randomUUID()}`,
            JSON.stringify(lines.map(([account_id, amount]) => ({ account_id, amount }))),
          ],
        );
      });
    // UV créditées sans aucun passage par C-CONVERSION.
    await expect(
      post([
        [psp, 1000],
        [wal, -1000],
      ]),
    ).rejects.toMatchObject({ code: 'CL001', message: expect.stringContaining('UV sans') });
    // C-CONVERSION non soldé (net −1) : refusé par le contrôle de solde net CL007 de la base.
    await expect(
      post([
        [psp, 1000],
        [conv, -1000],
        [wal, -1000],
        [conv, 1000],
        [conv, -1],
        [psp, 1],
      ]),
    ).rejects.toMatchObject({ code: 'CL007' });
  });
});
