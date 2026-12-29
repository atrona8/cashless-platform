// Activité du banc d'audit (mission AU, WP19, T090) : des ventes, des caisses, une liste noire, une identification
// et un versement RÉELS sur l'événement « En cours » du banc, pour que les scénarios CU-16, 18, 19, 20, 26, 27, 28
// et 31 jouent l'action et non l'écran vide.
//
// Mêmes chemins que le serveur, comme `tools/demo-data/seed-ventes-demo.ts` (outillage réutilisé : `PaymentWorld`,
// `FakeDeviceCa`, `DeviceTokenService`, `seedVendor`) :
//   - les personnes agissent par l'API du banc avec leur vrai jeton Keycloak (participations, rôles, KYC, versement,
//     liste noire, fermeture de caisse) ; les terminaux (HTTPS, trois preuves) parlent à une seconde instance de l'API
//     lancée DANS ce processus sur la même base ; le jeton du caissier voyage dans `X-Staff-Authorization` ;
//   - ventes, recharges en espèces, ouverture et comptage de caisse passent par les ROUTES ; heures réelles (jamais
//     antidatées : la route refuse plus de 120 s d'écart avec la base) ;
//   - AUCUN INSERT direct au grand livre. Écritures d'amorçage du propriétaire, comme `seed-ventes-demo.ts` : clé de
//     bracelet et bracelets personnalisés, terminaux (`enroll_device`), vendeurs (`create_vendor`), catalogue
//     (`create_catalog_*`), client rattaché au portefeuille (`party`, `customer_identity`,
//     `wallet.customer_id`), configuration de la PSP de test (`psp_configuration`) et règle de frais (`fee_rule`),
//     tous hors grand livre (décision du porteur du 16/12/2026). Ces faux (KMS de test, autorité de certification de
//     terminal de test, enrôleur de test) vivent dans le banc seulement : `config.production` les refuse.
// Lancé par `prepare('activite')` (support-wp15.ts), depuis la racine du dépôt :
//   node --require ./tools/demo-data/swc-register.cjs tools/audit-ui/seed-activite.ts
import 'reflect-metadata';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { loadConfig } from '../../apps/api/src/config/config';
import { FakeDeviceCa } from '../../apps/api/src/device-ca/fake-device-ca';
import { DeviceTokenService } from '../../apps/api/src/device-tokens/device-token.service';
import { startHttpsApp, testPinDigester } from '../../apps/api/test/support/app';
import { FakeIdp } from '../../apps/api/test/support/fake-idp';
import { send as sendRaw } from '../../apps/api/test/support/test-terminal';
import { TenantTx } from '../../apps/api/src/db/tenant-tx';
import { PSP_SECRET_STORE } from '../../apps/api/src/psp/psp.tokens';
import type { FakePspSecretStore } from '../../apps/api/src/psp/fake/fake-psp-secret-store';
import {
  fakeEvents,
  signFakeNotification,
  type FakeEvent,
} from '../../apps/api/src/psp/fake/fake-notification-signer';
import * as dbSupport from '../../apps/api/test/support/db';
import type { MediaWorld } from '../../apps/api/test/support/media-fixtures';
import { createBatch } from '../../apps/api/test/support/media-fixtures';
import {
  PaymentWorld,
  PIN,
  type PayMedia,
  type PayTerminal,
} from '../../apps/api/test/integration/payments/payments-fixtures';
import { ProcessingWorld } from '../../apps/api/test/integration/offline/processing-fixtures';
import { asOperator, seedVendor } from '../../apps/api/test/integration/vendors/vendor-fixtures';
import {
  account,
  api,
  auditEnv,
  ensureForeignEvent,
  ensureLiveEvent,
  ensureStaff,
  loadState,
  saveState,
  type AuditEnv,
  type AuditState,
} from '../../apps/back-office/e2e/audit/seed';

const { withOwner } = dbSupport;
const log = (m: string): void => console.log(`[seed-activite] ${m}`);

async function q<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return withOwner(async (db) => (await db.query<T>(sql, params)).rows);
}

function must<T>(status: number, body: T, ok: number[], what: string): T {
  if (!ok.includes(status))
    throw new Error(`${what} : HTTP ${status} ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

/** Appel de l'API du banc par une personne ; refuse tout statut hors `ok`. */
async function call<T = Record<string, unknown>>(
  e: AuditEnv,
  login: string,
  method: 'GET' | 'POST',
  path: string,
  body: unknown,
  ok: number[],
  what: string,
): Promise<T> {
  const r = await api<T>(e, login, method, path, body);
  return must(r.status, r.body, ok, what);
}

async function main(): Promise<void> {
  const e = auditEnv();
  let s = loadState(e);
  s = await ensureStaff(e, s);
  s = await ensureLiveEvent(e, s);
  s = await ensureForeignEvent(e, s);
  if (s.facts.activite === 'ok') {
    log('activité déjà présente : rien à écrire.');
    return;
  }
  const config = loadConfig();
  if (config.production)
    throw new Error('Activité du banc refusée en configuration de production.');
  const dbName = new URL(e.ownerUrl).pathname.slice(1);
  if (!/^cashless_(au|audit)/.test(dbName))
    throw new Error(`Base refusée pour le banc : ${dbName}`);

  const op = s.operatorA!.id;
  const organizer = s.organizerA!.id;
  const ev = s.facts.liveEventId!;
  const org1 = account(s, 'ORGANIZER_ADMIN', 1, 'A');
  const org2 = account(s, 'ORGANIZER_ADMIN', 2, 'A');
  const ope1 = account(s, 'OPERATOR_ADMIN', 1, 'A');
  const sup1 = account(s, 'SUPERVISOR', 1, 'A');
  const sup2 = account(s, 'SUPERVISOR', 2, 'A');
  const cash1 = account(s, 'CASHIER', 1, 'A');
  const mch1 = account(s, 'MERCHANT_ADMIN', 1, 'A');

  // 1. Rôles sur l'événement en cours : le superviseur 1 et le caissier 1 y agissent (API, par l'organisateur 1).
  for (const [who, role] of [
    [sup1, 'SUPERVISOR'],
    [sup2, 'SUPERVISOR'],
    [cash1, 'CASHIER'],
  ] as const)
    await call(
      e,
      org1.login,
      'POST',
      `/operators/${op}/users/${who.userId}/role-assignments`,
      { role, scope_type: 'EVENT', scope_id: ev },
      [200, 201, 202, 409],
      `rôle ${role} sur l'événement en cours`,
    );
  log('rôles superviseurs 1 et 2 et caissier 1 sur l’événement en cours');

  // 2. Participation des deux commerçants à l'événement en cours (à deux : demande puis approbation) et points de vente.
  const merchants = [
    { kind: 'EXTERNAL' as const, entry: s.merchantExternal! },
    { kind: 'INTERNAL' as const, entry: s.merchantInternal! },
  ];
  const shops: Array<{ kind: string; merchantId: string; posId: string; participationId: string }> =
    [];
  for (const m of merchants) {
    const already = await q<{ id: string }>(
      `SELECT id FROM merchant_participation WHERE event_id = $1 AND merchant_id = $2`,
      [ev, m.entry.id],
    );
    const asked = already[0]
      ? {}
      : await call<{ approval_request_id?: string }>(
          e,
          org1.login,
          'POST',
          `/operators/${op}/events/${ev}/participations`,
          { merchant_id: m.entry.id, link_type: m.kind },
          [201, 202],
          `participation ${m.kind}`,
        );
    if ('approval_request_id' in asked && asked.approval_request_id)
      await call(
        e,
        org2.login,
        'POST',
        `/approval-requests/${asked.approval_request_id}/approve`,
        {},
        [200],
        `approbation de la participation ${m.kind}`,
      );
    const part = (
      await q<{ id: string }>(
        `SELECT id FROM merchant_participation WHERE event_id = $1 AND merchant_id = $2`,
        [ev, m.entry.id],
      )
    )[0];
    if (!part) throw new Error(`participation ${m.kind} absente après approbation`);
    const posExists = await q<{ id: string }>(
      `SELECT id FROM point_of_sale WHERE participation_id = $1 AND name LIKE 'AUDIT-PDV-Activite-%'`,
      [part.id],
    );
    const posAsked: { approval_request_id?: string } = posExists[0]
      ? {}
      : await call<{ pos_id?: string; approval_request_id?: string }>(
          e,
          org1.login,
          'POST',
          `/operators/${op}/participations/${part.id}/points-of-sale`,
          { name: `AUDIT-PDV-Activite-${m.kind}` },
          [201, 202],
          `point de vente ${m.kind}`,
        );
    if (posAsked.approval_request_id)
      await call(
        e,
        org2.login,
        'POST',
        `/approval-requests/${posAsked.approval_request_id}/approve`,
        {},
        [200],
        `approbation du point de vente ${m.kind}`,
      );
    const pos = (
      await q<{ id: string }>(
        `SELECT id FROM point_of_sale WHERE participation_id = $1 AND name LIKE 'AUDIT-PDV-Activite-%'`,
        [part.id],
      )
    )[0];
    if (!pos) throw new Error(`point de vente ${m.kind} absent`);
    shops.push({ kind: m.kind, merchantId: m.entry.id, posId: pos.id, participationId: part.id });
  }
  log(`participations et points de vente : ${shops.map((x) => x.kind).join(', ')}`);

  // 3. Seconde instance de l'API dans ce processus (mêmes jetons Keycloak, même base) et monde de paiement.
  const ledgerId = (
    await q<{ id: string }>(`SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = $1`, [
      ev,
    ])
  )[0]?.id;
  if (!ledgerId) throw new Error('grand livre de l’événement en cours absent');
  // Clé de bracelet PARTAGÉE par le vrai chemin : demande à deux (API), puis commande d'administration des clés
  // lancée par l'exploitant (`main.key-admin --once`, service de clés de test du banc). Aucune écriture directe.
  const ope2 = account(s, 'OPERATOR_ADMIN', 2, 'A');
  if ((await q(`SELECT 1 FROM tag_key WHERE operator_id = $1`, [op])).length === 0) {
    const asked = await call<{ approval_request_id: string }>(
      e,
      ope1.login,
      'POST',
      `/operators/${op}/tag-keys`,
      { scope: 'SHARED' },
      [202],
      'demande de clé de bracelet',
    );
    await call(
      e,
      ope2.login,
      'POST',
      `/approval-requests/${asked.approval_request_id}/approve`,
      {},
      [200],
      'approbation de la clé de bracelet',
    );
    execFileSync(process.execPath, ['--require', 'tsx/cjs', 'dist/main.key-admin.js', '--once'], {
      cwd: resolve(__dirname, '../../apps/api'),
      env: process.env,
      stdio: ['ignore', 'inherit', 'inherit'],
      timeout: 120_000,
    });
  }
  const sharedKey = (
    await q<{ key_index: number; kms_key_ref: string }>(
      `SELECT key_index, kms_key_ref FROM tag_key WHERE operator_id = $1 ORDER BY key_index LIMIT 1`,
      [op],
    )
  )[0];
  if (!sharedKey) throw new Error('clé de bracelet non créée par la commande d’administration');
  const keyRef = sharedKey.kms_key_ref;
  s.facts.sharedKeyIndex = String(sharedKey.key_index);
  const batchId = await withOwner((db) =>
    createBatch(db, { operatorId: op, organizerId: organizer, eventId: ev, status: 'ACTIVE' }),
  );
  const idp = await FakeIdp.create(config.oidc);
  const server = await startHttpsApp(undefined, { identity: idp });
  try {
    const pw = new PaymentWorld();
    pw.w = {
      idp,
      ops: { a: op, b: s.operatorB!.id },
      ids: {
        organizerA: organizer,
        organizerB: s.organizerB!.id,
        eventA: ev,
        ledgerA: ledgerId,
        walletA: '',
      },
      keyRef: { a: keyRef, b: '' },
      operatorAdminA: { userId: ope1.userId },
    } as unknown as MediaWorld;
    pw.api = server;
    pw.ca = await FakeDeviceCa.fromFiles({
      certFile: server.tls.deviceCaCertFile,
      keyFile: server.tls.deviceCaFakeKeyFile,
    });
    pw.tokens = server.app.get(DeviceTokenService, { strict: false });
    pw.hasher = testPinDigester();
    pw.batchId = batchId;
    await activity(e, s, pw, { shops, sup1, cash1, mch1, org1, org2, ope1, op, ev, ledgerId });
  } finally {
    await server.close();
  }
  s = loadState(e);
  s.facts.activite = 'ok';
  saveState(e, s);
  log('terminé.');
}

interface Ctx {
  shops: Array<{ kind: string; merchantId: string; posId: string; participationId: string }>;
  sup1: { login: string; userId: string };
  cash1: { login: string; userId: string; subject: string };
  mch1: { login: string; userId: string };
  org1: { login: string; userId: string };
  org2: { login: string; userId: string };
  ope1: { login: string; userId: string };
  op: string;
  ev: string;
  ledgerId: string;
}

async function activity(e: AuditEnv, s: AuditState, pw: PaymentWorld, c: Ctx): Promise<void> {
  // Catalogue (fonctions de la base), vendeur et terminal par point de vente.
  const pinHash = await pw.hasher.hash(PIN);
  const terminals: Array<{
    kind: string;
    terminal: PayTerminal;
    items: Array<{ id: string; price: number }>;
    vendorId: string;
  }> = [];
  for (const sh of c.shops) {
    const had = await q<{ id: string; price: number }>(
      `SELECT id, unit_price::int AS price FROM catalog_item WHERE pos_id = $1 AND active ORDER BY label_fr`,
      [sh.posId],
    );
    const items =
      had.length >= 3
        ? had
        : await withOwner((db) =>
            pw.seedCatalog(db, sh.posId, [
              ['Jus de bissap', 'Bissap juice', 1500],
              ['Brochette', 'Skewer', 2500],
              ['Eau', 'Water', 500],
            ]),
          );
    await withOwner((db) =>
      asOperator(db, c.op, () =>
        db.query('SELECT open_participation_account($1)', [sh.participationId]),
      ),
    ).catch((error: unknown) => log(`compte de participation : ${String(error).slice(0, 120)}`));
    const vendorId =
      (
        await q<{ id: string }>(
          `SELECT id FROM vendor WHERE merchant_id = $1 AND display_name = $2`,
          [sh.merchantId, `AUDIT-Vendeur-${sh.kind}`],
        )
      )[0]?.id ??
      (await withOwner((db) =>
        seedVendor(db, {
          operatorId: c.op,
          merchantId: sh.merchantId,
          actorId: c.ope1.userId,
          displayName: `AUDIT-Vendeur-${sh.kind}`,
          pinHash,
        }),
      ));
    const terminal = await pw.terminal({ mode: 'CATALOG_POS', posId: sh.posId, vendorId });
    terminals.push({ kind: sh.kind, terminal, items, vendorId });
  }
  log(`terminaux enrôlés : ${terminals.length}, catalogues posés`);

  // Caisse : terminal de guichet, caissier 1 (jeton Keycloak réel dans X-Staff-Authorization).
  const desk = await pw.terminal({ mode: 'TOPUP_DESK', posId: null });
  // Jeton de SESSION du personnel de terrain (royaume des terminaux, faux du banc) pour la vraie personne caissier 1.
  const cashToken = `Bearer ${await pw.w.idp.staffToken(
    { userId: c.cash1.userId, subject: c.cash1.subject, token: '', operatorId: c.op },
    desk.t.deviceId,
  )}`;
  const deskReq = (path: string, body: unknown) =>
    desk.t.request(
      pw.api.baseUrl,
      pw.api.tls.serverCaPem,
      { method: 'POST', path, body, idempotencyKey: desk.t.seqKey() },
      { headers: { 'x-staff-authorization': cashToken } },
    );
  const sessions: string[] = [];
  const totals: number[] = [];
  const medias: PayMedia[] = [];
  for (let i = 0; i < 2; i++) {
    const opened = await deskReq('/cash-sessions', {});
    must(opened.status, opened.text, [201], 'ouverture de caisse');
    const sessionId = String(opened.body.cash_session_id);
    const bracelets = await pw.media(4, 0);
    let total = 0;
    for (const m of bracelets) {
      const res = await deskReq('/topups/desk', {
        amount: 20_000,
        currency: 'XOF',
        method: 'CASH',
        occurred_at: new Date().toISOString(),
        tap: pw.tap(m),
      });
      must(res.status, res.text, [201], 'recharge en espèces');
      total += 20_000;
    }
    medias.push(...bracelets);
    sessions.push(sessionId);
    totals.push(total);
    // La première session est comptée avec un manque puis FERMÉE par le superviseur 1 (anomalie d'écart) ; la seconde
    // est comptée avec un manque et laissée OUVERTE : CU-19 la ferme par l'écran.
    const counted = await deskReq(`/cash-sessions/${sessionId}/counts`, {
      counted_amount: total - 2_000 * (i + 1),
      counted_at: new Date().toISOString(),
    });
    must(counted.status, counted.text, [200], 'comptage');
    if (i === 0) {
      await call(
        e,
        c.sup1.login,
        'POST',
        `/cash-sessions/${sessionId}/close`,
        {},
        [200],
        'fermeture de caisse',
      );
    } else {
      // Nouvelle recharge APRÈS le comptage impossible : la caisse reste « comptée, à fermer ».
      s.facts.cashSessionOpen = sessionId;
    }
  }
  // Dépôt des espèces en banque (route de l'API, à deux : organisateur 1 demande, organisateur 2 approuve) : le compte
  // bancaire du grand livre reçoit les espèces de la caisse fermée ; sans cela aucun versement ne peut être « Payé ».
  const depositAsked = await call<{ approval_request_id: string }>(
    e,
    c.org1.login,
    'POST',
    `/ledgers/${c.ledgerId}/cash-deposits/approval-requests`,
    { amount: 78_000, bank_reference: 'BORD-AUDIT-0001' },
    [202],
    'demande de dépôt en banque',
  );
  await call(
    e,
    c.org2.login,
    'POST',
    `/approval-requests/${depositAsked.approval_request_id}/approve`,
    {},
    [200],
    'approbation du dépôt en banque',
  );
  log('78 000 XOF déposés en banque (toute la caisse fermée) (à deux)');
  log(`caisses : 1 fermée avec écart, 1 comptée et ouverte (${sessions[1]})`);

  // Ventes par la route (lignes de catalogue), heures réelles, deux points de vente.
  const sales: Array<{ id: string; kind: string }> = [];
  for (let i = 0; i < 12; i++) {
    const t = terminals[i % terminals.length]!;
    const m = medias[i % medias.length]!;
    const picks = [t.items[i % 3]!, t.items[(i + 1) % 3]!];
    const lines = picks.map((it, k) => ({
      product_id: it.id,
      quantity: 1 + ((i + k) % 2),
      unit_price: it.price,
    }));
    const res = await pw.pay(t.terminal, {
      amount: lines.reduce((sum, l) => sum + l.quantity * l.unit_price, 0),
      currency: 'XOF',
      occurred_at: new Date().toISOString(),
      vendor_session_id: t.terminal.sessionId,
      lines,
      tap: pw.tap(m),
    });
    must(res.status, res.text, [201], `vente ${i + 1}`);
    sales.push({ id: String(res.body.transaction_id), kind: t.kind });
  }
  log(`${sales.length} ventes par la route de paiement`);
  s.facts.saleExternal = sales.find((x) => x.kind === 'EXTERNAL')!.id;

  // Liste noire : le superviseur 1 met un bracelet en liste noire (API) ; CU-19 le sort à deux.
  const blacklisted = medias[medias.length - 1]!;
  await call(
    e,
    c.sup1.login,
    'POST',
    `/operators/${c.op}/media/${blacklisted.media.id}/blacklist`,
    { reason: 'Bracelet signalé perdu au guichet' },
    [200, 201, 202],
    'liste noire',
  );
  s.facts.blacklistedMediaUid = blacklisted.media.uid;
  log('1 bracelet en liste noire');

  // Numéros manquants : un terminal reçoit par la route `POST /offline-batches` les numéros 1, 2, 5 et 6 (journal hors
  // ligne signé) ; les trous 3 et 4 deviennent des anomalies SEQ_GAP, que CU-19 lève à deux.
  const ext = c.shops.find((x) => x.kind === 'EXTERNAL')!;
  pw.pos = { merchantId: ext.merchantId, participationId: ext.participationId, posId: ext.posId };
  pw.vendorId = terminals.find((x) => x.kind === 'EXTERNAL')!.vendorId;
  const processing = new ProcessingWorld();
  processing.pw = pw;
  const gapTerminal = await processing.terminal();
  const voidOp = () => ({
    type: 'VOID',
    occurred_at: new Date().toISOString(),
    void_reason: 'ABORTED_BY_OPERATOR',
  });
  must((await processing.submit(gapTerminal, [voidOp(), voidOp()])).status, '', [200], 'lot 1-2');
  const second = await processing.submit(gapTerminal, [voidOp(), voidOp()], { fromSeq: 5 });
  must(second.status, second.text, [200], 'lot 5-6');
  s.facts.gapDeviceId = gapTerminal.t.deviceId;
  s.facts.gapSeq = '3';
  log(`numéros manquants 3 et 4 du terminal ${gapTerminal.t.deviceId.slice(0, 8)}`);

  // Portefeuille bloqué par une contestation de paiement (CU-27), par le vrai chemin : recharge par carte demandée
  // (`create_psp_topup`), notification de succès SIGNÉE par le faux signeur du banc et postée sur la route publique des
  // notifications, solde dépensé par des ventes réelles, puis notification de contestation signée : le portefeuille est
  // bloqué par le gestionnaire de contestations. Faux de banc : prestataire de paiement simulé (config et coffre de test).
  {
    const blockMedia = medias[2]!;
    const holder = (
      await q<{ id: string }>('SELECT funds_holder_id AS id FROM ledger WHERE id = $1', [
        c.ledgerId,
      ])
    )[0]!.id;
    const ref = `psp/${holder}/audit-card-${randomUUID().slice(0, 8)}`;
    const cfg = (
      await q<{ id: string }>(
        `INSERT INTO psp_configuration (operator_id, organizer_id, method, provider, holder_party_id,
                secret_ref, compliance_ref, status, is_default, valid_from, created_by, approved_by, activated_at)
         VALUES ($1, $2, 'CARD', 'STRIPE', $3, $4, 'KYB-AUDIT', 'ACTIVE', true, '2026-01-01', $5, $6, now())
         RETURNING psp_configuration_id AS id`,
        [c.op, s.organizerA!.id, holder, ref, c.ope1.userId, c.org1.userId],
      )
    )[0]!.id;
    const secret = `audit-secret-${randomUUID()}`;
    (pw.api.app.get(PSP_SECRET_STORE, { strict: false }) as FakePspSecretStore).put(ref, {
      current: secret,
      adapter: 'audit-adapter-key',
    });
    await q(
      `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose,
                             basis, rate_bps, trigger, valid_from)
       VALUES ($1, 'PSP_CONFIGURATION', $2, 'ORG_FPSP', 'PSP_FRAIS', 'TOPUP_AMOUNT', 150, 'REALTIME', '2026-01-01')`,
      [c.op, cfg],
    );
    const cardCustomer = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
         VALUES ($1, 'CUSTOMER', $2, 'AUDIT-Client-Conteste', 'SN')`,
        [cardCustomer, c.op],
      );
      await db.query('UPDATE wallet SET customer_id = $2 WHERE id = $1', [
        blockMedia.walletId,
        cardCustomer,
      ]);
    });
    const topupId = randomUUID();
    await pw.api.app
      .get(TenantTx, { strict: false })
      .run(c.op, (client) =>
        client.query('SELECT * FROM create_psp_topup($1,$2,$3,$4,$5,$6,$7,$8,$9)', [
          topupId,
          blockMedia.walletId,
          'CARD',
          '10000',
          'CUSTOMER',
          null,
          null,
          cardCustomer,
          new Date(Date.now() + 3_600_000),
        ]),
      );
    const post = (event: FakeEvent) => {
      const signed = signFakeNotification({ provider: 'STRIPE', secret, event });
      return sendRaw(
        {
          url: new URL(`${pw.api.baseUrl}/webhooks/stripe/${cfg}`),
          method: 'POST',
          headers: { 'content-type': 'application/json', ...signed.headers },
          body: signed.rawBody.toString('utf8'),
          cert: null,
          key: null,
        },
        pw.api.tls.serverCaPem,
      );
    };
    const paid = await post(
      fakeEvents.succeeded({
        id: `evt-${randomUUID()}`,
        merchantReference: topupId,
        paymentId: `pay-${topupId.slice(0, 8)}`,
        amount: 10000,
        currency: 'XOF',
        card: { fingerprint: `fp-${blockMedia.walletId.slice(0, 8)}`, threeDs: 'SUCCEEDED' },
      }),
    );
    must(
      paid.status,
      paid.text,
      [200, 201, 202, 204],
      'notification de succès de la recharge par carte',
    );
    // Le solde payé est dépensé par des ventes réelles (articles de 500, 1 500 et 2 500) jusqu'à moins de 500.
    const shop = terminals.find((x) => x.kind === 'EXTERNAL')!;
    for (let guard = 0; guard < 30; guard += 1) {
      const left = await pw.spendable(blockMedia.walletId);
      const item = [...shop.items].sort((a, b) => b.price - a.price).find((it) => it.price <= left);
      if (!item) break;
      const sale = await pw.pay(shop.terminal, {
        amount: item.price,
        currency: 'XOF',
        occurred_at: new Date().toISOString(),
        vendor_session_id: shop.terminal.sessionId,
        lines: [{ product_id: item.id, quantity: 1, unit_price: item.price }],
        tap: pw.tap(blockMedia),
      });
      must(sale.status, sale.text, [201], 'vente du solde contesté');
    }
    const disputed = await post(
      fakeEvents.dispute({
        id: `evt-dp-${randomUUID()}`,
        merchantReference: topupId,
        paymentId: `pay-${topupId.slice(0, 8)}`,
        amount: 10000,
        currency: 'XOF',
        disputeId: `dp-${randomUUID()}`,
        disputeAmount: 2000,
      }),
    );
    must(disputed.status, disputed.text, [200, 201, 202, 204], 'notification de contestation');
    const blocked = await q<{ status: string }>('SELECT status FROM wallet WHERE id = $1', [
      blockMedia.walletId,
    ]);
    if (blocked[0]?.status !== 'BLOCKED')
      throw new Error(`portefeuille non bloqué par la contestation (${blocked[0]?.status})`);
    s.facts.blockedWalletId = blockMedia.walletId;
    log('1 portefeuille bloqué par une contestation de paiement');
  }

  // Client identifié (KYC) : portefeuille rattaché à un client, identification au guichet par l'organisateur 1.
  const kycMedia = medias[1]!;
  const customerId = randomUUID();
  await withOwner(async (db) => {
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
       VALUES ($1, 'CUSTOMER', $2, 'AUDIT-Client-Identifie', 'SN')`,
      [customerId, c.op],
    );
    await db.query(
      'INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)',
      [customerId, c.op, `+9997${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`],
    );
    await db.query('UPDATE wallet SET customer_id = $2 WHERE id = $1', [
      kycMedia.walletId,
      customerId,
    ]);
    // Migration 0150 : un agent sans téléphone enregistré ne peut pas identifier.
    await db.query('UPDATE app_user SET phone = $2 WHERE id = $1 AND phone IS NULL', [
      c.org1.userId,
      `+9997${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
    ]);
  });
  const kyc = await call<{ kyc_verification_id?: string; id?: string }>(
    e,
    c.org1.login,
    'POST',
    '/kyc-verifications',
    {
      wallet_id: kycMedia.walletId,
      id_type: 'NATIONAL_ID',
      id_country: 'SN',
      id_last4: '4821',
      id_expires_on: '2031-05-31',
    },
    [201],
    'identification',
  );
  s.facts.kycId = String(kyc.kyc_verification_id ?? kyc.id);
  log('1 client identifié');

  // Versement : en modèle plateforme seul le prestataire (ou la plateforme) est payé, et son droit ne naît qu'au
  // règlement de l'événement (rapprochement puis passage en règlement). Demande à deux seulement s'il existe un droit.
  const rights = await call<{
    data: Array<{ party_kind: string; party_id: string; available: number }>;
  }>(
    e,
    c.ope1.login,
    'GET',
    `/ledgers/${c.ledgerId}/payout-entitlements`,
    undefined,
    [200],
    'droits',
  );
  const operatorRight = rights.data.find((r) => r.party_kind === 'OPERATOR' && r.available > 0);
  if (operatorRight) {
    // Le versement au prestataire solde exactement ses droits regroupés : un seul lot à la fois. CU-16 le valide, en
    // enregistre l'échec (par une troisième personne), puis rejoue un lot demandé par l'écran et le confirme.
    const asked = await call<{ approval_request_id: string }>(
      e,
      c.ope1.login,
      'POST',
      `/ledgers/${c.ledgerId}/payout-batches/approval-requests`,
      {
        lines: [
          {
            beneficiary_party_id: operatorRight.party_id,
            amount: operatorRight.available,
            currency: 'XOF',
            method: 'BANK_TRANSFER',
            iban: 'SN08SN0100152000048500003035',
          },
        ],
      },
      [202],
      'demande de versement',
    );
    s.facts.payoutRequestId = asked.approval_request_id;
    log('1 lot de versement demandé, en attente de la seconde personne');
  } else log('aucun droit à verser au prestataire avant le règlement : versement non demandé');
  saveState(e, s);
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(
      `[seed-activite] échec : ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  },
);
