// Intégration : écriture de versement liée à son ordre (mission AL, lot WP23 ; ADR-448, OP-N420).
// Les attaques passent par une VRAIE connexion `cashless_app`, avec `COMMIT` : c'est la voie d'une
// API compromise (pas de `SET ROLE`). Les parcours normaux passent par les routes.
import { randomUUID } from 'node:crypto';
import { APP_URL, connect, withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { PayoutWorld, type Payee } from './payout-fixtures';

jest.setTimeout(240_000);

// EDGE_SYNC est refusé à ce rôle avant tout contrôle (0060) : il ne prouverait rien ici.
const SOURCES = ['ONLINE', 'OFFLINE_SYNC', 'BATCH', 'PSP_WEBHOOK', 'BACKOFFICE'];
const PAYOUT_TYPES = ['PAYOUT_INITIATED', 'PAYOUT_CONFIRMED', 'PAYOUT_FAILED'];

describe('écriture de versement liée à son ordre (vraie connexion cashless_app)', () => {
  let p: PayoutWorld;
  let platform: Payee;
  let payout = '';
  let pending = '';
  let origin = '';
  let bank = '';
  let wave = '';
  let otherClaim = '';
  let suspense = '';
  let types: string[] = [];

  beforeAll(async () => {
    p = await PayoutWorld.create();
    platform = await p.payee('PLATFORM', 9_000);
    await p.payee('LEGAL', 4_000);
    const account = async (code: string) =>
      (
        await ownerRows<{ id: string }>(
          'SELECT id FROM account WHERE ledger_id = $1 AND code = $2',
          [p.ledger, code],
        )
      )[0]!.id;
    pending = await account('L-VERS-ENCOURS');
    origin = await account('L-PLT-VERS');
    otherClaim = await account('L-LEGAL-CASSE');
    bank = await account('A-BANQUE');
    wave = await account('A-PSP-WAVE');
    suspense = await account('S-ATTENTE');
    // Argent disponible : sans lui, une écriture forgée serait refusée pour solde (CL007) et ne
    // prouverait rien.
    await p.fund('A-BANQUE', -50_000);
    await p.fund('A-PSP-WAVE', -50_000);
    const { id } = await p.batch([p.line(platform, 4_000)]);
    payout = (await p.payoutsOf(id))[0]!.id;
    const [constraint] = await ownerRows<{ def: string }>(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
        WHERE conname = 'journal_transaction_type_check'`,
    );
    types = [...constraint!.def.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]!);
  }, 240_000);
  afterAll(async () => {
    await p.close();
  });

  /** Écrit par `post_transaction` et valide la transaction : « COMMITTED » ou le SQLSTATE. */
  async function attack(
    type: string,
    lines: Array<[string, number]>,
    source = 'BACKOFFICE',
    before?: string,
    operator?: string,
    key = `attack:${randomUUID()}`,
  ): Promise<string> {
    const db = await connect(APP_URL);
    try {
      await db.query('BEGIN');
      await db.query(`SELECT set_config('app.operator_id', $1, true)`, [operator ?? p.w.ops.a]);
      if (before) await db.query(before);
      const two = source === 'BACKOFFICE';
      await db.query(
        `SELECT post_transaction($1, $2, $3, clock_timestamp(), $4, $5::jsonb, $6, NULL, $7, $8)`,
        [
          p.ledger,
          type,
          key,
          source,
          JSON.stringify(lines.map(([account_id, amount]) => ({ account_id, amount }))),
          p.w.ids.eventA,
          two ? p.w.operatorAdminA.userId : null,
          two ? p.w.platformAdmin.userId : null,
        ],
      );
      await db.query('COMMIT');
      return 'COMMITTED';
    } catch (e) {
      await db.query('ROLLBACK').catch(() => undefined);
      return (e as { code: string }).code;
    } finally {
      await db.end();
    }
  }

  // Borné au grand livre du test, que toutes les tentatives visent (`post_transaction($1 = p.ledger)`,
  // y compris sous la session d'un autre prestataire) : les suites voisines écrivent en parallèle.
  const snapshot = () =>
    withOwner(async (db) => {
      const { rows } = await db.query<{ s: string }>(
        `SELECT (SELECT count(*) FROM journal_transaction WHERE ledger_id = $2) || '/' ||
                (SELECT sum(balance) FILTER (WHERE account_id = $1) FROM account_balance) || '/' ||
                (SELECT string_agg(status, ',' ORDER BY id) FROM payout WHERE ledger_id = $2) AS s`,
        [pending, p.ledger],
      );
      return rows[0]!.s;
    });

  /** Toutes les tentatives sont refusées (`CL001`, sauf code dit) et rien n'a changé. */
  async function refused(
    attempts: Array<[string, () => Promise<string>]>,
    codes: Record<string, string> = {},
  ): Promise<void> {
    const before = await snapshot();
    const got: Array<[string, string]> = [];
    for (const [label, attempt] of attempts) got.push([label, await attempt()]);
    expect(got).toEqual(attempts.map(([label]) => [label, codes[label] ?? 'CL001']));
    expect(await snapshot()).toBe(before);
  }

  it('une écriture PAYOUT_* sans ordre est refusée, sous chaque source', async () => {
    const lines: Record<string, Array<[string, number]>> = {
      PAYOUT_INITIATED: [
        [origin, 1_000],
        [pending, -1_000],
      ],
      PAYOUT_CONFIRMED: [
        [pending, 1_000],
        [bank, -1_000],
      ],
      PAYOUT_FAILED: [
        [pending, 1_000],
        [origin, -1_000],
      ],
    };
    for (const type of PAYOUT_TYPES)
      for (const source of SOURCES)
        await refused([[`${type}/${source}`, () => attack(type, lines[type]!, source)]]);
  });

  it('un résultat écrit à la main pour un ordre ouvert est refusé : bon montant ou non', async () => {
    const results: Array<[string, () => Promise<string>]> = [];
    for (const [type, credit] of [
      ['PAYOUT_CONFIRMED', wave],
      ['PAYOUT_FAILED', origin],
    ] as const)
      for (const [label, amount, account] of [
        ['exact', 4_000, credit],
        ['autre montant', 3_999, credit],
        ['autre compte', 4_000, otherClaim],
      ] as const)
        results.push([
          `${type}/${label}`,
          () =>
            attack(type, [
              [pending, amount],
              [account, -amount],
            ]),
        ]);
    await refused(results);
  });

  it('les lignes inverses d’un PAYOUT_INITIATED sont refusées sous chaque autre type', async () => {
    const others = types.filter((t) => t !== 'PAYOUT_INITIATED' && t !== 'REVERSAL');
    expect(others).toEqual(
      expect.arrayContaining(['PURCHASE', 'PAYOUT_FAILED', 'MERCHANT_DEBT_TRANSFER']),
    );
    await refused(
      others.map((t) => [
        t,
        () =>
          attack(
            t,
            [
              [pending, 4_000],
              [origin, -4_000],
            ],
            // L'achat « Autre » n'existe qu'en ligne (CL093) : sous sa source, il atteint la règle.
            t === 'TOPUP_OTHER' ? 'ONLINE' : 'BACKOFFICE',
          ),
      ]),
      // Refusé plus tôt par sa date d'ouverture (0107) : la règle du compte est jouée en pgTAP.
      { DESK_DEBT_TO_OPERATOR: 'CL019' },
    );
  });

  it('seuls les types PAYOUT_* touchent le compte des versements en cours, dans les deux sens', async () => {
    await refused(
      ['PURCHASE', 'CASH_DEPOSIT', 'PITCH_FEE'].flatMap((t) =>
        [1, -1].map((sign): [string, () => Promise<string>] => [
          `${t}/${sign}`,
          () =>
            attack(
              t,
              [
                [pending, sign * 100],
                [otherClaim, -sign * 100],
              ],
              'ONLINE',
            ),
        ]),
      ),
    );
  });

  it('des contraintes rendues immédiates par l’appelant ne changent rien', async () => {
    await refused([
      [
        'PAYOUT_CONFIRMED',
        () =>
          attack(
            'PAYOUT_CONFIRMED',
            [
              [pending, 4_000],
              [wave, -4_000],
            ],
            'BACKOFFICE',
            'SET CONSTRAINTS ALL IMMEDIATE',
          ),
      ],
    ]);
  });

  it('le rôle applicatif ne peut écrire aucun ordre de versement', async () => {
    const db = await connect(APP_URL);
    try {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [p.w.ops.a]);
      expect((await db.query('SELECT 1 FROM payout WHERE id = $1', [payout])).rowCount).toBe(1);
      for (const sql of [
        'INSERT INTO payout SELECT * FROM payout',
        `UPDATE payout SET status = 'CONFIRMED' WHERE id = '${payout}'`,
        `UPDATE payout SET settled_tx_id = initiated_tx_id WHERE id = '${payout}'`,
        `UPDATE payout SET amount = 1 WHERE id = '${payout}'`,
        `DELETE FROM payout WHERE id = '${payout}'`,
      ])
        await expect(db.query(sql)).rejects.toMatchObject({ code: '42501' });
    } finally {
      await db.end();
    }
  });

  it('un PAYOUT_INITIATED copié d’un ordre existant est refusé : un ordre n’autorise qu’une écriture', async () => {
    // Mêmes comptes et même montant que le lot ouvert, clé neuve : le COMMIT n'y trouve aucun ordre.
    const copy: Array<[string, number]> = [
      [origin, 4_000],
      [pending, -4_000],
    ];
    await refused(SOURCES.map((s) => [s, () => attack('PAYOUT_INITIATED', copy, s)]));
  });

  it('un autre prestataire ne règle ni ne copie le versement', async () => {
    const lines: Array<[string, number]> = [
      [pending, 4_000],
      [wave, -4_000],
    ];
    // Grand livre de A, session de B : refusé par le cloisonnement, avant la règle des versements.
    await refused(
      [['session B', () => attack('PAYOUT_CONFIRMED', lines, 'BACKOFFICE', undefined, p.w.ops.b)]],
      { 'session B': 'P0002' },
    );
  });

  it('parcours normaux : résultat en échec, versement refait, résultat payé', async () => {
    expect((await p.settle(payout, 'FAILED', 'Compte fermé')).body.status).toBe('FAILED');
    const { id, approved } = await p.batch([p.line(platform, 9_000)]);
    expect(approved.status).toBe(200);
    const next = (await p.payoutsOf(id))[0]!.id;
    expect((await p.settle(next, 'CONFIRMED', 'R-1')).body.status).toBe('CONFIRMED');
    // Ordres déjà soldés : un second résultat écrit à la main reste refusé. Un autre versement
    // est ouvert : les soldes le permettraient.
    await p.batch([p.line(await p.payee('LEGAL', 4_000), 4_000)]);
    await refused([
      [
        'déjà soldé',
        () =>
          attack('PAYOUT_CONFIRMED', [
            [pending, 4_000],
            [wave, -4_000],
          ]),
      ],
    ]);
    expect(await p.unbalanced()).toBe(0);
  });

  it('deux résultats simultanés du même ordre : une seule écriture, l’autre refusée', async () => {
    const { id } = await p.batch([p.line(await p.payee('PLATFORM', 2_000), 2_000)]);
    const order = (await p.payoutsOf(id))[0]!.id;
    expect((await p.enter(order, { outcome: 'CONFIRMED', external_reference: 'R-2' })).status).toBe(
      200,
    );
    const before = await p.txCount('PAYOUT_CONFIRMED');
    const validate = async () => {
      const db = await connect(APP_URL);
      try {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [p.w.ops.a]);
        await db.query('SELECT validate_payout_result($1, 1, $2)', [
          order,
          p.platformAdmin2.userId,
        ]);
        return 'COMMITTED';
      } catch (e) {
        return (e as { code: string }).code;
      } finally {
        await db.end();
      }
    };
    expect((await Promise.all([validate(), validate()])).sort()).toEqual(['CL098', 'COMMITTED']);
    expect(await p.txCount('PAYOUT_CONFIRMED')).toBe(before + 1);
  });

  // Clés de versement réservées : sans cela, une petite vente écrite d'avance sous la clé d'un
  // versement à venir le fait échouer en CL002, sans recours.
  const sale = (key: string, source = 'ONLINE', type = 'PURCHASE') =>
    attack(
      type,
      [
        [suspense, 1],
        [otherClaim, -1],
      ],
      source,
      undefined,
      undefined,
      key,
    );
  const written = async (key: string) =>
    (
      await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM journal_transaction WHERE idempotency_key = $1',
        [key],
      )
    )[0]!.n;

  it('la clé d’un lot à venir n’est pas prise par une vente : le lot aboutit', async () => {
    const asked = await p.request([p.line(await p.payee('PLATFORM', 800), 800)]);
    const id = String(asked.body.approval_request_id);
    const key = `payout-batch:${id}`;
    for (const source of SOURCES) expect(await sale(key, source)).toBe('CL001');
    expect((await p.approve(id)).status).toBe(200);
    expect((await p.payoutsOf(id))[0]!.status).toBe('INITIATED');
    expect(await written(key)).toBe(1);
  });

  it('la clé d’un résultat à venir n’est pas prise par une vente : le versement se solde', async () => {
    const { id } = await p.batch([p.line(await p.payee('PLATFORM', 600), 600)]);
    const order = (await p.payoutsOf(id))[0]!.id;
    const key = `payout:${order}:settle`;
    expect(await sale(key)).toBe('CL001');
    expect((await p.settle(order, 'CONFIRMED', 'R-4')).body.status).toBe('CONFIRMED');
    expect(await written(key)).toBe(1);
  });

  it('une écriture PAYOUT_* sans ordre sous la clé réservée ne reste pas en base', async () => {
    const asked = await p.request([p.line(await p.payee('PLATFORM', 500), 500)]);
    const id = String(asked.body.approval_request_id);
    const key = `payout-batch:${id}`;
    expect(
      await attack(
        'PAYOUT_INITIATED',
        [
          [origin, 500],
          [pending, -500],
        ],
        'BACKOFFICE',
        undefined,
        undefined,
        key,
      ),
    ).toBe('CL001');
    expect(await written(key)).toBe(0);
    expect((await p.approve(id)).status).toBe(200);
    expect(await written(key)).toBe(1);
  });

  it('les ventes d’un terminal nommé « payout » ou « payout-batch » passent', async () => {
    for (const serial of ['payout', 'payout-batch'])
      expect([serial, await sale(`${serial}:0042`)]).toEqual([serial, 'COMMITTED']);
  });

  it('lot à deux bénéficiaires écrit et soldé par les routes : une écriture pour deux ordres', async () => {
    const { id, approved } = await p.batch([
      p.line(await p.payee('PLATFORM', 1_500), 1_500),
      p.line(await p.payee('LEGAL', 700), 700),
    ]);
    expect(approved.status).toBe(200);
    const orders = await p.payoutsOf(id);
    expect(orders).toHaveLength(2);
    expect((await p.settle(orders[0]!.id, 'FAILED', 'Compte fermé')).body.status).toBe('FAILED');
    expect((await p.settle(orders[1]!.id, 'CONFIRMED', 'R-3')).body.status).toBe('CONFIRMED');
    expect(await p.unbalanced()).toBe(0);
  });
});
