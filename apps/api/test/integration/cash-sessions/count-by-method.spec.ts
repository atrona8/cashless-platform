// Comptage par moyen « Autre », à l'aveugle (mission RS, WP09 ; FR-110 ; ADR-351 ; SPEC §11.2), et
// comptage de SA session par le caissier (SPEC §3.3, §5.3). HTTPS de test, vraie base du lot,
// achats réels de `createDeskTopup`.
import 'reflect-metadata';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { createMethodWorld, other, type Desk, type MethodWorld } from './method-fixtures';

jest.setTimeout(300_000);

let m: MethodWorld;
beforeAll(async () => {
  m = await createMethodWorld();
});
afterAll(async () => {
  await m?.c.close();
});

const counts = async (id: string) =>
  (
    await ownerRows<{ n: number }>(
      'SELECT count(*)::int AS n FROM cash_session_count WHERE cash_session_id = $1',
      [id],
    )
  )[0]!.n;

/** Session à 3 000 en espèces, 4 111 par Wave et 2 222 sur TPE (théoriques : canaris). */
const sold = async (): Promise<Desk> => {
  const desk = await m.desk();
  await m.sell(desk, 3000, null);
  await m.sell(desk, 4111, 'WAVE');
  await m.sell(desk, 2222, 'CARD_TPE');
  return desk;
};

describe('déclaration par moyen au comptage', () => {
  it('deux moyens : déclarés écrits, réponse conforme au contrat et aveugle', async () => {
    const desk = await sold();
    const res = await m.count(desk, 2900, [other('WAVE', 4000), other('CARD_TPE', 2500)]);
    expect(res.status).toBe(200);
    expect(contractViolations('CashSession', res.body)).toEqual([]);
    expect(res.body).toMatchObject({ expected_amount: null, difference: null, other_lines: null });
    expect(await m.declared(desk.id)).toEqual([
      { count_no: 1, other_method: 'CARD_TPE', amount: '2500' },
      { count_no: 1, other_method: 'WAVE', amount: '4000' },
    ]);
    const [audit] = await ownerRows<{ after: Record<string, unknown> }>(
      `SELECT after FROM audit_log WHERE action = 'CASH_SESSION_COUNTED' AND object_id = $1`,
      [desk.id],
    );
    expect(audit!.after.other_totals).toEqual([
      { other_method: 'WAVE', amount: '4000' },
      { other_method: 'CARD_TPE', amount: '2500' },
    ]);
  });

  it('sans other_totals : comptage accepté, aucune déclaration', async () => {
    const desk = await sold();
    const res = await m.count(desk, 3000);
    expect(res.status).toBe(200);
    expect(res.body.other_lines).toBeNull();
    expect(await m.declared(desk.id)).toEqual([]);
  });

  it.each([
    ['moyen en double', [other('WAVE', 1), other('WAVE', 2)]],
    ['moyen inconnu', [other('CHEQUE', 1)]],
    ['moyen hérité de Object', [other('constructor', 1)]],
    ['montant négatif', [other('WAVE', -1)]],
    ['montant décimal', [other('WAVE', 1.5)]],
    ['champ étranger', [{ other_method: 'WAVE', amount: 1, expected_amount: 1 }]],
    ['montant en texte', [{ other_method: 'WAVE', amount: '1' }]],
    ['pas un tableau', { WAVE: 1 }],
    ['null', null],
    ['six éléments', Array.from({ length: 6 }, () => other('WAVE', 1))],
    ['total positif d’un moyen sans achat', [other('BANK_TRANSFER', 50)]],
    ['doublon à zéro d’un moyen sans achat', [other('OTHER', 0), other('OTHER', 0)]],
    ['moyen hérité de Object à zéro', [other('toString', 0)]],
  ])('%s : 422, rien d’écrit', async (_label, others) => {
    const desk = await sold();
    const res = await m.count(desk, 3000, others);
    expect([res.status, res.body.code]).toEqual([422, 'VALIDATION_FAILED']);
    expect(await counts(desk.id)).toBe(0);
    expect(await m.declared(desk.id)).toEqual([]);
  });

  it('zéro pour un moyen sans achat : accepté, rien d’écrit pour ce moyen', async () => {
    const desk = await sold();
    const res = await m.count(desk, 3000, [other('WAVE', 4111), other('BANK_TRANSFER', 0)]);
    expect(res.status).toBe(200);
    expect(await m.declared(desk.id)).toEqual([
      { count_no: 1, other_method: 'WAVE', amount: '4111' },
    ]);
  });

  it('aveugle : comptage, lecture et erreur ne donnent au caissier ni théorique ni écart par moyen', async () => {
    const desk = await sold();
    const counted = await m.count(desk, 100, [other('WAVE', 7), other('CARD_TPE', 8)]);
    const read = await m.get(`/cash-sessions/${desk.id}`, desk.opener);
    const refused = await m.count(desk, 100, [other('OTHER', 9)]);
    expect([counted.status, read.status, refused.status]).toEqual([200, 200, 422]);
    for (const res of [counted, read, refused]) {
      expect(res.text).not.toMatch(/:-?(4111|2222|4104|2214)[,}]/);
      expect(res.body.other_lines ?? null).toBeNull();
    }
    // Le SUPERVISOR lit les déclarés d'une session ouverte, jamais le théorique.
    const manager = await m.get(`/cash-sessions/${desk.id}`, m.c.w.supervisorA);
    expect(manager.body.other_lines).toEqual([
      { other_method: 'CARD_TPE', amount: 8, expected_amount: null, difference: null },
      { other_method: 'WAVE', amount: 7, expected_amount: null, difference: null },
    ]);
    expect(manager.text).not.toMatch(/:-?(4111|2222)[,}]/);
    const list = await m.get(`/events/${m.c.w.ids.eventA}/cash-sessions`, desk.opener);
    expect(list.status).toBe(403);
  });

  it('rejeu de la clé : même réponse, une seule écriture', async () => {
    const desk = await sold();
    const key = m.c.seqKey(desk.device);
    const body = [other('WAVE', 4111)];
    const first = await m.count(desk, 3000, body, desk.opener, key);
    const again = await m.count(desk, 3000, body, desk.opener, key);
    expect([again.status, again.body]).toEqual([200, first.body]);
    expect(await counts(desk.id)).toBe(1);
    expect(await m.declared(desk.id)).toHaveLength(1);
  });
});

describe('un caissier ne compte que sa session', () => {
  it('CASHIER d’un autre : 403, rien d’écrit', async () => {
    const desk = await sold();
    const res = await m.count(desk, 3000, [other('WAVE', 4111)], m.cashier2);
    expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
    expect(await counts(desk.id)).toBe(0);
    expect(await m.declared(desk.id)).toEqual([]);
  });

  it('SUPERVISOR de l’événement : compte celle d’un caissier absent, audit en SUPERVISOR', async () => {
    const desk = await sold();
    const res = await m.count(desk, 3000, [other('WAVE', 4111)], m.c.w.supervisorA);
    expect(res.status).toBe(200);
    expect(res.body.last_count.counted_by).toBe(m.c.w.supervisorA.userId);
    expect(
      await ownerRows(
        `SELECT actor_role FROM audit_log WHERE action = 'CASH_SESSION_COUNTED' AND object_id = $1`,
        [desk.id],
      ),
    ).toEqual([{ actor_role: 'SUPERVISOR' }]);
  });

  it('caissier chez l’organisateur et superviseur de l’événement : audité en SUPERVISOR', async () => {
    const { w } = m.c;
    // Sur le même événement, la base refuse le cumul (CL089) ; il reste possible à deux portées.
    const both = await withOwner((db) =>
      w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [
          { role: 'CASHIER', scopeType: 'ORGANIZER', scopeId: w.ids.organizerA },
          { role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: w.ids.eventA },
        ],
      }),
    );
    const desk = await sold();
    expect((await m.count(desk, 3000, undefined, both)).status).toBe(200);
    expect(
      await ownerRows(
        `SELECT actor_role FROM audit_log WHERE action = 'CASH_SESSION_COUNTED' AND object_id = $1`,
        [desk.id],
      ),
    ).toEqual([{ actor_role: 'SUPERVISOR' }]);
  });
});
