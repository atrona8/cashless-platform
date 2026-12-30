// Balayage d'isolation de la mission bracelets-nfc (WP20, T084 ; NFR-004, SC-005). CHAQUE
// opération que la mission a ajoutée au contrat — lue dans openapi.yaml par son champ
// `x-process` (`public`, `personalization`, `tag-keys`), jamais une liste écrite à la main — est
// :
//   1. appelée, sur le processus qui la sert, par le personnel, le terminal et le festivalier
//   d'un
//      AUTRE prestataire (B) sur les objets du prestataire A : refus (403 ou 404), jamais de
//      succès, aucune donnée de A dans le corps, rien de modifié chez A. Exceptions documentées,
//      cas par cas, dans `cases` ;
//   2. servie par le processus annoncé et absente (404, route inconnue) de tous les autres. Une
//   opération du contrat sans cas dans ce fichier fait échouer le test (comme
//   configuration-isolation.spec.ts).
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateClaimCode } from '@cashless/tag-format';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { parse } from 'yaml';
import { ClaimHasher } from '../../../src/kms/claim-hash';
import { newMerchantToken, nonceHash } from '../../../src/payment-requests/qr-token';
import { MISSION_11B_OPERATIONS } from '../../support/mission-11b-operations';
import { MISSION_14H_OPERATIONS } from '../../support/mission-14h-operations';
import { MISSION_14I_OPERATIONS } from '../../support/mission-14i-operations';
import { MISSION_14K_CONTRACT_OPERATIONS } from '../../support/mission-14k-operations';
import { MISSION_14M_CONTRACT_OPERATIONS } from '../../support/mission-14m-operations';
import { MISSION_14O_OPERATIONS } from '../../support/mission-14o-operations';
import { MISSION_AL_SERVED_OPERATIONS } from '../../support/mission-al-operations';
import { MISSION_MU_OPERATIONS } from '../../support/mission-mu-operations';
import { MISSION_PE_OPERATIONS } from '../../support/mission-pe-operations';
import {
  MISSION_RE_CUSTOMER_OPERATIONS,
  MISSION_RE_LIST_OPERATIONS,
} from '../../support/mission-re-operations';
import { MISSION_RS_OPERATIONS } from '../../support/mission-rs-operations';
import { MISSION_AU_MERCHANT_ADMINS_OPERATIONS } from '../../support/mission-au-merchant-admins-operations';
import { MISSION_K_OPERATIONS } from '../../support/mission-k-operations';
import { OPERATOR_CONSOLE_OPERATIONS } from './operator-console-isolation-cases/registry';
import { MISSION_9B_OPERATIONS } from '../../support/mission-9b-operations';
import { createKeyProcess, createTestApp, type KeyProcessApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { createTestCustomer } from '../../support/fake-customer';
import { createTestDevice, type TestDevice } from '../../support/fake-device';
import type { TestPerson } from '../../support/fake-idp';
import {
  activateMedia,
  createBatch,
  createChip,
  createMediaWorld,
  createStation,
  goLive,
  MEDIA_KEY_INDEX,
  openCashDesk,
  ownerRows as rows,
  personalizationBody,
  seedPersonalizedMedia,
  tapBody,
  type MediaWorld,
  type SeededMedia,
} from '../../support/media-fixtures';
import { seedPos, seedVendor } from '../vendors/vendor-fixtures';

const CONTRACT = join(__dirname, '../../../../../packages/contracts/openapi.yaml');
const PROCESSES = ['public', 'personalization', 'tag-keys'] as const;
type MissionProcess = (typeof PROCESSES)[number];
/** Processus démarrés : une opération est absente de chacun de ceux qui ne la servent pas. */
const ALL_PROCESSES = [...PROCESSES, 'tag-check', 'key-admin'] as const;
type AnyProcess = (typeof ALL_PROCESSES)[number];
type Method = 'get' | 'post' | 'patch' | 'put';

interface Route {
  method: Method;
  path: string;
  operationId: string;
  process: MissionProcess;
}

/** Opérations de la mission, lues dans le contrat par leur champ `x-process`. */
function missionRoutes(): Route[] {
  const contract = parse(readFileSync(CONTRACT, 'utf8')) as {
    paths: Record<string, Record<string, { operationId?: string; 'x-process'?: string }>>;
  };
  return Object.entries(contract.paths).flatMap(([path, operations]) =>
    (['get', 'post', 'patch', 'put', 'delete'] as const)
      .filter((method) => operations[method]?.['x-process'] !== undefined)
      // Mission 9b : balayage dédié (`invariants-cloture/isolation-9b.spec.ts`), liste figée.
      .filter((method) => !MISSION_9B_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission 11b : balayage dédié (`backoffice-isolation.spec.ts`), liste figée.
      .filter((method) => !MISSION_11B_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission 14h : balayage dédié (`backoffice-isolation.spec.ts`), liste figée ; chaque
      // opération écartée a son cas d'isolement dans `backoffice-isolation-cases/`.
      .filter((method) => !MISSION_14H_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission 14i : liste figée ; chaque opération écartée a son cas d'isolement dans
      // `backoffice-isolation-cases/` (personnel) ou dans les balayages du terminal (`DEVICE`).
      .filter((method) => !MISSION_14I_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission 14k : liste figée ; preuves dédiées (`backoffice-isolation-cases/`,
      // `platform-admins-14k.spec.ts`).
      .filter(
        (method) => !MISSION_14K_CONTRACT_OPERATIONS.includes(operations[method]!.operationId!),
      )
      // Mission 14m : dix-neuf opérations ajoutées (ADR-332), liste figée ; preuves dédiées
      // (`backoffice-isolation-cases/*-14m`, balayages du terminal, `x-roles`).
      .filter(
        (method) => !MISSION_14M_CONTRACT_OPERATIONS.includes(operations[method]!.operationId!),
      )
      // Mission 14o (ADR-409) : les quatre graphes d'un événement, liste figée ; cas
      // `event-charts.cases.ts`.
      .filter((method) => !MISSION_14O_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission RS : huit opérations du personnel, liste figée ; cas `mission-rs.cases.ts`.
      .filter((method) => !MISSION_RS_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission AL : opérations servies, liste figée ; cas `mission-al.cases.ts`.
      .filter((method) => !MISSION_AL_SERVED_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission RE, WP06 : routes du festivalier, liste figée ; preuve
      // `customer-app/notifications.spec.ts`.
      .filter(
        (method) => !MISSION_RE_CUSTOMER_OPERATIONS.includes(operations[method]!.operationId!),
      )
      // Mission RE, WP07 : liste des corrections, liste figée ; cas `mission-re.cases.ts`.
      .filter((method) => !MISSION_RE_LIST_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission PE (ADR-477) : pertes « Autre », liste figée ; cas `mission-pe.cases.ts` de
      // `backoffice-isolation`.
      .filter((method) => !MISSION_PE_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission MU : virement PSP, liste figée ; cas `mission-mu.cases.ts`.
      .filter((method) => !MISSION_MU_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission K : 23 opérations (profil), liste figée ; preuves dédiées (`profile.cases.ts`).
      .filter((method) => !MISSION_K_OPERATIONS.includes(operations[method]!.operationId!))
      // Mission AU, WP16, ADR-380 : `inviteMerchantAdmin`, `resendMerchantAdminInvitation`,
      // `removeMerchantAdmin`, liste figée ; cas dans
      // `backoffice-isolation-cases/merchant-admins-au.cases.ts` (`backoffice-isolation.spec.ts`).
      .filter(
        (method) =>
          !MISSION_AU_MERCHANT_ADMINS_OPERATIONS.includes(operations[method]!.operationId!),
      )
      // Mission 14f : balayage dédié (`operator-console-isolation.spec.ts`), liste figée ; les cinq
      // opérations du prestataire ne sont pas des opérations de cette mission. Le reste du contrôle
      // est inchangé.
      .filter((method) => !OPERATOR_CONSOLE_OPERATIONS.includes(operations[method]!.operationId!))
      .map((method) => ({
        method: method as Method,
        path,
        operationId: operations[method]!.operationId!,
        process: operations[method]!['x-process'] as MissionProcess,
      })),
  );
}

/**
 * Qui appelle l'opération :
 * - `staff` : personnel de B (jeton d'une personne), back-office ou poste de personnalisation ;
 * - `counter` : guichet (terminal ET personne) — terminal de B et personnel de B, et les
 *   mélanges ;
 * - `device` : terminal de B seul ;
 * - `customer` : festivalier de B (app) ;
 * - `public` : route sans identité, cas particulier traité dans son propre test.
 */
type Who = 'staff' | 'counter' | 'device' | 'customer' | 'public';

interface Case {
  who: Who;
  /** Corps valide (JSON ou texte CSV) : le refus vient de l'isolation, pas de la validation. */
  body?: () => object | string;
  /** Statuts de refus admis (403 et 404 par défaut). */
  refused?: number[];
  /** Vérification propre à l'opération, à la place du contrôle des statuts de refus. */
  check?: (res: request.Response, caller: string) => string | null;
  /** En-têtes propres à l'opération (ex. `X-Authority-Epoch` d'un paiement), ajoutés à ceux de l'appelant. */
  headers?: () => Record<string, string>;
  /** Pourquoi l'opération s'écarte du refus 403/404 attendu. */
  note?: string;
}

jest.setTimeout(600_000);

describe('balayage d’isolation des routes des bracelets (NFR-004, SC-005)', () => {
  const routes = missionRoutes();
  let w: MediaWorld;
  let apps: Record<AnyProcess, INestApplication>;
  const keyProcesses: KeyProcessApp[] = [];
  let hasher: ClaimHasher;

  // Prestataire A : ses objets, cibles du balayage.
  let deviceA: TestDevice;
  let batchA: string;
  let mActive: SeededMedia; // actif, avec son code imprimé associé
  let mFresh: SeededMedia; // personnalisé, jamais activé
  let mPerso: SeededMedia; // personnalisé, sans code imprimé (cible de associateClaimCode)
  let walletActive: string;
  let codeA: string; // code imprimé de mActive
  let codeFree: string; // code du lot A encore libre
  let jobA: string; // travail des clés de A, en échec
  let saleA: string; // vente (PURCHASE) du terminal de A, cible de getPayment
  let tokenA: string; // jeton connu et valide de la demande de A
  let requestA: string; // demande de paiement QR du terminal de A, cible des routes de WP13
  let vendorA: string; // vendeur de A, cible de setVendorPosAccess (mission AL, WP10)
  // Prestataire B : ses personnes, son événement, son terminal, une lecture de son propre
  // bracelet.
  let eventB: string;
  let deviceB: TestDevice;
  let sessionB: string; // session de vendeur ouverte du terminal de B
  let operatorAdminB: TestPerson;
  let organizerAdminB: TestPerson;
  let supervisorB: TestPerson;
  let mediaB: SeededMedia; // bracelet actif de B, lu par son propre terminal
  let tapIdB: number;
  let counter = 0;
  const next = () => (counter += 1);
  let ip = 0;
  const nextIp = () => {
    ip += 1;
    return `198.18.${Math.floor(ip / 250)}.${(ip % 250) + 1}`;
  };
  const INTRUS = 'Intrus du balayage';

  /** Cas par opération : chaque opération du contrat DOIT en avoir un. */
  const cases: Record<string, Case> = {
    // ----- tag-keys -----
    getMediaAuthKey: {
      who: 'device',
      body: () => ({ nfc_uid: mActive.uid, key_index: MEDIA_KEY_INDEX }),
    },
    // ----- public : terminal -----
    createTap: {
      who: 'device',
      body: () => tapBody(mActive, next()),
      note:
        'Le résultat d’une lecture est rendu en 200 (contrat createTap) : pour un bracelet ' +
        'd’un autre prestataire, UNKNOWN, identique à un bracelet inconnu, sans lecture, ' +
        'bracelet ni portefeuille.',
      check: (res, caller) => {
        const expected = {
          tap_id: null,
          result: 'UNKNOWN',
          tap_expires_at: null,
          media: null,
          wallet: null,
        };
        return res.status === 200 && JSON.stringify(res.body) === JSON.stringify(expected)
          ? null
          : `${caller} : ${res.status} ${res.text}`;
      },
    },
    // ----- public : guichet -----
    activateMedia: {
      who: 'counter',
      body: () => ({
        tap: tapBody(mFresh, next()),
        channel: 'DESK',
        occurred_at: new Date().toISOString(),
      }),
    },
    getMedia: { who: 'counter' },
    takeDeposit: { who: 'counter', body: () => ({ tap: tapBody(mActive, next()) }) },
    refundDeposit: { who: 'counter', body: () => ({ tap: tapBody(mActive, next()) }) },
    releaseMedia: { who: 'counter', body: () => ({ tap: tapBody(mActive, next()) }) },
    reassignPoolMedia: {
      who: 'counter',
      body: () => ({ new_token_hash: randomBytes(32).toString('hex') }),
    },
    replaceMedia: {
      who: 'counter',
      body: () => ({ new_media_tap: tapBody(mFresh, next()), reason: INTRUS }),
    },
    confirmMediaClaim: {
      who: 'counter',
      // Lecture valide du terminal de B (sur un bracelet de B) et code imprimé d'un
      // bracelet de A.
      body: () => ({ tap_id: tapIdB, claim_code: codeA, confirmation_code: '123456' }),
      refused: [403, 404, 422],
      note:
        'Terminal et personnel de B légitimes chez eux : le code de A n’existe pas pour eux, ' +
        'refus MEDIA_CLAIM_INVALID (422), le même que pour un code inconnu ' +
        '(contracts/claim-codes.md).',
    },
    // ----- public : app festivalier et consultation anonyme -----
    claimMedia: {
      who: 'customer',
      body: () => ({ claim_code: codeA }),
      refused: [422],
      note:
        'Un code d’un autre prestataire est refusé comme un code inconnu ' +
        '(MEDIA_CLAIM_INVALID, 422) : répondre 404 distinguerait un code existant ailleurs ' +
        '(vérifié dans le test dédié).',
    },
    lookupBalanceByClaimCode: {
      who: 'public',
      note: 'Route publique, sans identité ni prestataire : traitée dans son propre test.',
    },
    // ----- public : paiements (mission 5b, lot WP11) -----
    createPayment: {
      who: 'device',
      // Clé `<serial>:<seq>` du terminal de B (la route la contrôle avant toute écriture).
      headers: () => ({
        'X-Authority-Epoch': '0',
        'Idempotency-Key': `${deviceB.serial}:${String(next()).padStart(4, '0')}`,
      }),
      // Bracelet de A présenté par le terminal de B (affecté à un point de vente de B) : bracelet
      // inconnu de B ; jamais un 2xx, rien n'est écrit.
      body: () => ({
        amount: 1000,
        currency: 'XOF',
        occurred_at: new Date().toISOString(),
        vendor_session_id: sessionB,
        tap: tapBody(mActive, next()),
        lines: [{ product_id: randomUUID(), quantity: 1, unit_price: 1000 }],
      }),
      refused: [404],
      note: 'Terminal de B (point de vente et session de B) présentant un bracelet de A : 404, bracelet inconnu de B.',
    },
    getPayment: {
      who: 'staff',
      note:
        'La vente d’un terminal de A, lue par le personnel de B : 404 neutre. (Cette suite sert ' +
        'l’identité du terminal par les en-têtes de test : le chemin « terminal » de la garde ' +
        'exclusive est prouvé dans payments/get-payment.spec.ts.)',
    },
    // ----- public : demandes de paiement QR (mission 5b, lot WP13) -----
    createPaymentRequest: {
      who: 'device',
      // Clé `<serial>:<seq>` du terminal de B (contrôlée avant toute écriture).
      headers: () => ({
        'Idempotency-Key': `${deviceB.serial}:${String(next()).padStart(4, '0')}`,
      }),
      // Terminal de B (point de vente de B) présentant une session de vendeur qui n'est pas la
      // sienne (celle d'un terminal de A, ou inconnue) : jamais une demande créée.
      body: () => ({ amount: 1000, currency: 'XOF', vendor_session_id: randomUUID() }),
      refused: [409],
      note: 'Session de vendeur d’un autre terminal : 409 VENDOR_SESSION_INVALID, aucune demande écrite.',
    },
    reversePayment: {
      who: 'staff',
      body: () => ({ reason: 'INPUT_ERROR' }),
      note:
        'La vente d’un terminal de A, annulée par le personnel de B (chemin personne) : 403 ou 404 neutre, ' +
        'aucune demande SALE_REVERSAL créée. (Le chemin terminal est prouvé dans reversals/.)',
    },
    getPaymentRequest: {
      who: 'customer',
      // Jeton CONNU et valide de A, présenté depuis B : le refus vient de l'isolation, pas du
      // jeton.
      headers: () => ({ 'X-Payment-Request-Token': tokenA }),
      note:
        'Demande d’un terminal de A, lue par un festivalier de B sans le jeton : 404 neutre. (Cette suite ' +
        'sert l’identité du terminal par les en-têtes de test : le chemin « terminal » de la garde ' +
        'exclusive est prouvé par la matrice des preuves et payment-requests/merchant-qr.spec.ts.)',
    },
    payPaymentRequest: {
      who: 'customer',
      // Jeton CONNU et valide de A, portefeuille de A : la demande de A n'existe pas pour B, comme
      // une demande inconnue.
      body: () => ({ token: tokenA, wallet_id: walletActive }),
      refused: [409],
      note: 'Demande d’un autre prestataire : 409 PAYMENT_REQUEST_NOT_PENDING, le même refus qu’une demande inconnue (FR-020).',
    },
    cancelPaymentRequest: {
      who: 'customer',
      headers: () => ({ 'X-Payment-Request-Token': tokenA }),
      note: 'Demande d’un terminal de A, annulée avec son jeton valide par un festivalier de B : 404 neutre.',
    },
    createCustomerQrToken: {
      who: 'customer',
      body: () => ({ wallet_id: walletActive }),
      note: 'Portefeuille d’un autre prestataire : 404, le même refus qu’un portefeuille inconnu.',
    },
    // ----- public : back-office des clés -----
    listTagKeys: { who: 'staff' },
    requestTagKey: { who: 'staff', body: () => ({ scope: 'SHARED' }) },
    getTagKey: { who: 'staff' },
    requestDekRotation: { who: 'staff', body: () => ({}) },
    requestTagKeyRetirement: { who: 'staff', body: () => ({}) },
    listTagKeyJobs: { who: 'staff' },
    retryTagKeyJob: { who: 'staff', body: () => ({}) },
    listTagKeyCheckRuns: { who: 'staff' },
    // ----- public : lots -----
    listMediaBatches: { who: 'staff' },
    createMediaBatch: {
      who: 'staff',
      body: () => ({
        organizer_id: w.ids.organizerA,
        event_id: w.ids.eventA,
        kind: 'PUBLIC',
        quantity: 10,
        key_index: MEDIA_KEY_INDEX,
        print_order_ref: INTRUS,
      }),
    },
    getMediaBatch: { who: 'staff' },
    updateMediaBatch: { who: 'staff', body: () => ({ print_order_ref: INTRUS }) },
    setMediaBatchStatus: { who: 'staff', body: () => ({ status: 'SUSPENDED', reason: INTRUS }) },
    getMediaBatchInventory: { who: 'staff' },
    issueClaimCodeOrder: { who: 'staff', body: () => ({}) },
    importClaimCodeAssociations: { who: 'staff', body: () => `${codeFree},${mPerso.uid}\n` },
    closeMediaBatch: { who: 'staff', body: () => ({}) },
    catchUpBatchPreload: { who: 'staff', body: () => ({}) },
    // ----- public : bracelets au back-office -----
    listMedia: { who: 'staff' },
    getMediaAdmin: { who: 'staff' },
    blacklistMedia: { who: 'staff', body: () => ({ reason: INTRUS }) },
    requestMediaReinstatement: { who: 'staff', body: () => ({ reason: INTRUS }) },
    reportMediaLost: { who: 'staff', body: () => ({ reason: INTRUS }) },
    recoverMedia: { who: 'staff', body: () => ({}) },
    // ----- public : conversion en UV sur un compte de la plateforme (mission J, WP06/WP07) -----
    getDeskDebt: {
      who: 'staff',
      note: 'Grand livre de A lu par le personnel de B : 403 ou 404 neutre, sans montant de A.',
    },
    getOperatorDeskDebt: {
      who: 'staff',
      note: 'ADR-350 : grand livre de A lu par le personnel de B sur son propre chemin ou celui de A : 404, sans montant.',
    },
    requestDeskDebtWriteoff: {
      who: 'staff',
      body: () => ({ reason: INTRUS }),
      note: 'Réservée à PLATFORM_ADMIN : 403 au personnel de B, aucune demande créée chez A.',
    },
    getOperatorPayoutJustification: {
      who: 'staff',
      note:
        'Justificatif demandé sur le grand livre de A (`payout_id` obligatoire, au contrat) par le ' +
        'personnel de B : 403 ou 404 neutre.',
    },
    // ----- personalization -----
    registerPersonalizedMedia: {
      who: 'staff',
      body: () => personalizationBody(batchA, createChip(), createStation()),
    },
    associateClaimCode: { who: 'staff', body: () => ({ claim_code: codeFree }) },
    // ----- public : vendeurs (mission AL, WP10) -----
    setVendorPosAccess: { who: 'staff', body: () => ({ access: 'ALL' }) },
  };

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      const person = (roles: Parameters<MediaWorld['idp']['createPerson']>[1]['roles']) =>
        w.idp.createPerson(db, { operatorId: w.ops.b, roles });
      operatorAdminB = await person([
        { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b },
      ]);
      organizerAdminB = await person([
        { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB },
      ]);
      supervisorB = await person([
        { role: 'SUPERVISOR', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB },
      ]);

      // Prestataire A : événement en service, terminal avec caisse, lot actif, trois
      // bracelets.
      await goLive(db, w.ops.a, w.ids.eventA, w.operatorAdminA.userId);
      deviceA = await createTestDevice(db, { operatorId: w.ops.a, eventId: w.ids.eventA });
      await openCashDesk(db, {
        operatorId: w.ops.a,
        ledgerId: w.ids.ledgerA,
        organizerId: w.ids.organizerA,
        serial: deviceA.serial,
      });
      batchA = await createBatch(db, {
        operatorId: w.ops.a,
        organizerId: w.ids.organizerA,
        eventId: w.ids.eventA,
        status: 'ACTIVE',
      });
      [mActive, mFresh, mPerso] = (await seedPersonalizedMedia(db, {
        operatorId: w.ops.a,
        batchId: batchA,
        kmsKeyRef: w.keyRef.a,
        count: 3,
      })) as [SeededMedia, SeededMedia, SeededMedia];
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      walletActive = (
        await db.query<{ id: string }>('SELECT open_event_wallet($1) AS id', [w.ids.eventA])
      ).rows[0]!.id;
      await activateMedia(db, {
        operatorId: w.ops.a,
        eventId: w.ids.eventA,
        walletId: walletActive,
        mediaIds: [mActive.id],
      });
      jobA = (
        await db.query<{ id: string }>(
          `INSERT INTO tag_key_job (operator_id, key_index, kind, status, attempts, last_error)
           VALUES ($1, $2, 'ROTATE_DEK', 'FAILED', 1, 'échec de test') RETURNING id`,
          [w.ops.a, MEDIA_KEY_INDEX],
        )
      ).rows[0]!.id;
      await db.query(
        `INSERT INTO tag_key_check_run (operator_id, sampled, mismatches, status)
         VALUES ($1, 5, 0, 'OK')`,
        [w.ops.a],
      );

      // Prestataire B : son événement en service, son terminal avec caisse, un bracelet
      // actif.
      eventB = randomUUID();
      const profile = randomUUID();
      await db.query(
        `INSERT INTO jurisdiction_profile
           (id, country_code, version, valid_from, breakage_destination)
         VALUES ($1, 'SN', (1000000 + floor(random() * 1000000000))::int, '2026-01-01',
                 'ORGANIZER')`,
        [profile],
      );
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
                            jurisdiction_id, funds_holder)
         VALUES ($1, $2, $3, 'Événement B', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
        [eventB, w.ops.b, w.ids.organizerB, profile],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.b]);
      const ledgerB = (
        await db.query<{ ledger: string }>('SELECT open_event_ledger($1) AS ledger', [eventB])
      ).rows[0]!.ledger;
      await goLive(db, w.ops.b, eventB, operatorAdminB.userId);
      // Terminal de B affecté à un point de vente de B : le refus d'un bracelet de A vient de
      // l'isolation.
      const posB = await seedPos(db, {
        operatorId: w.ops.b,
        eventId: eventB,
        name: 'Comptoir de B',
      });
      deviceB = await createTestDevice(db, {
        operatorId: w.ops.b,
        eventId: eventB,
        posId: posB.posId,
      });
      // Vendeur de B et session ouverte sur le terminal de B (amorçage) : la vente n'est pas
      // refusée pour la session.
      const vendorB = await seedVendor(db, {
        operatorId: w.ops.b,
        merchantId: posB.merchantId,
        actorId: operatorAdminB.userId,
        displayName: 'Vendeur de B',
        pinHash: '$argon2id$v=19$m=19456,t=2,p=1$c2VsZWN0$aXNvbGF0aW9uLWJ1dC1ub3QtYS1yZWFsLWhhc2g',
      });
      sessionB = (
        await db.query<{ id: string }>(
          `INSERT INTO vendor_session (operator_id, vendor_id, device_id, opened_at, expires_at)
           SELECT $1, $2, $3, now(), now() + interval '12 hours' RETURNING id`,
          [w.ops.b, vendorB, deviceB.deviceId],
        )
      ).rows[0]!.id;
      await openCashDesk(db, {
        operatorId: w.ops.b,
        ledgerId: ledgerB,
        organizerId: w.ids.organizerB,
        serial: deviceB.serial,
      });
      const batchB = await createBatch(db, {
        operatorId: w.ops.b,
        organizerId: w.ids.organizerB,
        eventId: eventB,
        status: 'ACTIVE',
      });
      [mediaB] = (await seedPersonalizedMedia(db, {
        operatorId: w.ops.b,
        batchId: batchB,
        kmsKeyRef: w.keyRef.b,
        count: 1,
      })) as [SeededMedia];
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.b]);
      const walletB = (
        await db.query<{ id: string }>('SELECT open_event_wallet($1) AS id', [eventB])
      ).rows[0]!.id;
      await activateMedia(db, {
        operatorId: w.ops.b,
        eventId: eventB,
        walletId: walletB,
        mediaIds: [mediaB.id],
      });
    });

    const publicApp = await createTestApp({ identity: w.idp });
    hasher = publicApp.get(ClaimHasher, { strict: false });
    for (const name of ['personalization', 'tag-keys', 'tag-check', 'key-admin'] as const) {
      keyProcesses.push(
        await createKeyProcess(name, name === 'personalization' ? { identity: w.idp } : {}),
      );
    }
    apps = {
      public: publicApp,
      personalization: keyProcesses[0]!.app,
      'tag-keys': keyProcesses[1]!.app,
      'tag-check': keyProcesses[2]!.app,
      'key-admin': keyProcesses[3]!.app,
    };

    // Vente de A (ligne d'écriture seule, sans lignes comptables : cible de getPayment).
    saleA = randomUUID();
    await withOwner((db) =>
      db.query(
        `INSERT INTO journal_transaction (id, operator_id, ledger_id, type, idempotency_key,
                                          request_hash, occurred_at, source, device_id)
         VALUES ($1, $2, $3, 'PURCHASE', $4, 'empreinte de test', now(), 'ONLINE', $5)`,
        [saleA, w.ops.a, w.ids.ledgerA, `isolation:${saleA}`, deviceA.deviceId],
      ),
    );

    // Vendeur de A (mission AL, WP10).
    vendorA = await withOwner(async (db) => {
      const posA = await seedPos(db, { operatorId: w.ops.a, eventId: w.ids.eventA });
      return seedVendor(db, {
        operatorId: w.ops.a,
        merchantId: posA.merchantId,
        actorId: w.operatorAdminA.userId,
        displayName: 'Vendeur de A',
        pinHash: '$argon2id$v=19$m=19456,t=2,p=1$c2VsZWN0$aXNvbGF0aW9uLWJ1dC1ub3QtYS1yZWFsLWhhc2g',
      });
    });

    // Demande de paiement QR de A (ligne seule, jeton inconnu de tous : cible de getPaymentRequest,
    // payPaymentRequest et cancelPaymentRequest).
    requestA = randomUUID();
    tokenA = newMerchantToken();
    await withOwner((db) =>
      db.query(
        `INSERT INTO payment_request (id, operator_id, event_id, direction, device_id, amount, currency,
                                      nonce_hash, expires_at, status)
         VALUES ($1, $2, $3, 'MERCHANT_QR', $4, 1000, 'XOF', $5, now() + interval '1 hour', 'PENDING')`,
        [requestA, w.ops.a, w.ids.eventA, deviceA.deviceId, nonceHash(tokenA)],
      ),
    );

    // Codes imprimés du lot A : celui de mActive (associé), et un code encore libre.
    codeA = generateClaimCode(randomBytes);
    codeFree = generateClaimCode(randomBytes);
    await withOwner(async (db) => {
      const hash = hasher.claimCodeHash(codeA);
      await db.query(
        `INSERT INTO claim_code (operator_id, batch_id, code_hash, media_id, associated_at)
         VALUES ($1, $2, $3, $4, now())`,
        [w.ops.a, batchA, hash, mActive.id],
      );
      await db.query('UPDATE media SET claim_code_hash = $2 WHERE id = $1', [mActive.id, hash]);
      await db.query(
        'INSERT INTO claim_code (operator_id, batch_id, code_hash) VALUES ($1, $2, $3)',
        [w.ops.a, batchA, hasher.claimCodeHash(codeFree)],
      );
    });

    // Lecture légitime du terminal de B sur son propre bracelet (citée par
    // confirmMediaClaim).
    const tap = await request(publicApp.getHttpServer())
      .post('/v1/taps')
      .set(deviceB.headers)
      .send(tapBody(mediaB, next()));
    expect(tap.body.result).toBe('OK');
    tapIdB = tap.body.tap_id as number;
  });

  afterAll(async () => {
    await apps?.public.close();
    for (const process of keyProcesses) await process.app.close();
  });

  /** Chemin d'une opération sur les objets de A, depuis le prestataire `root` du chemin. */
  const url = (route: Route, root: string): string =>
    `/v1${route.path
      .replace('{operator_id}', root)
      .replace('{media_id}', route.operationId === 'associateClaimCode' ? mPerso.id : mActive.id)
      .replace('{batch_id}', batchA)
      .replace('{key_index}', String(MEDIA_KEY_INDEX))
      .replace('{job_id}', jobA)
      .replace('{transaction_id}', saleA)
      .replace('{ledger_id}', w.ids.ledgerA)
      .replace('{payment_request_id}', requestA)
      .replace('{vendor_id}', vendorA)}${
      route.operationId === 'getOperatorPayoutJustification' ? `?payout_id=${randomUUID()}` : ''
    }`;

  const send = (
    app: INestApplication,
    route: Route,
    path: string,
    headers: Record<string, string>,
  ) => {
    const req = request(app.getHttpServer())[route.method](path).set(headers);
    if (route.method === 'get') return req.set(cases[route.operationId]?.headers?.() ?? {});
    const body = cases[route.operationId]?.body?.() ?? {};
    req.set('Idempotency-Key', randomUUID());
    req.set(cases[route.operationId]?.headers?.() ?? {});
    return typeof body === 'string'
      ? req.set('Content-Type', 'text/csv').send(body)
      : req.send(body);
  };

  const bearer = (person: TestPerson) => ({ Authorization: `Bearer ${person.token}` });

  /** Appelants de B (et mélanges de guichet) pour une opération. */
  const callers = (
    route: Route,
  ): Array<{ label: string; headers: () => Promise<Record<string, string>> }> => {
    const c = cases[route.operationId]!;
    const staff = (label: string, person: TestPerson) => ({
      label,
      headers: async () => bearer(person),
    });
    const desk = (label: string, device: TestDevice, person: TestPerson) => ({
      label,
      headers: async () => ({
        ...device.headers,
        'X-Staff-Authorization': `Bearer ${await w.idp.staffToken(person, device.deviceId)}`,
      }),
    });
    switch (c.who) {
      case 'staff':
        return route.process === 'personalization'
          ? [
              staff('PERSONALIZER de B', w.personalizerB),
              staff('OPERATOR_ADMIN de B', operatorAdminB),
            ]
          : [
              staff('OPERATOR_ADMIN de B', operatorAdminB),
              staff('ORGANIZER_ADMIN de B', organizerAdminB),
              staff('SUPERVISOR de B', supervisorB),
              staff('CASHIER de B', w.cashierB),
            ];
      case 'counter':
        return [
          desk('terminal de B + CASHIER de B', deviceB, w.cashierB),
          desk('terminal de B + SUPERVISOR de B', deviceB, supervisorB),
          desk('terminal de B + CASHIER de A', deviceB, w.cashierA),
          desk('terminal de A + CASHIER de B', deviceA, w.cashierB),
        ];
      case 'device':
        return [{ label: 'terminal de B', headers: async () => deviceB.headers }];
      case 'customer':
        return [
          {
            label: 'festivalier de B',
            // Un festivalier neuf par appel : la limite d'essais par compte ne joue
            // pas.
            headers: async () => (await withOwner((db) => createTestCustomer(db, w.ops.b))).headers,
          },
        ];
      case 'public':
        return [];
    }
  };

  /** Identifiants et valeurs de A qui ne doivent apparaître dans aucune réponse faite à B. */
  const secrets = () => [
    mActive.id,
    mFresh.id,
    mPerso.id,
    mActive.uid,
    mActive.uid.toUpperCase(),
    mPerso.uid,
    mPerso.uid.toUpperCase(),
    batchA,
    walletActive,
    jobA,
    codeA,
    codeFree,
    w.ids.organizerA,
    w.ids.eventA,
    w.ids.ledgerA,
    saleA,
    requestA,
    tokenA,
  ];
  const leaks = (text: string) => secrets().filter((secret) => text.includes(secret));

  /** État des données de A touchées par les opérations de la mission. */
  const snapshot = () =>
    withOwner(async (db) => {
      const { rows } = await db.query(
        `SELECT
           (SELECT string_agg(id || ':' || status || ':' || coalesce(wallet_id::text, '-')
                              || ':' || deposit_status || ':' || deposit_held
                              || ':' || coalesce(encode(claim_code_hash, 'hex'), '-'),
                              '|' ORDER BY id)
              FROM media WHERE operator_id = $1) AS media,
           (SELECT string_agg(id || ':' || status || ':' || quantity
                              || ':' || coalesce(print_order_ref, '-') || ':' || deposit_amount,
                              '|' ORDER BY id)
              FROM media_batch WHERE operator_id = $1) AS batches,
           (SELECT string_agg(id || ':' || coalesce(media_id::text, '-')
                              || ':' || coalesce(invalidated_at::text, '-'), '|' ORDER BY id)
              FROM claim_code WHERE operator_id = $1) AS claim_codes,
           (SELECT count(*)::int FROM media_claim WHERE operator_id = $1) AS media_claims,
           (SELECT count(*)::int FROM claim_attempt WHERE operator_id = $1) AS claim_attempts,
           (SELECT count(*)::int FROM media_tap WHERE operator_id = $1) AS taps,
           (SELECT string_agg(id || ':' || status, '|' ORDER BY id)
              FROM payment_request WHERE operator_id = $1) AS payment_requests,
           (SELECT string_agg(id || ':' || status || ':' || attempts, '|' ORDER BY id)
              FROM tag_key_job WHERE operator_id = $1) AS jobs,
           (SELECT string_agg(key_index || ':' || status, '|' ORDER BY key_index)
              FROM tag_key WHERE operator_id = $1) AS tag_keys,
           (SELECT count(*)::int FROM tag_data_key WHERE operator_id = $1) AS data_keys,
           (SELECT count(*)::int FROM approval_request WHERE operator_id = $1) AS approval_requests,
           (SELECT count(*)::int FROM journal_transaction WHERE ledger_id = $2) AS transactions,
           (SELECT coalesce(customer_id::text, '-') FROM wallet WHERE id = $3) AS wallet_owner,
           (SELECT count(*)::int FROM media_batch WHERE print_order_ref = $4) AS intruder_batches`,
        [w.ops.a, w.ids.ledgerA, walletActive, INTRUS],
      );
      return rows[0] as Record<string, unknown>;
    });

  it('le contrat déclare les 51 opérations (46, plus les trois routes de la mission J, getOperatorDeskDebt, ADR-350, et setVendorPosAccess, mission AL), chacune a un cas, aucun cas n’est orphelin', () => {
    expect(routes).toHaveLength(51);
    expect(new Set(routes.map((route) => route.operationId)).size).toBe(51);
    for (const route of routes) expect(PROCESSES).toContain(route.process);
    expect(
      routes.filter((route) => !(route.operationId in cases)).map((route) => route.operationId),
    ).toEqual([]);
    expect(
      Object.keys(cases).filter((id) => !routes.some((route) => route.operationId === id)),
    ).toEqual([]);
    // Chaque paramètre de chemin a une valeur dans `url` : aucun `{…}` ne reste dans un
    // appel.
    const known =
      /\{(operator_id|media_id|batch_id|key_index|job_id|transaction_id|ledger_id|payment_request_id|vendor_id)\}/g;
    expect(
      routes.filter((route) => route.path.replace(known, '').includes('{')).map((r) => r.path),
    ).toEqual([]);
  });

  it('chaque opération est servie par son processus, et absente (404) des autres', async () => {
    const problems: string[] = [];
    for (const route of routes) {
      for (const process of ALL_PROCESSES) {
        // Appel sans identité : le processus qui sert la route la refuse (401, ou 400
        // pour la consultation publique avec un code mal formé) ; les autres ne la
        // connaissent pas.
        const res = await (route.operationId === 'lookupBalanceByClaimCode'
          ? request(apps[process].getHttpServer())
              .post(url(route, w.ops.a))
              .set('X-Forwarded-For', nextIp())
              .send({ claim_code: 'pas-un-code' })
          : send(apps[process], route, url(route, w.ops.a), { 'X-Forwarded-For': nextIp() }));
        const label = `${route.operationId} sur ${process}`;
        if (process === route.process) {
          const served = route.operationId === 'lookupBalanceByClaimCode' ? 400 : 401;
          if (res.status !== served)
            problems.push(`${label} : ${res.status} (attendu ${served}) ${res.text}`);
        } else if (res.status !== 404 || res.body?.code !== 'NOT_FOUND') {
          problems.push(`${label} : ${res.status} (attendu 404, route absente) ${res.text}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('B (personnel, terminal, festivalier) sur A : refus, sans fuite ni changement', async () => {
    const before = await snapshot();
    const problems: string[] = [];
    let calls = 0;
    for (const route of routes) {
      const c = cases[route.operationId]!;
      const refused = c.refused ?? [403, 404];
      for (const caller of callers(route)) {
        calls += 1;
        const res = await send(
          apps[route.process],
          route,
          url(route, w.ops.a),
          await caller.headers(),
        );
        const label = `${route.operationId} par ${caller.label}`;
        if (c.check) {
          const problem = c.check(res, label);
          if (problem) problems.push(problem);
        } else if (
          // E10 (WP08) : un terminal d'un prestataire avec la personne de l'autre : sa session
          // n'est jamais liée à ce terminal en base, 401 (plus fort que 403 ou 404).
          !(
            caller.label.includes('terminal de') && /CASHIER de [AB]$/.test(caller.label)
              ? [...refused, 401]
              : refused
          ).includes(res.status)
        ) {
          problems.push(`${label} : ${res.status} (attendu ${refused.join(' ou ')}) ${res.text}`);
        }
        if (res.status === 422 && res.body?.code !== 'MEDIA_CLAIM_INVALID') {
          problems.push(`${label} : 422 inattendu ${res.text}`);
        }
        const leaked = leaks(res.text);
        if (leaked.length > 0)
          problems.push(`${label} : donnée de A dans la réponse (${leaked.join(', ')})`);
      }
    }
    expect(problems).toEqual([]);
    expect(calls).toBeGreaterThan(routes.length);
    expect(await snapshot()).toEqual(before);
  });

  it('festivalier de B : le code de A est refusé exactement comme un code inconnu', async () => {
    const route = routes.find((r) => r.operationId === 'claimMedia')!;
    const foreign = await withOwner((db) => createTestCustomer(db, w.ops.b));
    const claim = (code: string) =>
      request(apps[route.process].getHttpServer())
        .post('/v1/me/media')
        .set(foreign.headers)
        .set('Idempotency-Key', randomUUID())
        .send({ claim_code: code });
    const strip = (res: request.Response) => {
      const { instance: _instance, ...body } = res.body as Record<string, unknown>;
      return { status: res.status, body };
    };
    const known = await claim(codeA);
    expect(known.status).toBe(422);
    expect(strip(known)).toEqual(strip(await claim(generateClaimCode(randomBytes))));
  });

  it('consultation publique par code (cas particulier) : rien de plus que pour tous', async () => {
    const route = routes.find((r) => r.operationId === 'lookupBalanceByClaimCode')!;
    const lookup = (headers: Record<string, string>) =>
      request(apps[route.process].getHttpServer())
        .post('/v1/public/balance-lookups')
        .set({ 'X-Forwarded-For': nextIp(), ...headers })
        .send({ claim_code: codeA });
    const before = await snapshot();
    // Sans identité : solde et derniers mouvements, aucune donnée d'identification.
    const anonymous = await lookup({});
    expect(anonymous.status).toBe(200);
    expect(Object.keys(anonymous.body).sort()).toEqual([
      'currency',
      'media_status',
      'recent',
      'spendable',
    ]);
    expect(leaks(anonymous.text)).toEqual([]);
    expect(anonymous.text).not.toMatch(
      /customer|wallet_id|media_id|uid|token|operator|organizer|event/i,
    );
    // Une identité de B (personnel, terminal, festivalier) n'obtient rien de plus : ignorée.
    const customerB = await withOwner((db) => createTestCustomer(db, w.ops.b));
    for (const headers of [bearer(operatorAdminB), deviceB.headers, customerB.headers]) {
      const res = await lookup(headers);
      expect(res.status).toBe(200);
      expect(res.body).toEqual(anonymous.body);
    }
    // Le code n'est pas consommé, rien ne change chez A, sauf la trace des essais en ajout
    // seul : public_balance_lookup inscrit chaque consultation (limites par code et par
    // adresse).
    const after = await snapshot();
    expect({ ...after, claim_attempts: 0 }).toEqual({ ...before, claim_attempts: 0 });
    expect(Number(after.claim_attempts) - Number(before.claim_attempts)).toBe(4);
    expect(
      await rows<{ outcome: string; customer_id: string | null }>(
        `SELECT DISTINCT outcome, customer_id FROM claim_attempt
          WHERE operator_id = $1 AND customer_id IS NULL ORDER BY outcome`,
        [w.ops.a],
      ),
    ).toEqual([{ outcome: 'LOOKUP', customer_id: null }]);
  });

  it('chez lui, B ne vise aucun objet de A ; ses listes n’en montrent aucun', async () => {
    const before = await snapshot();
    const problems: string[] = [];
    const objectParam = /\{(media_id|batch_id|job_id|transaction_id|ledger_id)\}/;
    const staffRoutes = routes.filter((route) => cases[route.operationId]!.who === 'staff');
    const targeted = staffRoutes.filter((route) => objectParam.test(route.path));
    expect(targeted.length).toBeGreaterThanOrEqual(15);
    // Écritures de collection dont le corps désigne un objet de A (organisateur, lot).
    const bodyTargeted = staffRoutes.filter((route) =>
      ['createMediaBatch', 'registerPersonalizedMedia'].includes(route.operationId),
    );
    expect(bodyTargeted).toHaveLength(2);
    for (const route of [...targeted, ...bodyTargeted]) {
      const people =
        route.process === 'personalization'
          ? [w.personalizerB]
          : [operatorAdminB, organizerAdminB, supervisorB];
      for (const person of people) {
        const res = await send(apps[route.process], route, url(route, w.ops.b), bearer(person));
        const label = `${route.operationId} (chemin de B)`;
        if (![403, 404, 409, 422].includes(res.status))
          problems.push(`${label} : ${res.status} ${res.text}`);
        const leaked = leaks(res.text);
        if (leaked.length > 0) problems.push(`${label} : donnée de A (${leaked.join(', ')})`);
      }
    }
    // Listes de B : aucun objet de A.
    const lists = staffRoutes.filter(
      (route) =>
        route.method === 'get' &&
        !/\{(media_id|batch_id|job_id|key_index|transaction_id|ledger_id)\}/.test(route.path),
    );
    expect(lists.length).toBeGreaterThanOrEqual(5);
    for (const route of lists) {
      const res = await send(
        apps[route.process],
        route,
        url(route, w.ops.b),
        bearer(operatorAdminB),
      );
      if (res.status !== 200)
        problems.push(`${route.operationId} (liste de B) : ${res.status} ${res.text}`);
      const leaked = leaks(res.text);
      if (leaked.length > 0)
        problems.push(`${route.operationId} (liste de B) : donnée de A (${leaked.join(', ')})`);
    }
    expect(problems).toEqual([]);
    expect(await snapshot()).toEqual(before);
  });
});
