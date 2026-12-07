// Intégration : `customer_app_mode` (mission 14f WP02, OP-B3) — écriture par le prestataire via
// `createOperatorConfigVersion`, refus de toute valeur autre que `NONE` en production, défaut résolu `NONE`.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CascadeService } from '../../../src/configuration/cascade.service';
import { APP_CONFIG, type AppConfig } from '../../../src/config/config';
import { TenantTx } from '../../../src/db/tenant-tx';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { createOperators, type Operators } from '../transverse/fixtures';

describe('customer_app_mode', () => {
  let idp: FakeIdp;
  let app: INestApplication;
  let config: AppConfig;
  let ops: Operators;
  let admin: TestPerson;

  beforeAll(async () => {
    idp = await FakeIdp.create();
    ops = await createOperators();
    await withOwner(async (db) => {
      admin = await idp.createPerson(db, {
        operatorId: ops.a,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.a }],
      });
    });
    app = await createTestApp({ identity: idp });
    config = app.get<AppConfig>(APP_CONFIG, { strict: false });
  });

  afterEach(() => {
    config.production = false;
  });

  afterAll(async () => {
    await app.close();
  });

  const write = (settings: Record<string, unknown>) =>
    request(app.getHttpServer())
      .post(`/v1/operators/${ops.a}/config-versions`)
      .set('Authorization', `Bearer ${admin.token}`)
      .set('Idempotency-Key', randomUUID())
      .send({ settings });
  const violations = (res: request.Response) =>
    JSON.parse(res.text).violations as Array<{ field: string; rule: string }>;

  it('hors production : MEDIA_TOPUP accepté (201) et relu dans la version', async () => {
    const res = await write({ customer_app_mode: 'MEDIA_TOPUP' });
    expect(res.status).toBe(201);
    expect(res.body.settings.customer_app_mode).toBe('MEDIA_TOPUP');
  });

  it('en production : NONE accepté', async () => {
    config.production = true;
    expect((await write({ customer_app_mode: 'NONE' })).status).toBe(201);
  });

  it.each(['MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET'])(
    'en production : %s refusé (422, APP_MODE_NOT_ALLOWED_IN_PRODUCTION)',
    async (mode) => {
      config.production = true;
      const res = await write({ customer_app_mode: mode });
      expect(res.status).toBe(422);
      expect(JSON.parse(res.text).code).toBe('VALIDATION_FAILED');
      expect(violations(res)[0]).toMatchObject({
        field: 'settings.customer_app_mode',
        rule: 'APP_MODE_NOT_ALLOWED_IN_PRODUCTION',
      });
    },
  );

  it('valeur inconnue : 422 par l’enum du catalogue (hors production)', async () => {
    const res = await write({ customer_app_mode: 'TOUT' });
    expect(res.status).toBe(422);
    expect(violations(res)[0]).toMatchObject({ field: 'customer_app_mode', rule: 'catalog.enum' });
  });

  it('défaut résolu au niveau du prestataire : NONE, puis la valeur écrite', async () => {
    const fresh = (await createOperators()).a;
    const cascade = app.get(CascadeService);
    const tx = app.get(TenantTx);
    const before = await tx.run(fresh, (client) => cascade.resolve(client, { operatorId: fresh }));
    expect(before.customer_app_mode).toMatchObject({ value: 'NONE', level: null });
    expect((await write({ customer_app_mode: 'MEDIA_TOPUP_QR' })).status).toBe(201);
    const after = await tx.run(ops.a, (client) => cascade.resolve(client, { operatorId: ops.a }));
    expect(after.customer_app_mode).toMatchObject({ value: 'MEDIA_TOPUP_QR', level: 'OPERATOR' });
  });
});
