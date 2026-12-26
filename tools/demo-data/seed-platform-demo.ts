// Données de DÉMONSTRATION de la conversion en UV (ADR-313, modèle d'argent unique, ADR-407) : un événement « Foire
// gourmande de Ngor » du prestataire A (la plateforme émet les UV et détient l'argent ; le détenteur du guichet porte
// une dette). Développement seulement : refusé en production (NODE_ENV, configuration de production, base hors de la
// liste de `seed-guard.ts`). À lancer APRÈS `seed-demo.ts` (et `seed-staff.ts`), comme `seed-backoffice-demo.ts` :
//   node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-platform-demo.ts
//
// Parcours écrit (XOF seulement : `/platform/cash-position` refuse plusieurs devises, 409) :
//   1. amorçage : événement, grand livre ouvert par `open_event_ledger`, configuration PSP Wave AU TITULAIRE
//      PLATEFORME, deux commerçants (catalogue, vendeur, caisse), terminaux ;
//   2. deux achats Wave (10 000 et 5 000) par le chemin de réception des paiements PSP, deux achats en espèces
//      (5 000 et 3 000) par la route du guichet, ventes chez deux commerçants par la route du terminal, caisse comptée
//      puis fermée par les routes : la dette du guichet est de 8 000 ;
//   3. événement conduit à RECONCILING, passage en règlement REFUSÉ (DESK_DEBT_OPEN), dépôts de 5 000 puis du reste
//      (routes à deux personnes), virement de Wave vers la banque demandé par un administrateur de la plateforme et
//      approuvé par un autre (ADR-429), passage en règlement accepté, étapes de clôture, versement UNIQUE au
//      prestataire préparé par le système et validé par la plateforme (route), laissé INITIATED (non
//      confirmé : de quoi montrer le justificatif) ;
//   4. lectures : dette, justificatif, virement, position d'argent et couverture de la plateforme.
//
// Écritures directes du propriétaire : AMORÇAGE seulement (événement, configuration PSP au titulaire plateforme,
// commerçants, catalogue, vendeurs, terminaux, bracelets, dates de l'événement). Aucune écriture directe dans le grand
// livre : tout mouvement passe par les routes ou par le service de réception des paiements PSP. Seul appel de fonction :
// `ops_prepare_due_payouts`, comme le travail planifié (elle prépare les versements dus de TOUTE la base, sans écriture
// au grand livre).
//
// DÉROGATION CONSIGNÉE (démo seulement) : la configuration PSP au titulaire plateforme ne peut pas être créée par
// l'API (réservée à un PLATFORM_ADMIN, qui n'a aucun accès aux routes du prestataire : OP-N* de la mission J). Elle
// est donc posée en base avec le rôle propriétaire, uniquement ici ; ce chemin refuse de tourner en production.
//
// Idempotent : relancé, rien n'est dupliqué (l'événement et ses étapes sont reconnus par leur état en base).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { loadConfig } from '../../apps/api/src/config/config';
import { FakeDeviceCa } from '../../apps/api/src/device-ca/fake-device-ca';
import { DeviceTokenService } from '../../apps/api/src/device-tokens/device-token.service';
import { TenantTx } from '../../apps/api/src/db/tenant-tx';
import { PspPaymentProcessor } from '../../apps/api/src/topups/psp/psp-payment-processor';
import { PspTopupLookup } from '../../apps/api/src/topups/psp/psp-topup-lookup';
import type { NormalizedNotification } from '../../apps/api/src/psp/psp.types';
import { startHttpsApp, testPinDigester } from '../../apps/api/test/support/app';
import * as dbSupport from '../../apps/api/test/support/db';
import { FakeIdp, type TestPerson } from '../../apps/api/test/support/fake-idp';
import { createBatch, goLive, type MediaWorld } from '../../apps/api/test/support/media-fixtures';
import { send, type TestTerminal } from '../../apps/api/test/support/test-terminal';
import {
  PaymentWorld,
  PIN,
  type PayMedia,
  type PayTerminal,
} from '../../apps/api/test/integration/payments/payments-fixtures';
import { asOperator, seedVendor } from '../../apps/api/test/integration/vendors/vendor-fixtures';
import { demoId } from './seed-demo';
import { checkSeedTarget } from './seed-guard';

const KEY_REF = 'fake-kms:hmac:demo';
const OP = demoId('operator:A');
const OP_B = demoId('operator:B');
const ORG = demoId('organizer:A');
const ORG_B = demoId('organizer:B');
const EVENT_A = demoId('event:A');
/** Événement de la démo plateforme (fixe : relancer ne crée rien de plus). */
export const EVENT_P = demoId('event:PLATFORM');
export const EVENT_P_NAME = 'Foire gourmande de Ngor';
/** Référence du faux coffre `demo-wave` (secrets dérivés d'un secret public de test, jamais en production). */
const WAVE_NAME = 'demo-wave';

/** Les achats de la démo (XOF), dans l'ordre. */
export const WAVE_PURCHASES = [10_000, 5_000] as const;
export const CASH_PURCHASES = [5_000, 3_000] as const;
/** Dépôts : un acompte puis le reste. */
export const FIRST_DEPOSIT = 5_000;

const { withOwner } = dbSupport;
const log = (message: string): void => console.log(`[seed-platform-demo] ${message}`);

async function q<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return withOwner(async (db) => (await db.query<T>(sql, params)).rows);
}

const CLOSING_STEPS = [
  'BREAKAGE',
  'DEPOSIT_FORFEIT',
  'PROMO_EXPIRY',
  'PITCH_FEES',
  'OPERATOR_FEE',
  'PLATFORM_FEE',
] as const;
type Db = Parameters<Parameters<typeof withOwner>[0]>[0];

/** Festivaliers des achats Wave (noms fictifs, liste fixe : relancer donne les mêmes). */
const WAVE_CUSTOMER_NAMES = [
  'Fatoumata Sow',
  'Ousmane Ndiaye',
  'Mariama Thiam',
  'Abdoulaye Sy',
  'Aïssatou Gaye',
  'Cheikh Tidiane Seck',
  'Coumba Ndoye',
  'Modou Lô',
] as const;

/** Commerçants de la démo : nom, vendeur, articles (libellé, prix). */
const STANDS = [
  {
    key: 'grill',
    name: 'Dibiterie Keur Serigne',
    vendor: 'Awa Grill',
    items: [
      ['Plat grillé', 'Grilled plate', 3500],
      ['Jus', 'Juice', 1500],
    ],
  },
  {
    key: 'bar',
    name: 'Bar de la Plage',
    vendor: 'Moussa Bar',
    items: [
      ['Bissap', 'Bissap', 1500],
      ['Soda', 'Soda', 1000],
    ],
  },
] as const;

interface World {
  ledgerId: string;
  platformPartyId: string;
  batchId: string;
  stands: Array<{ key: string; posId: string; vendorId: string; items: Array<{ id: string }> }>;
}

// ----- étape 1 : amorçage (une transaction)

async function seedEvent(db: Db, idp: FakeIdp): Promise<void> {
  const base = await db.query(`SELECT 1 FROM event WHERE id = $1 AND operator_id = $2`, [
    EVENT_A,
    OP,
  ]);
  if (base.rowCount !== 1)
    throw new Error("Événement de démo A absent : lancer d'abord seed-demo.ts.");
  await db.query(
    `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                        funds_holder, contract_id, activation_modes)
     SELECT $2::uuid, operator_id, organizer_id, $3, currency, timezone, jurisdiction_id, funds_holder,
            contract_id, activation_modes FROM event WHERE id = $1`,
    [EVENT_A, EVENT_P, EVENT_P_NAME],
  );
  await db.query(`SELECT set_config('app.operator_id', $1, false)`, [OP]);
  const ledger = await db.query<{ id: string }>('SELECT open_event_ledger($1) AS id', [EVENT_P]);
  const ledgerId = ledger.rows[0]!.id;
  const holder = await db.query<{ funds_holder_id: string }>(
    'SELECT funds_holder_id FROM ledger WHERE id = $1',
    [ledgerId],
  );
  const platform = holder.rows[0]!.funds_holder_id;
  // Deux personnes distinctes (créateur et valideur) pour la configuration PSP.
  const roles = [{ role: 'OPERATOR_ADMIN' as const, scopeType: 'OPERATOR' as const, scopeId: OP }];
  const author = await idp.createPerson(db, { operatorId: OP, roles });
  const approver = await idp.createPerson(db, { operatorId: OP, roles });
  const ref = `psp/${platform}/${WAVE_NAME}`;
  const config = await db.query<{ id: string }>(
    `INSERT INTO psp_configuration (operator_id, organizer_id, method, provider, holder_party_id,
            secret_ref, compliance_ref, status, is_default, valid_from, created_by, approved_by,
            activated_at)
     VALUES ($1, $2, 'WAVE', 'WAVE', $3, $4, 'KYB-DEMO', 'ACTIVE', false, '2026-01-01', $5, $6, now())
     RETURNING psp_configuration_id AS id`,
    [OP, ORG, platform, ref, author.userId, approver.userId],
  );
  const configId = config.rows[0]!.id;
  await db.query(
    `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose,
                           basis, rate_bps, trigger, valid_from)
     VALUES ($1, 'PSP_CONFIGURATION', $2, 'ORG_FPSP', 'PSP_FRAIS', 'TOPUP_AMOUNT', 150,
             'REALTIME', '2026-01-01')`,
    [OP, configId],
  );
  await db.query(
    `INSERT INTO event_psp_selection (event_id, method, psp_configuration_id, selected_by, operator_id)
     VALUES ($1, 'WAVE', $2, $3, $4)`,
    [EVENT_P, configId, author.userId, OP],
  );
  await goLive(db, OP, EVENT_P, author.userId);
}

async function seedMerchants(db: Db, actor: string): Promise<World['stands']> {
  const hasher = testPinDigester();
  const pinHash = await hasher.hash(PIN);
  const stands: World['stands'] = [];
  for (const s of STANDS) {
    const merchant = demoId(`merchant:P:${s.key}`);
    const participation = demoId(`participation:P:${s.key}`);
    const posId = demoId(`pos:P:${s.key}`);
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id)
       VALUES ($1, 'MERCHANT', $2, $3, 'SN', $4)`,
      [merchant, OP, s.name, ORG],
    );
    await db.query(
      `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
       VALUES ($1, $2, $3, $4, 'EXTERNAL', $4)`,
      [participation, OP, EVENT_P, merchant],
    );
    await db.query(
      `INSERT INTO point_of_sale (id, operator_id, participation_id, name) VALUES ($1, $2, $3, $4)`,
      [posId, OP, participation, `Comptoir ${s.name}`],
    );
    const items: Array<{ id: string }> = [];
    await asOperator(db, OP, async () => {
      await db.query('SELECT open_participation_account($1)', [participation]);
      const cat = (
        await db.query<{ id: string }>(
          'SELECT id FROM create_catalog_category($1, $2, $2, 0, $3)',
          [posId, 'Carte', actor],
        )
      ).rows[0]!.id;
      for (const [fr, en, price] of s.items)
        items.push(
          (
            await db.query<{ id: string }>(
              'SELECT id FROM create_catalog_item($1, $2, $3, $4, 1800, $5)',
              [cat, fr, en, price, actor],
            )
          ).rows[0]!,
        );
    });
    const vendorId = await seedVendor(db, {
      operatorId: OP,
      merchantId: merchant,
      actorId: actor,
      displayName: s.vendor,
      pinHash,
    });
    stands.push({ key: s.key, posId, vendorId, items });
  }
  return stands;
}

// ----- principal

async function main(): Promise<void> {
  // Règle 2 : aucun faux en production. Même garde que `seed-backoffice-demo.ts` (+ `seed-guard.ts`), avant toute
  // lecture de la configuration ou de la base.
  if (process.env.NODE_ENV === 'production')
    throw new Error(
      'Données de démo refusées en configuration de production (NODE_ENV=production).',
    );
  const config = loadConfig();
  if (config.production)
    throw new Error('Données de démo refusées en configuration de production.');
  const { OWNER_URL: owner, ...urls } = Object.fromEntries(
    Object.entries(dbSupport).filter(
      ([name, value]) => name.endsWith('_URL') && typeof value === 'string',
    ),
  ) as Record<string, string>;
  const fromEnv = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => name.startsWith('DATABASE_URL_')),
  );
  const target = checkSeedTarget(process.env.NODE_ENV, owner!, {
    ...urls,
    ...Object.fromEntries(
      Object.entries(fromEnv).filter(([name]) => name !== 'DATABASE_URL_OWNER'),
    ),
    ...{
      DATABASE_URL_APP_CONFIG: config.databaseUrl,
      DATABASE_URL_PLATFORM_CONFIG: config.platformDatabaseUrl,
    },
  });
  log(
    `base visée : ${target.database} (${target.endpoint}) ; URL vérifiées : ${target.urls.join(', ')}`,
  );

  const countA = async () =>
    Number(
      (
        await q<{ n: string }>(
          `SELECT count(*)::text AS n FROM journal_transaction t JOIN ledger l ON l.id = t.ledger_id
            WHERE l.scope_type = 'EVENT' AND l.scope_id = $1`,
          [EVENT_A],
        )
      )[0]!.n,
    );
  const eventATransactionsBefore = await countA();
  const idp = await FakeIdp.create(config.oidc);

  // ----- étape 1 : amorçage de l'événement (une seule transaction ; rien si l'événement existe)
  const existing = await q<{ id: string }>(`SELECT id FROM event WHERE id = $1`, [EVENT_P]);
  let stands: World['stands'] = [];
  if (existing.length === 0) {
    await withOwner(async (db) => {
      await db.query('BEGIN');
      try {
        await seedEvent(db, idp);
        const actor = (
          await db.query<{ id: string }>(
            `SELECT created_by AS id FROM psp_configuration
              WHERE operator_id = $1 AND secret_ref LIKE '%/' || $2 LIMIT 1`,
            [OP, WAVE_NAME],
          )
        ).rows[0]!.id;
        stands = await seedMerchants(db, actor);
        const ledgerId = (
          await db.query<{ id: string }>(
            `SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = $1`,
            [EVENT_P],
          )
        ).rows[0]!.id;
        await createBatch(db, {
          operatorId: OP,
          organizerId: ORG,
          eventId: EVENT_P,
          status: 'ACTIVE',
          quantity: 50,
        });
        log(`événement « ${EVENT_P_NAME} » amorcé, grand livre ${ledgerId}.`);
        await db.query('COMMIT');
      } catch (error) {
        await db.query('ROLLBACK');
        throw error;
      }
    });
  } else {
    log('événement de la démo plateforme déjà présent : amorçage non rejoué.');
  }
  const ledgerId = (
    await q<{ id: string }>(`SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = $1`, [
      EVENT_P,
    ])
  )[0]!.id;
  const batchId = (
    await q<{ id: string }>(
      `SELECT id FROM media_batch WHERE operator_id = $1 AND event_id = $2 ORDER BY id LIMIT 1`,
      [OP, EVENT_P],
    )
  )[0]!.id;
  if (stands.length === 0)
    stands = await Promise.all(
      STANDS.map(async (s) => ({
        key: s.key,
        posId: demoId(`pos:P:${s.key}`),
        vendorId: (
          await q<{ id: string }>(
            `SELECT v.id FROM vendor v WHERE v.operator_id = $1 AND v.display_name = $2 LIMIT 1`,
            [OP, s.vendor],
          )
        )[0]!.id,
        items: await q<{ id: string }>(
          `SELECT id FROM catalog_item WHERE pos_id = $1 AND active ORDER BY label_fr`,
          [demoId(`pos:P:${s.key}`)],
        ),
      })),
    );

  // ----- personnes (jetons du faux fournisseur d'identité, valables 5 min : frappés à la demande)
  const people = await withOwner(async (db) => {
    const make = (
      role: 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' | 'SUPERVISOR' | 'CASHIER',
      scopeType: 'OPERATOR' | 'ORGANIZER' | 'EVENT',
      scopeId: string,
    ) => idp.createPerson(db, { operatorId: OP, roles: [{ role, scopeType, scopeId }] });
    return {
      operatorAdmin: await make('OPERATOR_ADMIN', 'OPERATOR', OP),
      operatorAdmin2: await make('OPERATOR_ADMIN', 'OPERATOR', OP),
      organizerAdmin: await make('ORGANIZER_ADMIN', 'ORGANIZER', ORG),
      // Seconde personne du règlement (deux personnes, ADR-373).
      organizerAdmin2: await make('ORGANIZER_ADMIN', 'ORGANIZER', ORG),
      supervisor: await make('SUPERVISOR', 'EVENT', EVENT_P),
      cashier: await make('CASHIER', 'EVENT', EVENT_P),
      platformAdmin: await idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      }),
      // Seconde personne de la plateforme : approuve le virement du PSP (ADR-429).
      platformAdmin2: await idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      }),
    };
  });

  // ----- API réelle dans ce processus (mêmes routes que le serveur)
  const api = await startHttpsApp(undefined, { identity: idp });
  try {
    const ca = await FakeDeviceCa.fromFiles({
      certFile: api.tls.deviceCaCertFile,
      keyFile: api.tls.deviceCaFakeKeyFile,
    });
    const pw = new PaymentWorld();
    pw.w = {
      idp,
      ops: { a: OP, b: OP_B },
      ids: { organizerA: ORG, organizerB: ORG_B, eventA: EVENT_P, ledgerA: ledgerId, walletA: '' },
      keyRef: { a: KEY_REF, b: '' },
      operatorAdminA: people.operatorAdmin,
    } as unknown as MediaWorld;
    pw.api = api;
    pw.ca = ca;
    pw.tokens = api.app.get(DeviceTokenService, { strict: false });
    pw.hasher = testPinDigester();
    pw.batchId = batchId;

    const bearer = async (who: TestPerson) => `Bearer ${await idp.accessToken(who.subject)}`;
    const person = async (method: 'GET' | 'POST', path: string, who: TestPerson, body?: unknown) =>
      send(
        {
          url: new URL(`${api.baseUrl}${path}`),
          method,
          headers: {
            authorization: await bearer(who),
            ...(method === 'POST'
              ? { 'content-type': 'application/json', 'idempotency-key': randomUUID() }
              : {}),
          },
          body: method === 'POST' ? JSON.stringify(body ?? {}) : '',
          cert: null,
          key: null,
        },
        api.tls.serverCaPem,
      );
    const deskReq = async (t: TestTerminal, path: string, who: TestPerson, body: unknown) =>
      t.request(
        api.baseUrl,
        api.tls.serverCaPem,
        { method: 'POST', path, body, idempotencyKey: t.seqKey() },
        {
          headers: {
            'x-staff-authorization': `Bearer ${await idp.staffToken(who, t.deviceId)}`,
          },
        },
      );
    const must = (res: { status: number; text: string }, expected: number, what: string) => {
      if (res.status !== expected) throw new Error(`${what} : ${res.status} ${res.text}`);
    };

    // ----- étape 2 : achats d'UV, ventes, caisse (seulement si le grand livre n'a aucune recharge)
    const traffic = await q(
      `SELECT 1 FROM journal_transaction WHERE ledger_id = $1 AND type IN ('TOPUP','TOPUP_CASH') LIMIT 1`,
      [ledgerId],
    );
    if (traffic.length === 0) {
      const tx = api.app.get(TenantTx, { strict: false });
      const processor = api.app.get(PspPaymentProcessor, { strict: false });
      const lookup = api.app.get(PspTopupLookup, { strict: false });

      const media = await pw.media(WAVE_PURCHASES.length + CASH_PURCHASES.length, 0);
      const waveMedia = media.slice(0, WAVE_PURCHASES.length);
      const cashMedia = media.slice(WAVE_PURCHASES.length);

      // Achats Wave : recharge PSP demandée par un festivalier, paiement reçu par le chemin de réception.
      for (const [i, amount] of WAVE_PURCHASES.entries()) {
        const m = waveMedia[i]!;
        const customerId = demoId(`customer:P:wave:${i + 1}`);
        await withOwner(async (db) => {
          await db.query(
            `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
             VALUES ($1, 'CUSTOMER', $2, $3, 'SN')`,
            [customerId, OP, WAVE_CUSTOMER_NAMES[i] ?? `Festivalier ${i + 1}`],
          );
          await db.query('UPDATE wallet SET customer_id = $2 WHERE id = $1', [
            m.walletId,
            customerId,
          ]);
        });
        const topupId = randomUUID();
        await tx.run(OP, (client) =>
          client.query('SELECT * FROM create_psp_topup($1,$2,$3,$4,$5,$6,$7,$8,$9)', [
            topupId,
            m.walletId,
            'WAVE',
            String(amount),
            'CUSTOMER',
            null,
            null,
            customerId,
            new Date(Date.now() + 3_600_000),
          ]),
        );
        const row = (await tx.run(OP, (client) => lookup.find(client, topupId)))!;
        const notification: NormalizedNotification = {
          notificationId: `demo-b-wave-${i + 1}`,
          kind: 'PAYMENT_SUCCEEDED',
          payment: {
            merchantReference: row.topupId,
            providerPaymentRef: `demo-b-pay-${i + 1}`,
            amount: row.amount,
            currency: row.currency,
            card: null,
          },
          dispute: null,
        };
        const outcome = await tx.run(OP, (client) =>
          processor.process(client, {
            configurationId: row.configurationId,
            origin: 'NOTIFICATION',
            receivedAt: new Date(),
            pspEventId: null,
            notification,
          }),
        );
        if (outcome.outcome !== 'CREDITED')
          throw new Error(`achat Wave ${amount} : ${JSON.stringify(outcome)}`);
      }
      log(
        `${WAVE_PURCHASES.length} achats Wave reçus (A-PSP-WAVE de la plateforme, convertis en UV).`,
      );

      // Guichet : session de caisse, achats en espèces, comptage, fermeture (routes).
      const desk = await pw.terminal({ mode: 'TOPUP_DESK', posId: null });
      const opened = await deskReq(desk.t, '/cash-sessions', people.cashier, {});
      must(opened, 201, 'ouverture de caisse');
      const sessionId = String(opened.body.cash_session_id);
      for (const [i, amount] of CASH_PURCHASES.entries()) {
        const res = await deskReq(desk.t, '/topups/desk', people.cashier, {
          amount,
          currency: 'XOF',
          method: 'CASH',
          occurred_at: new Date(Date.now() - 60_000).toISOString(),
          tap: pw.tap(cashMedia[i]!),
        });
        must(res, 201, 'achat en espèces');
      }
      log(`${CASH_PURCHASES.length} achats en espèces au guichet (dette du détenteur du guichet).`);

      // Ventes par la route du terminal : chaque bracelet dépense exactement ce qu'il a converti.
      const buyer = (i: number): PayMedia => media[i]!;
      const sales: Array<{ stand: number; who: number; picks: Array<[number, number]> }> = [
        {
          stand: 0,
          who: 0,
          picks: [
            [0, 2],
            [1, 2],
          ],
        }, // Wave 10 000 : 2 plats + 2 jus
        {
          stand: 1,
          who: 1,
          picks: [
            [0, 2],
            [1, 2],
          ],
        }, // Wave 5 000 : 2 bissaps + 2 sodas
        {
          stand: 0,
          who: 2,
          picks: [
            [0, 1],
            [1, 1],
          ],
        }, // espèces 5 000 : 1 plat + 1 jus
        { stand: 1, who: 3, picks: [[1, 3]] }, // espèces 3 000 : 3 sodas
      ];
      const terminals: PayTerminal[] = [];
      for (const s of stands)
        terminals.push(
          await pw.terminal({ mode: 'CATALOG_POS', posId: s.posId, vendorId: s.vendorId }),
        );
      const priceOf = [
        STANDS[0].items.map((i) => i[2] as number),
        STANDS[1].items.map((i) => i[2] as number),
      ];
      for (const sale of sales) {
        const stand = stands[sale.stand]!;
        const terminal = terminals[sale.stand]!;
        const lines = sale.picks.map(([k, quantity]) => ({
          product_id: stand.items[k]!.id,
          quantity,
          unit_price: priceOf[sale.stand]![k]!,
        }));
        const res = await pw.pay(terminal, {
          amount: lines.reduce((sum, l) => sum + l.quantity * l.unit_price, 0),
          currency: 'XOF',
          occurred_at: new Date().toISOString(),
          vendor_session_id: terminal.sessionId,
          lines,
          tap: pw.tap(buyer(sale.who)),
        });
        must(res, 201, `vente chez ${STANDS[sale.stand]!.name}`);
      }
      log(`${sales.length} ventes chez 2 commerçants (route du terminal).`);

      const total = CASH_PURCHASES.reduce((a, b) => a + b, 0);
      must(
        await deskReq(desk.t, `/cash-sessions/${sessionId}/counts`, people.cashier, {
          counted_amount: total,
          counted_at: new Date().toISOString(),
        }),
        200,
        'comptage',
      );
      must(
        await person('POST', `/cash-sessions/${sessionId}/close`, people.supervisor),
        200,
        'fermeture de caisse',
      );
      log(`caisse comptée (${total}) et fermée : la dette du guichet est de ${total}.`);
    } else {
      log('achats et ventes déjà présents : étape non rejouée.');
    }

    // ----- étape 3 : dette, règlement refusé, dépôts, règlement, versement unique
    const debt = async () => {
      const res = await person('GET', `/ledgers/${ledgerId}/desk-debt`, people.operatorAdmin);
      must(res, 200, 'lecture de la dette');
      return res.body as unknown as { outstanding: number; deposited: number; in_transit: number };
    };
    const status = async () =>
      (await q<{ s: string }>('SELECT status::text AS s FROM event WHERE id = $1', [EVENT_P]))[0]!
        .s;
    const transition = async (to: string) => {
      const res = await person(
        'POST',
        `/operators/${OP}/events/${EVENT_P}/status-transitions`,
        people.organizerAdmin,
        { to },
      );
      if (res.status !== 202) return res;
      // Règlement et clôture : la seconde personne approuve (ADR-373).
      const approved = await person(
        'POST',
        `/approval-requests/${String(res.body.approval_request_id)}/approve`,
        people.organizerAdmin2,
        {},
      );
      must(approved, 200, `approbation du passage ${to}`);
      return approved;
    };
    if ((await status()) === 'LIVE') {
      // Événement terminé : début et fin dans le passé, pour que les terminaux ne bloquent pas la clôture.
      await q(
        `UPDATE event SET starts_at = now() - interval '22 days', ends_at = now() - interval '20 days'
          WHERE id = $1`,
        [EVENT_P],
      );
      for (const to of ['CLOSING', 'RECONCILING']) must(await transition(to), 200, `passage ${to}`);
      log('événement conduit à RECONCILING.');
    }
    let d = await debt();
    if ((await status()) === 'RECONCILING' && d.outstanding > 0) {
      const refused = await transition('SETTLING');
      if (refused.status !== 409)
        throw new Error(
          `passage en règlement : 409 attendu, reçu ${refused.status} ${refused.text}`,
        );
      log(
        `passage en règlement REFUSÉ (409 ${String(refused.body.code)}) : ${String(refused.body.detail)}`,
      );
    }
    const deposit = async (amount: number, ref: string) => {
      const asked = await person(
        'POST',
        `/ledgers/${ledgerId}/cash-deposits/approval-requests`,
        people.operatorAdmin,
        { amount, bank_reference: ref },
      );
      must(asked, 202, 'demande de dépôt');
      must(
        await person(
          'POST',
          `/approval-requests/${String(asked.body.approval_request_id)}/approve`,
          people.organizerAdmin,
          {},
        ),
        200,
        'approbation du dépôt',
      );
    };
    if (d.outstanding > 0 && d.deposited === 0) {
      await deposit(FIRST_DEPOSIT, 'BORDEREAU-DEMO-B-1');
      d = await debt();
      log(`dépôt de ${FIRST_DEPOSIT} : dette restante ${d.outstanding}.`);
    }
    if (d.outstanding > 0) {
      const rest = d.outstanding;
      await deposit(rest, 'BORDEREAU-DEMO-B-2');
      d = await debt();
      log(`dépôt du reste (${rest}) : dette restante ${d.outstanding}.`);
    }
    // Virement de Wave vers la banque : demandé par un administrateur de la plateforme, approuvé par un autre
    // (ADR-429). Le montant est le solde du compte ; rien s'il est déjà viré.
    if ((await status()) === 'RECONCILING') {
      const balance = Number(
        (
          await q<{ v: string }>(
            `SELECT coalesce(sum(p.amount), 0)::text AS v FROM posting p JOIN account a ON a.id = p.account_id
              WHERE a.ledger_id = $1 AND a.code = 'A-PSP-WAVE'`,
            [ledgerId],
          )
        )[0]!.v,
      );
      if (balance > 0) {
        const asked = await person(
          'POST',
          `/ledgers/${ledgerId}/psp-settlements/approval-requests`,
          people.platformAdmin,
          { channel: 'WAVE', amount: balance, bank_reference: 'VIR-WAVE-NGOR-DEMO' },
        );
        must(asked, 202, 'demande de virement PSP');
        const approved = await person(
          'POST',
          `/approval-requests/${String(asked.body.approval_request_id)}/approve`,
          people.platformAdmin2,
          {},
        );
        must(approved, 200, 'approbation du virement PSP');
        if (approved.body.status !== 'EXECUTED')
          throw new Error(`virement PSP non exécuté : ${approved.text}`);
        log(`virement Wave → banque de ${balance} XOF, à deux administrateurs de la plateforme.`);
      }
    }
    // Rapprochement du compte A-PSP-WAVE de la plateforme avec le relevé Wave (condition PSP_RECONCILED) :
    // relevé importé par la route, une ligne par transaction, lignes rapprochées par une autre personne.
    if ((await status()) === 'RECONCILING') {
      const wave = (
        await q<{ id: string }>(
          `SELECT id FROM account WHERE ledger_id = $1 AND code = 'A-PSP-WAVE'`,
          [ledgerId],
        )
      )[0]!.id;
      const state = await person(
        'GET',
        `/ledgers/${ledgerId}/reconciliation`,
        people.operatorAdmin,
      );
      must(state, 200, 'état du rapprochement');
      const pending = (state.body.data as Array<{ account_id: string; reconciled: boolean }>).some(
        (r) => r.account_id === wave && !r.reconciled,
      );
      if (pending) {
        const moves = await q<{ tx: string; amount: string; day: string }>(
          `SELECT t.id::text AS tx, sum(p.amount)::text AS amount,
                  to_char(t.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day
             FROM posting p JOIN journal_transaction t ON t.id = p.transaction_id
            WHERE p.account_id = $1 GROUP BY t.id, t.occurred_at ORDER BY t.occurred_at, t.id`,
          [wave],
        );
        const lines = moves.map((m, i) => ({ ...m, ref: `wave-demo-b-${i + 1}` }));
        const total = moves.reduce((sum, m) => sum + BigInt(m.amount), 0n);
        const csv =
          'external_ref;value_date;amount;currency\r\n' +
          lines.map((l) => `${l.ref};${l.day};${l.amount};XOF`).join('\r\n') +
          '\r\n';
        const imported = await send(
          {
            url: new URL(
              `${api.baseUrl}/ledgers/${ledgerId}/accounts/${wave}/statements` +
                `?source=wave&statement_date=2099-01-01&closing_balance=${total}`,
            ),
            method: 'POST',
            headers: {
              authorization: await bearer(people.operatorAdmin),
              'content-type': 'text/csv',
              'idempotency-key': randomUUID(),
            },
            body: csv,
            cert: null,
            key: null,
          },
          api.tls.serverCaPem,
        );
        must(imported, 201, 'import du relevé Wave');
        const open = await person(
          'GET',
          `/ledgers/${ledgerId}/statement-lines?account_id=${wave}&matched=false&limit=200`,
          people.operatorAdmin,
        );
        must(open, 200, 'lignes du relevé');
        const byRef = new Map(lines.map((l) => [l.ref, l.tx]));
        for (const l of open.body.data as Array<{
          statement_line_id: string;
          external_ref: string;
        }>)
          must(
            await person(
              'POST',
              `/statement-lines/${l.statement_line_id}/match`,
              people.organizerAdmin,
              {
                transaction_id: byRef.get(l.external_ref),
              },
            ),
            200,
            `rapprochement ${l.external_ref}`,
          );
        log(`relevé Wave importé (${lines.length} lignes, ${total} XOF) et rapproché.`);
      }
    }
    if ((await status()) === 'RECONCILING') {
      must(await transition('SETTLING'), 200, 'passage en règlement');
      log('passage en règlement ACCEPTÉ (dette soldée).');
    }

    // Versement unique au prestataire : les six étapes de clôture, puis préparation par le système (même
    // fonction que le travail planifié) et validation par la plateforme (ADR-413), laissé INITIATED.
    const payoutRow = async () =>
      (
        await q<{ id: string; status: string; amount: string }>(
          `SELECT id, status, amount::text FROM payout WHERE ledger_id = $1
            ORDER BY initiated_at LIMIT 1`,
          [ledgerId],
        )
      )[0];
    let payout = await payoutRow();
    if (!payout) {
      for (const step of CLOSING_STEPS)
        must(
          await person(
            'POST',
            `/operators/${OP}/events/${EVENT_P}/closing-steps/${step}`,
            people.organizerAdmin,
            {},
          ),
          200,
          `étape de clôture ${step}`,
        );
      await q('SELECT ops_prepare_due_payouts(clock_timestamp())');
      payout = await payoutRow();
      if (!payout) throw new Error('aucun versement préparé pour le prestataire');
      log(`versement unique de ${payout.amount} XOF préparé par le système.`);
    }
    const payoutId = payout.id;
    if (payout.status === 'PREPARED') {
      must(
        await person('POST', `/payouts/${payoutId}/validation`, people.platformAdmin, {}),
        200,
        'validation du versement',
      );
      log('versement validé par la plateforme (INITIATED).');
    }

    // ----- étape 4 : lectures et contrôles
    const just = await person(
      'GET',
      `/ledgers/${ledgerId}/operator-payout-justification?payout_id=${payoutId}`,
      people.operatorAdmin,
    );
    must(just, 200, 'justificatif');
    log(
      `justificatif : total ${String(just.body.total)}, ${(just.body.lines as unknown[]).length} droits soldés.`,
    );
    const cash = await person('GET', '/platform/cash-position', people.platformAdmin);
    must(cash, 200, 'position d’argent de la plateforme');
    log(`position d'argent de la plateforme : ${cash.text}`);
    const coverage = await person('GET', '/platform/issuance-coverage', people.platformAdmin);
    must(coverage, 200, 'couverture de l’émission');
    log(`couverture de l'émission : ${coverage.text}`);
    const checks = await q<{ gap: string; payouts: string; conv: string; settlements: string }>(
      `SELECT (SELECT gap::text FROM issuance_coverage WHERE ledger_id = $1) AS gap,
              (SELECT count(*)::text FROM payout WHERE ledger_id = $1) AS payouts,
              (SELECT coalesce(sum(p.amount), 0)::text FROM posting p JOIN account a ON a.id = p.account_id
                WHERE a.ledger_id = $1 AND a.code = 'C-CONVERSION') AS conv,
              (SELECT count(*)::text FROM psp_settlement WHERE ledger_id = $1) AS settlements`,
      [ledgerId],
    );
    const after = await countA();
    log(
      `CONTRÔLES : écart de couverture ${checks[0]!.gap} ; dette restante ${(await debt()).outstanding} ; ` +
        `versements ${checks[0]!.payouts} ; virements PSP ${checks[0]!.settlements} ; ` +
        `C-CONVERSION ${checks[0]!.conv} ; ` +
        `transactions de l'événement A ${eventATransactionsBefore} -> ${after}.`,
    );
    if (after !== eventATransactionsBefore) throw new Error('L’événement A a changé.');
  } finally {
    await api.close();
  }
  log('terminé.');
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
