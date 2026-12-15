// Amorçage des suites des vendeurs (mission 5b, lot WP09) : commerçant, participation et point de
// vente posés directement par le propriétaire ; vendeurs créés par la fonction de la base
// (`create_vendor`, auteur MERCHANT_ADMIN du commerçant, voir `seedVendor`) avec une empreinte calculée par le
// hacheur de l'application sous test (même secret). Écritures directes : amorçage seulement.
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import type { INestApplication } from '@nestjs/common';
import { FakeDeviceCa } from '../../../src/device-ca/fake-device-ca';
import { DeviceTokenService } from '../../../src/device-tokens/device-token.service';
import {
  createTestApp,
  startHttpsApp,
  startVendorPinServer,
  testPinDigester,
  type HttpsTestApp,
} from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import { TestTerminal, type TerminalMode } from '../../support/test-terminal';

export interface SeededPos {
  merchantId: string;
  participationId: string;
  posId: string;
}

/** Transaction du propriétaire sous le prestataire `operatorId` (fonctions SECURITY DEFINER). */
export async function asOperator<T>(
  db: Client,
  operatorId: string,
  fn: () => Promise<T>,
): Promise<T> {
  await db.query('BEGIN');
  try {
    await db.query("SELECT set_config('app.operator_id', $1, true)", [operatorId]);
    const result = await fn();
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}

/** Commerçant (nouveau, ou `merchantId` existant), participation à l'événement, point de vente. */
export async function seedPos(
  db: Client,
  input: { operatorId: string; eventId: string; merchantId?: string; name?: string },
): Promise<SeededPos> {
  const merchantId = input.merchantId ?? randomUUID();
  const participationId = randomUUID();
  const posId = randomUUID();
  if (!input.merchantId)
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id)
       VALUES ($1, 'MERCHANT', $2, $3, 'SN', (SELECT organizer_id FROM event WHERE id = $4))`,
      [merchantId, input.operatorId, input.name ?? 'Commerçant de test', input.eventId],
    );
  await db.query(
    `INSERT INTO merchant_participation
       (id, operator_id, event_id, merchant_id, link_type, payout_to)
     VALUES ($1, $2, $3, $4, 'EXTERNAL', $4)`,
    [participationId, input.operatorId, input.eventId, merchantId],
  );
  await db.query(
    `INSERT INTO point_of_sale (id, operator_id, participation_id, name)
     VALUES ($1, $2, $3, $4)`,
    [posId, input.operatorId, participationId, `Comptoir ${posId.slice(0, 8)}`],
  );
  return { merchantId, participationId, posId };
}

/**
 * Vendeur créé par `create_vendor`; rend son identifiant. Depuis la mission E (migration 0128),
 * l'OPERATOR_ADMIN ne crée plus de vendeur : l'auteur `actorId` reçoit, le temps de l'appel,
 * l'attribution MERCHANT_ADMIN du commerçant (retirée aussitôt, rien ne reste actif).
 */
export function seedVendor(
  db: Client,
  input: {
    operatorId: string;
    merchantId: string;
    actorId: string;
    displayName: string;
    pinHash: string;
  },
): Promise<string> {
  return asOperator(db, input.operatorId, async () => {
    const held = await db.query(
      `SELECT 1 FROM role_assignment WHERE user_id = $1 AND role = 'MERCHANT_ADMIN'
          AND scope_type = 'MERCHANT' AND scope_id = $2 AND revoked_at IS NULL`,
      [input.actorId, input.merchantId],
    );
    if (held.rowCount === 0)
      await db.query(
        `INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
         VALUES ($1, 'MERCHANT_ADMIN', 'MERCHANT', $2, NULL)`,
        [input.actorId, input.merchantId],
      );
    const { rows } = await db.query<{ id: string }>('SELECT create_vendor($1, $2, $3, $4) AS id', [
      input.merchantId,
      input.displayName,
      input.pinHash,
      input.actorId,
    ]);
    if (held.rowCount === 0)
      await db.query(
        `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = $1
          WHERE user_id = $1 AND role = 'MERCHANT_ADMIN' AND scope_type = 'MERCHANT'
            AND scope_id = $2 AND revoked_at IS NULL`,
        [input.actorId, input.merchantId],
      );
    return rows[0]!.id;
  });
}

/** Affecte un terminal déjà enrôlé à un point de vente (amorçage du propriétaire). */
export async function assignPos(db: Client, deviceId: string, posId: string): Promise<void> {
  await db.query('UPDATE device SET pos_id = $2 WHERE id = $1', [deviceId, posId]);
}

// ------------------------------------------------------------------------------------------------
// Mission E, WP09 : monde commun des suites d'activation, de changement de PIN et de déblocage.
// ------------------------------------------------------------------------------------------------
/** Réglage `vendor_pin_mode` de la participation (niveau PARTICIPATION), posé par le propriétaire (amorçage). */
export async function setPinMode(
  db: Client,
  operatorId: string,
  participationId: string,
  mode: 'GENERATED' | 'SELF_CHOSEN',
): Promise<void> {
  await db.query(
    `INSERT INTO config_version (operator_id, scope_type, scope_id, version, valid_from, settings)
     VALUES ($1, 'PARTICIPATION', $2, 1 + (SELECT count(*) FROM config_version WHERE scope_id = $2),
             clock_timestamp(), $3::jsonb)`,
    [operatorId, participationId, JSON.stringify({ vendor_pin_mode: mode })],
  );
}

export interface VendorWorld {
  w: MediaWorld;
  api: HttpsTestApp;
  app: INestApplication;
  posA: SeededPos;
  posB: SeededPos;
  merchantAdminA: TestPerson;
  /** Empreinte du processus (même secret que le serveur de test). */
  hashPin: (pin: string) => Promise<string>;
  enrolled(options?: { posId?: string | null; mode?: TerminalMode }): Promise<TestTerminal>;
  /** Vendeur créé par la base (amorçage) avec PIN (`pin` fourni) ou sans PIN (`null` : à activer). */
  vendor(opts?: { merchantId?: string; pin?: string | null; name?: string }): Promise<string>;
  /** Code d'activation émis par la base (`vendor_code_issue`) pour un vendeur sans PIN ; rend le code. */
  issueCode(vendorId: string, code?: string): Promise<string>;
  post(
    t: TestTerminal,
    path: string,
    body?: unknown,
    options?: { key?: string; headers?: Record<string, string> },
  ): ReturnType<TestTerminal['request']>;
  close(): Promise<void>;
}

export async function createVendorWorld(
  makeOverrides: (w: MediaWorld) => Array<{ provide: unknown; useValue: unknown }> = () => [],
): Promise<VendorWorld> {
  const w = await createMediaWorld();
  const overrides = makeOverrides(w);
  let posA!: SeededPos;
  let posB!: SeededPos;
  let merchantAdminA!: TestPerson;
  await withOwner(async (db) => {
    posA = await seedPos(db, {
      operatorId: w.ops.a,
      eventId: w.ids.eventA,
      name: 'Commerçant WP09',
    });
    posB = await seedPos(db, {
      operatorId: w.ops.a,
      eventId: w.ids.eventA,
      name: 'Commerçant WP09 B',
    });
    merchantAdminA = await w.idp.createPerson(db, {
      operatorId: w.ops.a,
      roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: posA.merchantId }],
    });
  });
  const pin = await startVendorPinServer();
  const opts = { identity: w.idp, vendorPinUrl: pin.url, overrides: overrides as never };
  const api = await startHttpsApp(undefined, opts);
  const app = await createTestApp({
    identity: w.idp,
    vendorPin: true,
    overrides: overrides as never,
  });
  const ca = await FakeDeviceCa.fromFiles({
    certFile: api.tls.deviceCaCertFile,
    keyFile: api.tls.deviceCaFakeKeyFile,
  });
  const tokens = api.app.get(DeviceTokenService, { strict: false });
  const digester = testPinDigester();
  const hashPin = (p: string) => digester.hash(p);
  const world: VendorWorld = {
    w,
    api,
    app,
    posA,
    posB,
    merchantAdminA,
    hashPin,
    async enrolled(options = {}) {
      const t = await withOwner((db) =>
        new TestTerminal().enroll(db, {
          operatorId: w.ops.a,
          eventId: w.ids.eventA,
          posId: options.posId === undefined ? posA.posId : options.posId,
          mode: options.mode ?? 'CATALOG_POS',
          ca,
        }),
      );
      await t.issueToken(tokens);
      return t;
    },
    async vendor(o = {}) {
      const pinHash = o.pin === null ? null : await hashPin(o.pin ?? '314159');
      return withOwner((db) =>
        seedVendor(db, {
          operatorId: w.ops.a,
          merchantId: o.merchantId ?? posA.merchantId,
          actorId: w.operatorAdminA.userId,
          displayName: o.name ?? `Vendeur ${randomUUID().slice(0, 8)}`,
          pinHash: pinHash as string,
        }),
      );
    },
    async issueCode(vendorId, code = '40302010') {
      const { vendorCodeHash, vendorCodeKey } = await import('../../../src/vendors/vendor-codes');
      const hmac = vendorCodeHash(vendorId, code, vendorCodeKey(process.env, false));
      const [merchant] = await ownerRows<{ merchant_id: string }>(
        'SELECT merchant_id FROM vendor WHERE id = $1',
        [vendorId],
      );
      await withOwner((db) =>
        asOperator(db, w.ops.a, async () => {
          await db.query(
            `INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
             VALUES ($1, 'MERCHANT_ADMIN', 'MERCHANT', $2, NULL)`,
            [w.operatorAdminA.userId, merchant!.merchant_id],
          );
          await db.query('SELECT vendor_code_issue($1, $2, $3)', [
            vendorId,
            hmac,
            w.operatorAdminA.userId,
          ]);
          await db.query(
            `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = $1
              WHERE user_id = $1 AND role = 'MERCHANT_ADMIN' AND scope_type = 'MERCHANT'
                AND scope_id = $2 AND revoked_at IS NULL`,
            [w.operatorAdminA.userId, merchant!.merchant_id],
          );
        }),
      );
      return code;
    },
    post: (t, path, body, options = {}) =>
      t.request(api.baseUrl, api.tls.serverCaPem, {
        method: 'POST',
        path,
        ...(body === undefined ? {} : { body }),
        idempotencyKey: options.key ?? randomUUID(),
      }),
    async close() {
      await app.close();
      await api.close();
      await pin.close();
    },
  };
  return world;
}
