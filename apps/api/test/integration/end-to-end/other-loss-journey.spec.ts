// Parcours complet des pertes « Autre » (mission PE, WP06 ; SC-001 à SC-003 ; ADR-427, ADR-477 ;
// SPEC §11.3). Les gestes passent par HTTP (API en processus, `supertest`) : achats au guichet,
// comptage, fermeture, import du relevé, rapprochement, perte simple ou groupée, annulation. La
// base n'est lue que pour vérifier. L'ouverture de caisse et les terminaux viennent des mondes de
// test. Règle jugée : une fois les achats soldés, le payeur supporte l'argent jamais arrivé.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ownerRows as rows } from '../../support/media-fixtures';
import { createPeWorld, type Desk, type PeWorld } from '../other-payments/pe-fixtures';

jest.setTimeout(300_000);

let p: PeWorld;

beforeAll(async () => {
  p = await createPeWorld();
});
afterAll(async () => {
  await p?.close();
});

/** Geste sur les achats d'une caisse, désignés par leur rang (0, 1, 2). */
type Step =
  | { arrive: number }
  | { group: number }
  | { simple: number; amount: number }
  | { cancel: number }
  | { refusedSimple: number }
  | { refusedGroup: true }
  | { refusedMatch: number };

interface Journey {
  name: string;
  /** Total Wave déclaré au comptage, pour trois achats de 100. */
  declared: number;
  steps: Step[];
  /** Charge finale attendue du payeur : l'argent jamais arrivé, sauf au-delà du total déclaré (ADR-478). */
  never: number;
  /** Achats ni rapprochés ni en perte à la fin (0 par défaut). */
  left?: number;
}

const JOURNEYS: Journey[] = [
  { name: 'déclaré 100, aucun n’arrive', declared: 100, steps: [{ group: 100 }], never: 300 },
  { name: 'déclaré 200, aucun n’arrive', declared: 200, steps: [{ group: 200 }], never: 300 },
  {
    // ADR-478 : le total déclaré fait foi, la charge de la fermeture (200) ne baisse pas.
    name: 'deux arrivent pour 100 déclarés, un seul manque',
    declared: 100,
    steps: [{ arrive: 0 }, { arrive: 1 }, { refusedSimple: 2 }],
    never: 200,
    left: 1,
  },
  {
    name: 'deux arrivent, perte simple partielle sur le dernier',
    declared: 250,
    steps: [{ arrive: 0 }, { refusedSimple: 1 }, { arrive: 1 }, { simple: 2, amount: 50 }],
    never: 100,
  },
  {
    name: 'perte groupée, puis un achat arrive : annulation, rapprochement, nouvelle perte',
    declared: 200,
    steps: [{ group: 200 }, { refusedMatch: 0 }, { cancel: 0 }, { arrive: 0 }, { group: 100 }],
    never: 200,
  },
  {
    name: 'le même argent, arrivé avant la perte',
    declared: 200,
    steps: [{ arrive: 0 }, { group: 100 }],
    never: 200,
  },
  {
    name: 'deux achats arrivent tard, l’un après l’autre : deux annulations',
    declared: 200,
    steps: [
      { group: 200 },
      { cancel: 0 },
      { arrive: 0 },
      { group: 100 },
      { cancel: 1 },
      { arrive: 1 },
      { refusedGroup: true },
      { refusedSimple: 2 },
    ],
    never: 100,
    left: 1,
  },
  {
    name: 'sans manque : trois pertes simples, le troisième arrive ensuite',
    declared: 300,
    steps: [
      { simple: 0, amount: 100 },
      { simple: 1, amount: 100 },
      { simple: 2, amount: 100 },
      { cancel: 2 },
      { arrive: 2 },
    ],
    never: 200,
  },
  {
    name: 'sans manque : rapprochement, pertes et annulation mêlés',
    declared: 300,
    steps: [
      { arrive: 1 },
      { simple: 0, amount: 100 },
      { simple: 2, amount: 100 },
      { cancel: 2 },
      { arrive: 2 },
    ],
    never: 100,
  },
  {
    name: 'tout arrive après les pertes : le payeur ne supporte rien',
    declared: 300,
    steps: [
      { simple: 0, amount: 100 },
      { simple: 1, amount: 100 },
      { simple: 2, amount: 100 },
      { cancel: 1 },
      { cancel: 0 },
      { arrive: 0 },
      { cancel: 2 },
      { arrive: 2 },
      { arrive: 1 },
    ],
    never: 0,
  },
];

/** L'argent d'un achat arrive : relevé CSV importé, puis ligne rapprochée à la main. */
async function arrive(amount: number, txId: string): Promise<void> {
  const { w } = p.x.c;
  const [account] = await rows<{ id: string }>(
    `SELECT id FROM account WHERE ledger_id = $1 AND code = 'A-AUTRE-WAVE'`,
    [w.ids.ledgerA],
  );
  const ref = randomUUID();
  const imported = await request(p.x.c.app.getHttpServer())
    .post(
      `/v1/ledgers/${w.ids.ledgerA}/accounts/${account!.id}/statements` +
        `?source=wave&statement_date=2026-01-31&closing_balance=${amount}`,
    )
    .set('Authorization', `Bearer ${w.operatorAdminA.token}`)
    .set('Idempotency-Key', randomUUID())
    .set('Content-Type', 'text/csv')
    .send(`external_ref;value_date;amount;currency\r\n${ref};2026-01-10;${amount};XOF\r\n`);
  expect([imported.status, imported.body.lines_created, imported.body.lines_matched]).toEqual([
    201, 1, 0,
  ]);
  const [line] = await rows<{ id: string }>(
    'SELECT id::text FROM external_statement_line WHERE external_ref = $1',
    [ref],
  );
  const matched = await p.x.match(line!.id, { transaction_id: txId });
  expect([matched.status, matched.body.code]).toEqual([200, undefined]);
}

/** Refus : réponse attendue, et rien d'écrit. */
async function refused(send: () => Promise<request.Response>): Promise<void> {
  const before = await p.written();
  const res = await send();
  expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
  expect(await p.written()).toEqual(before);
}

async function play(desk: Desk, step: Step): Promise<void> {
  const line = (n: number) => desk.purchases[n]!;
  if ('arrive' in step) return arrive(line(step.arrive).amount, line(step.arrive).txId);
  if ('group' in step) {
    const done = await p.execute(p.requestGroup(desk));
    expect(done.payload.amount).toBe(step.group);
    return;
  }
  if ('simple' in step) {
    await p.execute(p.requestSimple(line(step.simple), step.amount));
    return;
  }
  if ('cancel' in step) {
    await p.execute(p.requestCancel((await p.lossTx(line(step.cancel)))!));
    return;
  }
  if ('refusedSimple' in step) return refused(() => p.requestSimple(line(step.refusedSimple)));
  if ('refusedGroup' in step) return refused(() => p.requestGroup(desk));
  await refused(async () => {
    const statement = await p.x.statementLine(line(step.refusedMatch).amount);
    return p.x.match(statement, { transaction_id: line(step.refusedMatch).txId });
  });
}

/** Grand livre équilibré, et soldes tenus égaux à la somme des lignes. */
async function balanced(): Promise<void> {
  const [r] = await rows<{ total: string; drift: string }>(
    `SELECT (SELECT coalesce(sum(x.amount), 0) FROM posting x
               JOIN account a ON a.id = x.account_id WHERE a.ledger_id = $1)::text AS total,
            (SELECT count(*) FROM account a JOIN account_balance b ON b.account_id = a.id
              WHERE a.ledger_id = $1 AND NOT a.hot
                AND b.balance <> (SELECT coalesce(sum(x.amount), 0) FROM posting x
                                   WHERE x.account_id = a.id))::text AS drift`,
    [p.x.c.w.ids.ledgerA],
  );
  expect(r).toEqual({ total: '0', drift: '0' });
}

it.each(JOURNEYS)(
  '$name : payeur chargé de $never',
  async ({ declared, steps, never, left: expected = 0 }) => {
    const payerBefore = await p.payer();
    const transitBefore = await p.x.balance('A-TRANSIT');
    const desk = await p.closedDesk(3, declared);
    for (const step of steps) {
      await play(desk, step);
      await balanced();
    }
    expect((await p.payer()) - payerBefore).toBe(never);
    // Il reste en transit, pour ce guichet, l'argent réellement arrivé.
    expect((await p.x.balance('A-TRANSIT')) - transitBefore).toBe(300 - never);

    // SC-002 : un achat ni rapproché ni en perte n'a plus d'argent en jeu (OP-N468).
    const gaps = await p.x.gaps(p.x.c.w.operatorAdminA, '?limit=200');
    expect(gaps.status).toBe(200);
    const left = gaps.body.data.filter(
      (g: { cash_session_id: string }) => g.cash_session_id === desk.id,
    );
    expect(left).toHaveLength(expected);
    for (const gap of left) expect([gap.loss_mode, gap.loss_max_amount]).toEqual(['NONE', 0]);
  },
);

it('journal d’audit : chaque demande et chaque validation, sans donnée du payeur', async () => {
  const desk = await p.closedDesk(2, 100);
  const ids: string[] = [];
  const run = async (sent: Promise<request.Response>) => {
    ids.push((await p.execute(sent)).approval_request_id);
  };
  await run(p.requestGroup(desk));
  await run(p.requestCancel((await p.lossTx(desk.purchases[0]!))!));
  const single = await p.closedDesk(1, 100);
  await run(p.requestSimple(single.purchases[0]!));
  const audit = await rows<{ action: string; object_id: string; after: string }>(
    `SELECT action, object_id::text, after::text FROM audit_log
      WHERE object_type = 'approval_request' AND object_id::text = ANY ($1)`,
    [ids],
  );
  expect(audit.map((a) => `${a.object_id} ${a.action}`).sort()).toEqual(
    ids.flatMap((id) => [`${id} APPROVAL_EXECUTED`, `${id} APPROVAL_REQUESTED`]).sort(),
  );
  for (const { after } of audit) expect(after).not.toMatch(/msisdn|phone|wallet|media|customer/i);
});
