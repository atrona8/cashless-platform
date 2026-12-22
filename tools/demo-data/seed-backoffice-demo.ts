// Données de DÉMONSTRATION du back-office (événement A, prestataire A) : de quoi remplir les écrans de lecture
// (ventes, anomalies, caisses, demandes à deux personnes, terminaux, modèles, relevés). Développement seulement.
//
// Mêmes chemins que le serveur : une API réelle est démarrée dans ce processus (HTTPS, trois preuves du terminal,
// personnes par jetons du faux fournisseur d'identité, comme les tests d'intégration de `apps/api/test/**`), et
// toute vente, annulation, recharge en espèces, session de caisse, comptage, fermeture et demande d'annulation passe
// par ses ROUTES. Écritures directes de l'amorçage (comme `seed-demo.ts` et les tests) : bracelets et portefeuilles,
// terminaux enrôlés par les fonctions de la base, vendeurs (`create_vendor`), modèles de téléphone
// (`upsert_phone_model`, `set_device_model`). Aucun INSERT direct dans le grand livre pour les ventes ni les
// espèces ; seule la recharge « payée » (PSP simulée) est posée par `post_transaction`, comme `seed-demo.ts`.
//
// Idempotent : si une vente de l'événement A existe déjà, le jeu de ventes n'est pas réécrit ; seuls les « trous »
// de démonstration sont comblés (dates de l'événement, demande à deux personnes PENDING, écritures du relevé du
// prestataire, au moins 3 anomalies CASH_DIFF non classées), par les mêmes routes. Refuse la configuration de production
// et toute base qui n'est pas une base de dev/test connue. À lancer APRÈS `seed-demo.ts` et `seed-staff.ts` :
//   node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-backoffice-demo.ts
// (SWC et non tsx : l'API démarrée ici est celle de `apps/api`, dont l'injection de Nest exige les métadonnées de
// décorateurs, que tsx n'émet pas ; `swc-register.cjs` reprend la compilation du préréglage Jest.)
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { loadConfig } from '../../apps/api/src/config/config';
import { FakeDeviceCa } from '../../apps/api/src/device-ca/fake-device-ca';
import { DeviceTokenService } from '../../apps/api/src/device-tokens/device-token.service';
import { startHttpsApp, testPinDigester } from '../../apps/api/test/support/app';
import * as dbSupport from '../../apps/api/test/support/db';
import { demoId } from './seed-demo';
import { checkSeedTarget } from './seed-guard';
import { FakeIdp, type TestPerson } from '../../apps/api/test/support/fake-idp';
import type { MediaWorld } from '../../apps/api/test/support/media-fixtures';
import { send, type TestTerminal } from '../../apps/api/test/support/test-terminal';
import {
  PaymentWorld,
  PIN,
  type PayMedia,
  type PayTerminal,
} from '../../apps/api/test/integration/payments/payments-fixtures';
import { seedVendor } from '../../apps/api/test/integration/vendors/vendor-fixtures';

const KEY_REF = 'fake-kms:hmac:demo';
const OP = demoId('operator:A');
const OP_B = demoId('operator:B');
const ORG = demoId('organizer:A');
const ORG_B = demoId('organizer:B');
const EVENT = demoId('event:A');

const SALES = 66;
const REVERSED = 3;
const BRACELETS = 14;
const CASH_BRACELETS = 12;
const TOPUP = 50_000;

const { withOwner } = dbSupport;

const log = (message: string): void => console.log(`[seed-backoffice-demo] ${message}`);

async function q<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return withOwner(async (db) => (await db.query<T>(sql, params)).rows);
}

async function main(): Promise<void> {
  const config = loadConfig();
  if (config.production)
    throw new Error('Données de démo refusées en configuration de production.');
  // Toutes les URL que le processus utilisera (l'API lancée ici lit aussi les URL du rôle applicatif, de la
  // plateforme et des autres processus) : elles doivent viser la même base que l'URL propriétaire.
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

  const event = await q<{ id: string }>(`SELECT id FROM event WHERE id = $1`, [EVENT]);
  if (event.length === 0)
    throw new Error("Événement de démo A absent : lancer d'abord seed-demo.ts puis seed-staff.ts.");
  const already = await q(
    `SELECT 1 FROM journal_transaction WHERE event_id = $1 AND type = 'PURCHASE' LIMIT 1`,
    [EVENT],
  );
  const seeded = already.length > 0;
  // Dates de l'événement A : seulement si elles sont vides (début : jour du lancement 08:00, fin : J+2 23:00,
  // heure de Dakar = UTC). Écriture d'amorçage du propriétaire, comme `seed-demo.ts` pour l'événement.
  const dates = await q(
    `UPDATE event SET starts_at = COALESCE(starts_at, date_trunc('day', now()) + interval '8 hours'),
                      ends_at = COALESCE(ends_at, date_trunc('day', now()) + interval '2 days 23 hours')
      WHERE id = $1 AND (starts_at IS NULL OR ends_at IS NULL) RETURNING id`,
    [EVENT],
  );
  if (dates.length > 0) log('dates de l’événement A renseignées (début J 08:00, fin J+2 23:00).');
  const gaps = async () => {
    const [pending, anomalies] = await Promise.all([
      q<{ n: string }>(
        `SELECT count(*)::text AS n FROM approval_request r
           JOIN journal_transaction t ON t.id = r.target_id AND t.event_id = $1
          WHERE r.action = 'SALE_REVERSAL' AND r.status = 'PENDING'`,
        [EVENT],
      ),
      q<{ n: string }>(
        `SELECT count(*)::text AS n FROM anomaly an
           JOIN ledger l ON l.id = an.ledger_id AND l.scope_type = 'EVENT' AND l.scope_id = $1
          WHERE an.kind = 'CASH_DIFF' AND an.classified_at IS NULL AND an.status = 'OPEN'`,
        [EVENT],
      ),
    ]);
    return {
      needPending: Number(pending[0]!.n) === 0,
      missingAnomalies: Math.max(0, 3 - Number(anomalies[0]!.n)),
    };
  };
  const before = await gaps();
  if (seeded && !before.needPending && before.missingAnomalies === 0) {
    log('ventes et jeux de démonstration déjà présents : rien à écrire.');
    return;
  }
  const ledgerRows = await q<{ id: string }>(
    `SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = $1`,
    [EVENT],
  );
  const batchRows = await q<{ id: string }>(
    `SELECT id FROM media_batch WHERE operator_id = $1 AND event_id = $2 ORDER BY id LIMIT 1`,
    [OP, EVENT],
  );
  const ledgerId = ledgerRows[0]?.id;
  const batchId = batchRows[0]?.id;
  if (!ledgerId || !batchId) throw new Error('Grand livre ou lot de bracelets de démo absent.');

  // ----- personnes d'amorçage (jetons du faux fournisseur d'identité, valables 5 min : frappés à la demande)
  const idp = await FakeIdp.create(config.oidc);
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
      organizerAdmin2: await make('ORGANIZER_ADMIN', 'ORGANIZER', ORG),
      supervisor: await make('SUPERVISOR', 'EVENT', EVENT),
      cashier: await make('CASHIER', 'EVENT', EVENT),
      platformAdmin: await idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      }),
    };
  });

  // ----- API réelle dans ce processus, monde de paiement du prestataire A / événement A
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
      ids: { organizerA: ORG, organizerB: ORG_B, eventA: EVENT, ledgerA: ledgerId, walletA: '' },
      keyRef: { a: KEY_REF, b: '' },
      operatorAdminA: people.operatorAdmin,
    } as unknown as MediaWorld;
    pw.api = api;
    pw.ca = ca;
    pw.tokens = api.app.get(DeviceTokenService, { strict: false });
    pw.hasher = testPinDigester();
    pw.batchId = batchId;

    const bearer = async (who: TestPerson) => `Bearer ${await idp.accessToken(who.subject)}`;
    /** Requête d'une personne seule (jeton d'accès), sans marqueur de terminal. */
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
    /** Requête du terminal (trois preuves) avec la personne dans `X-Staff-Authorization`. */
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

    /**
     * Comble les trous de démonstration constatés (relancer sans trou n'écrit rien), par les mêmes routes que les
     * ventes : demande d'annulation à deux personnes (PENDING), sessions de caisse comptées avec manque (CASH_DIFF).
     */
    const fillGaps = async (): Promise<void> => {
      const gap = await gaps();
      if (gap.needPending) {
        // Vente de l'événement A ni annulée ni visée par une demande en attente ; à défaut, une vente neuve.
        const free = await q<{ id: string }>(
          `SELECT t.id FROM journal_transaction t
            WHERE t.event_id = $1 AND t.type = 'PURCHASE'
              AND NOT EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = t.id)
              AND NOT EXISTS (SELECT 1 FROM approval_request a
                               WHERE a.target_id = t.id AND a.status = 'PENDING')
            ORDER BY t.occurred_at DESC, t.id LIMIT 1`,
          [EVENT],
        );
        let saleId = free[0]?.id;
        if (!saleId) {
          const posId = demoId('pos:Bar Démo');
          const vendorId = await withOwner(async (db) =>
            seedVendor(db, {
              operatorId: OP,
              merchantId: demoId('merchant:Bar Démo'),
              actorId: people.operatorAdmin.userId,
              displayName: 'Ndèye Fall',
              pinHash: await pw.hasher.hash(PIN),
            }),
          );
          const item = (
            await q<{ id: string; price: number }>(
              `SELECT id, unit_price::int AS price FROM catalog_item
                WHERE pos_id = $1 AND active ORDER BY label_fr LIMIT 1`,
              [posId],
            )
          )[0]!;
          const terminal = await pw.terminal({ mode: 'CATALOG_POS', posId, vendorId });
          const [m] = await pw.media(1, TOPUP);
          const res = await pw.pay(terminal, {
            amount: item.price,
            currency: 'XOF',
            occurred_at: new Date().toISOString(),
            vendor_session_id: terminal.sessionId,
            lines: [{ product_id: item.id, quantity: 1, unit_price: item.price }],
            tap: pw.tap(m!),
          });
          must(res, 201, 'vente de démonstration');
          saleId = String(res.body.transaction_id);
        }
        const asked = await person('POST', `/payments/${saleId}/reversal`, people.supervisor, {
          reason: 'CUSTOMER_CANCELLED',
          comment: 'Client parti',
          occurred_at: new Date().toISOString(),
        });
        must(asked, 202, 'demande d’annulation');
        log('1 demande à deux personnes en attente (PENDING) créée');
      }

      const sessions = gap.missingAnomalies;
      if (sessions === 0) return;
      const desk = await pw.terminal({ mode: 'TOPUP_DESK', posId: null });
      for (let i = 0; i < sessions; i++) {
        const opened = await deskReq(desk.t, '/cash-sessions', people.cashier, {});
        must(opened, 201, 'ouverture de caisse');
        const sessionId = String(opened.body.cash_session_id);
        const media = await pw.media(2, 0);
        let total = 0;
        for (const m of media) {
          const res = await deskReq(desk.t, '/topups/desk', people.cashier, {
            amount: 20_000,
            currency: 'XOF',
            method: 'CASH',
            occurred_at: new Date(Date.now() - 60_000).toISOString(),
            tap: pw.tap(m),
          });
          must(res, 201, 'recharge espèces');
          total += 20_000;
        }
        const count = await deskReq(desk.t, `/cash-sessions/${sessionId}/counts`, people.cashier, {
          counted_amount: total - 1_000 * (i + 1),
          counted_at: new Date().toISOString(),
        });
        must(count, 200, 'comptage');
        const closed = await person('POST', `/cash-sessions/${sessionId}/close`, people.supervisor);
        must(closed, 200, 'fermeture de caisse');
      }
      log(`${sessions} caisse(s) comptée(s) avec manque puis fermée(s) (CASH_DIFF non classées)`);
    };

    if (!seeded) {
      // ----- modèles de téléphone (plateforme) puis terminaux
      await withOwner((db) =>
        db.query(
          `SELECT upsert_phone_model('Samsung', 'Galaxy A14', 'RECOMMENDED', '2026-11-20', $1),
                upsert_phone_model('Tecno', 'Spark 10', 'TOLERATED', '2026-11-22', $1)`,
          [people.platformAdmin.userId],
        ),
      );

      // Vendeurs : un par point de vente (Le Comptoir du Baobab, Chez Tante Coumba).
      const pinHash = await pw.hasher.hash(PIN);
      const shops = await Promise.all(
        [
          { name: 'Bar Démo', vendor: 'Ndèye Fall', model: ['Tecno', 'Spark 10'] },
          { name: 'Restauration Démo', vendor: 'Babacar Diouf', model: ['Itel', 'A60'] },
        ].map(async (s) => {
          const vendorId = await withOwner((db) =>
            seedVendor(db, {
              operatorId: OP,
              merchantId: demoId(`merchant:${s.name}`),
              actorId: people.operatorAdmin.userId,
              displayName: s.vendor,
              pinHash,
            }),
          );
          const posId = demoId(`pos:${s.name}`);
          const items = await q<{ id: string; price: number }>(
            `SELECT id, unit_price::int AS price FROM catalog_item
            WHERE pos_id = $1 AND active ORDER BY label_fr`,
            [posId],
          );
          return { ...s, vendorId, posId, items };
        }),
      );
      const terminals: PayTerminal[] = [];
      for (const s of shops) {
        const t = await pw.terminal({ mode: 'CATALOG_POS', posId: s.posId, vendorId: s.vendorId });
        await withOwner(async (db) => {
          await db.query(`SELECT set_config('app.operator_id', $1, false)`, [OP]);
          await db.query('SELECT set_device_model($1, $2, $3)', [t.t.deviceId, ...s.model]);
        });
        terminals.push(t);
      }
      const desk1 = await pw.terminal({ mode: 'TOPUP_DESK', posId: null });
      const desk2 = await pw.terminal({ mode: 'TOPUP_DESK', posId: null });
      log(`terminaux enrôlés : ${terminals.length} caisses, 2 guichets`);

      // ----- sessions de caisse ouvertes (route) ; recharges en espèces (route)
      const open = async (t: PayTerminal) => {
        const res = await deskReq(t.t, '/cash-sessions', people.cashier, {});
        must(res, 201, 'ouverture de caisse');
        return String(res.body.cash_session_id);
      };
      const session1 = await open(desk1);
      const session2 = await open(desk2);
      const cash = await pw.media(CASH_BRACELETS, 0);
      let deskTotal = 0;
      for (const [i, m] of cash.entries()) {
        const target = i < 9 ? desk1 : desk2;
        const res = await deskReq(target.t, '/topups/desk', people.cashier, {
          amount: TOPUP,
          currency: 'XOF',
          method: 'CASH',
          occurred_at: new Date(Date.now() - 60_000).toISOString(),
          tap: pw.tap(m),
        });
        must(res, 201, 'recharge espèces');
        if (target === desk1) deskTotal += TOPUP;
      }
      // Recharge « payée » (PSP simulée) pour les deux derniers bracelets (même fonction que seed-demo.ts).
      const psp = await pw.media(BRACELETS - CASH_BRACELETS, TOPUP);
      const wallets: PayMedia[] = [...cash, ...psp];
      log(`recharges : ${CASH_BRACELETS} en espèces par la route, ${psp.length} PSP simulées`);

      // ----- ventes par la route (lignes de catalogue), réparties sur 2 points de vente / 2 vendeurs
      const saleIds: Array<{ id: string; terminal: PayTerminal; media: PayMedia }> = [];
      for (let i = 0; i < SALES; i++) {
        const shop = shops[i % 2]!;
        const terminal = terminals[i % 2]!;
        const m = wallets[(i >> 1) % wallets.length]!;
        const picks: Array<[number, number]> = [
          [i % shop.items.length, 1 + (i % 2)],
          [(i + 1) % shop.items.length, 1],
        ];
        const lines = picks.map(([k, quantity]) => ({
          product_id: shop.items[k]!.id,
          quantity,
          unit_price: shop.items[k]!.price,
        }));
        const body = {
          amount: lines.reduce((sum, l) => sum + l.quantity * l.unit_price, 0),
          currency: 'XOF',
          occurred_at: new Date().toISOString(),
          vendor_session_id: terminal.sessionId,
          lines,
          tap: pw.tap(m),
        };
        const res = await pw.pay(terminal, body);
        must(res, 201, `vente ${i + 1}`);
        saleIds.push({ id: String(res.body.transaction_id), terminal, media: m });
      }
      log(`${SALES} ventes avec lignes`);

      // ----- annulations par le vendeur (route du terminal) : 3 ventes
      for (const s of saleIds.slice(0, REVERSED)) {
        const res = await s.terminal.t.request(
          api.baseUrl,
          api.tls.serverCaPem,
          {
            method: 'POST',
            path: `/payments/${s.id}/reversal`,
            body: {
              reason: 'INPUT_ERROR',
              comment: 'Erreur de saisie',
              occurred_at: new Date().toISOString(),
              vendor_session_id: s.terminal.sessionId,
            },
            idempotencyKey: s.terminal.t.seqKey(),
          },
          { headers: { 'x-authority-epoch': '0' } },
        );
        must(res, 201, 'annulation');
      }
      log(`${REVERSED} ventes annulées`);

      // ----- demande à deux personnes : annulation demandée par un superviseur (reste PENDING)
      const target = saleIds[REVERSED + 1]!;
      const asked = await person('POST', `/payments/${target.id}/reversal`, people.supervisor, {
        reason: 'CUSTOMER_CANCELLED',
        comment: 'Client parti',
        occurred_at: new Date().toISOString(),
      });
      must(asked, 202, 'demande d’annulation');
      log('1 demande à deux personnes en attente (PENDING)');

      // ----- caisse 1 : comptée avec un manque puis fermée (anomalie d'écart) ; caisse 2 : reste ouverte
      const counted = deskTotal - 1_500;
      const count = await deskReq(desk1.t, `/cash-sessions/${session1}/counts`, people.cashier, {
        counted_amount: counted,
        counted_at: new Date().toISOString(),
      });
      must(count, 200, 'comptage');
      const closed = await person('POST', `/cash-sessions/${session1}/close`, people.supervisor);
      must(closed, 200, 'fermeture de caisse');
      log(
        `caisse 1 fermée (théorique ${deskTotal}, compté ${counted}), caisse 2 ouverte (${session2})`,
      );

      // ----- versement : droits des commerçants issus des ventes ; une demande approuvée par une autre personne
      try {
        const rights = await q<{ pid: string; net: string }>(
          `SELECT pp.owner_party_id AS pid, pp.net_claim::text AS net FROM party_position pp
          WHERE pp.ledger_id = $1 AND pp.net_claim > 0 AND pp.owner_party_id = $2`,
          [ledgerId, demoId('merchant:Bar Démo')],
        );
        if (rights.length === 0)
          throw new Error('aucun droit net pour le commerçant Le Comptoir du Baobab');
        const amount = Math.min(Number(rights[0]!.net), 5_000);
        const asked = await person(
          'POST',
          `/ledgers/${ledgerId}/payout-batches/approval-requests`,
          people.organizerAdmin,
          {
            lines: [
              {
                beneficiary_party_id: rights[0]!.pid,
                amount,
                currency: 'XOF',
                method: 'BANK_TRANSFER',
                iban: 'SN08SN0100152000048500003035',
              },
            ],
          },
        );
        must(asked, 202, 'demande de versement');
        const approved = await person(
          'POST',
          `/approval-requests/${String(asked.body.approval_request_id)}/approve`,
          people.organizerAdmin2,
          {},
        );
        must(approved, 200, 'approbation du versement');
        if (approved.body.status !== 'EXECUTED')
          throw new Error(`demande de versement ${String(approved.body.status)}`);
        log(`versement de ${amount} XOF demandé puis approuvé`);
      } catch (error) {
        log(`versement NON créé (hors enchaînement simple) : ${String(error)}`);
      }
    }
    await fillGaps();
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
