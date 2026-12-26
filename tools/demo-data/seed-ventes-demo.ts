// Ventes de DÉMONSTRATION supplémentaires pour l'événement A (« Festival Sons du Fleuve 2026 ») : du volume et de la
// variété sur TOUS ses points de vente (demande du porteur du 10/12/2026 : « ajoute des ventes aux événements pour les
// rendre plus intéressants »). Développement seulement, mêmes gardes que `seed-backoffice-demo.ts`.
//
// Mêmes chemins que le serveur : une API réelle est démarrée dans ce processus et chaque vente passe par la ROUTE de
// paiement du terminal (lignes de catalogue, plafonds, attribution, grand livre). Écritures d'amorçage seulement pour
// les bracelets rechargés (PSP simulée, `post_transaction`, comme `seed-demo.ts`), les terminaux (fonctions de la base)
// et un vendeur par commerçant qui n'en a pas (`create_vendor`). Aucun INSERT direct dans le grand livre.
//
// Heure des ventes : celle du lancement. La route refuse une heure à plus de 120 s de la base (§9.6) et le grand livre
// est immuable : les ventes ne sont jamais antidatées. Relancer le script plus tard étale les ventes dans le temps.
// Non idempotent : chaque lancement AJOUTE des ventes (par défaut 150 ; `VENTES=<n>`).
// À lancer APRÈS `seed-demo.ts`, `seed-staff.ts` et `seed-backoffice-demo.ts` :
//   VENTES=150 node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-ventes-demo.ts
import 'reflect-metadata';
import { randomInt } from 'node:crypto';
import { loadConfig } from '../../apps/api/src/config/config';
import { FakeDeviceCa } from '../../apps/api/src/device-ca/fake-device-ca';
import { DeviceTokenService } from '../../apps/api/src/device-tokens/device-token.service';
import { startHttpsApp, testPinDigester } from '../../apps/api/test/support/app';
import * as dbSupport from '../../apps/api/test/support/db';
import { demoId } from './seed-demo';
import { VENDOR_TO_ACTIVATE_NAME } from './seed-staff';
import { checkSeedTarget } from './seed-guard';
import { FakeIdp } from '../../apps/api/test/support/fake-idp';
import type { MediaWorld } from '../../apps/api/test/support/media-fixtures';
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
const TOPUP = 50_000;
/** Noms fictifs des vendeurs créés pour un commerçant qui n'en a pas. */
const VENDOR_NAMES = [
  'Awa Ndiaye',
  'Babacar Sène',
  'Mame Diarra Fall',
  'Pape Gueye',
  'Sokhna Diop',
];

const { withOwner } = dbSupport;
const log = (message: string): void => console.log(`[seed-ventes-demo] ${message}`);

async function q<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return withOwner(async (db) => (await db.query<T>(sql, params)).rows);
}

async function main(): Promise<void> {
  const count = Number(process.env.VENTES ?? 150);
  if (!Number.isInteger(count) || count < 1 || count > 2000)
    throw new Error('VENTES : entier de 1 à 2000 attendu.');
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
    DATABASE_URL_APP_CONFIG: config.databaseUrl,
    DATABASE_URL_PLATFORM_CONFIG: config.platformDatabaseUrl,
  });
  log(`base visée : ${target.database} (${target.endpoint})`);

  const ledgerId = (
    await q<{ id: string }>(`SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = $1`, [
      EVENT,
    ])
  )[0]?.id;
  const batchId = (
    await q<{ id: string }>(
      `SELECT id FROM media_batch WHERE operator_id = $1 AND event_id = $2 ORDER BY id LIMIT 1`,
      [OP, EVENT],
    )
  )[0]?.id;
  if (!ledgerId || !batchId)
    throw new Error(
      "Événement de démo A incomplet : lancer d'abord seed-demo.ts, seed-staff.ts et seed-backoffice-demo.ts.",
    );

  // Points de vente de l'événement A qui ont un catalogue, avec leur commerçant.
  const posRows = await q<{ pos_id: string; name: string; merchant_id: string }>(
    `SELECT p.id AS pos_id, p.name, mp.merchant_id
       FROM point_of_sale p JOIN merchant_participation mp ON mp.id = p.participation_id
      WHERE mp.event_id = $1
        AND EXISTS (SELECT 1 FROM catalog_item c WHERE c.pos_id = p.id AND c.active)
      ORDER BY p.name`,
    [EVENT],
  );
  if (posRows.length === 0)
    throw new Error("Aucun point de vente avec catalogue sur l'événement A.");

  const idp = await FakeIdp.create(config.oidc);
  const operatorAdmin = await withOwner((db) =>
    idp.createPerson(db, {
      operatorId: OP,
      roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: OP }],
    }),
  );

  const api = await startHttpsApp(undefined, { identity: idp });
  try {
    const pw = new PaymentWorld();
    pw.w = {
      idp,
      ops: { a: OP, b: OP_B },
      ids: { organizerA: ORG, organizerB: ORG_B, eventA: EVENT, ledgerA: ledgerId, walletA: '' },
      keyRef: { a: KEY_REF, b: '' },
      operatorAdminA: operatorAdmin,
    } as unknown as MediaWorld;
    pw.api = api;
    pw.ca = await FakeDeviceCa.fromFiles({
      certFile: api.tls.deviceCaCertFile,
      keyFile: api.tls.deviceCaFakeKeyFile,
    });
    pw.tokens = api.app.get(DeviceTokenService, { strict: false });
    pw.hasher = testPinDigester();
    pw.batchId = batchId;

    // Un terminal par point de vente, avec un vendeur du commerçant (existant, sinon créé).
    const shops: Array<{
      name: string;
      terminal: PayTerminal;
      items: Array<{ id: string; price: number }>;
    }> = [];
    for (const [i, p] of posRows.entries()) {
      let vendorId = (
        await q<{ id: string }>(
          // Jamais le vendeur « à activer » de seed-staff : il n'a pas le PIN de démo.
          `SELECT id FROM vendor WHERE merchant_id = $1 AND status = 'ACTIVE' AND display_name <> $2
            ORDER BY created_at LIMIT 1`,
          [p.merchant_id, VENDOR_TO_ACTIVATE_NAME],
        )
      )[0]?.id;
      if (!vendorId)
        vendorId = await withOwner(async (db) =>
          seedVendor(db, {
            operatorId: OP,
            merchantId: p.merchant_id,
            actorId: operatorAdmin.userId,
            displayName: VENDOR_NAMES[i % VENDOR_NAMES.length]!,
            pinHash: await pw.hasher.hash(PIN),
          }),
        );
      const items = await q<{ id: string; price: number }>(
        `SELECT id, unit_price::int AS price FROM catalog_item WHERE pos_id = $1 AND active ORDER BY label_fr`,
        [p.pos_id],
      );
      const terminal = await pw.terminal({ mode: 'CATALOG_POS', posId: p.pos_id, vendorId });
      shops.push({ name: p.name, terminal, items });
    }
    log(
      `points de vente : ${shops.map((s) => `${s.name} (${s.items.length} articles)`).join(', ')}`,
    );

    // Bracelets rechargés (PSP simulée) ; chacun sert jusqu'à épuisement de son solde.
    const wallets: Array<{ media: PayMedia; balance: number }> = [];
    const fund = async (n: number) => {
      for (const media of await pw.media(n, TOPUP)) wallets.push({ media, balance: TOPUP });
    };
    await fund(Math.ceil(count / 8));

    let written = 0;
    const byShop = new Map<string, number>();
    for (let i = 0; i < count; i++) {
      const shop = shops[randomInt(shops.length)]!;
      // 1 à 3 articles distincts, quantité 1 à 3 (souvent 1).
      const picks = [...shop.items]
        .sort(() => randomInt(3) - 1)
        .slice(0, 1 + randomInt(Math.min(3, shop.items.length)));
      const lines = picks.map((it) => ({
        product_id: it.id,
        quantity: [1, 1, 1, 2, 2, 3][randomInt(6)]!,
        unit_price: it.price,
      }));
      const amount = lines.reduce((sum, l) => sum + l.quantity * l.unit_price, 0);
      let wallet = wallets.find((w) => w.balance >= amount);
      if (!wallet) {
        await fund(4);
        wallet = wallets.find((w) => w.balance >= amount);
      }
      if (!wallet) throw new Error(`vente de ${amount} XOF plus chère qu'une recharge de ${TOPUP}`);
      const res = await pw.pay(shop.terminal, {
        amount,
        currency: 'XOF',
        occurred_at: new Date().toISOString(),
        vendor_session_id: shop.terminal.sessionId,
        lines,
        tap: pw.tap(wallet.media),
      });
      if (res.status !== 201) throw new Error(`vente ${i + 1} : ${res.status} ${res.text}`);
      wallet.balance -= amount;
      written += 1;
      byShop.set(shop.name, (byShop.get(shop.name) ?? 0) + 1);
    }
    log(`${written} ventes ajoutées : ${[...byShop].map(([n, c]) => `${n} ${c}`).join(', ')}`);
  } finally {
    await api.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(
      `[seed-ventes-demo] échec : ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  });
