// Aides locales des suites du téléphone vérifié (WP07) : aucune dépendance aux fixtures des autres
// lots du profil.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { OTP_SENDER } from '../../../../src/customer-auth/otp-sender';
import { createTestApp } from '../../../support/app';
import { withOwner } from '../../../support/db';
import { createTestCustomer, type TestCustomer } from '../../../support/fake-customer';
import type { MediaWorld } from '../../../support/media-fixtures';
import { RecordingSender } from '../../../support/otp-fixtures';

export const phoneApp = async (w: MediaWorld) => {
  const sender = new RecordingSender();
  const app = await createTestApp({
    identity: w.idp,
    trustProxyHops: 1,
    overrides: [{ provide: OTP_SENDER, useValue: sender }],
  });
  return { app, sender };
};

/** Festivalier du prestataire avec un numéro vérifié (`customer_identity`). */
export async function customerWithPhone(operatorId: string, phone: string): Promise<TestCustomer> {
  return withOwner(async (db) => {
    const customer = await createTestCustomer(db, operatorId);
    await db.query(
      'INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)',
      [customer.customerId, operatorId, phone],
    );
    return customer;
  });
}

/** POST avec une clé d'idempotence neuve (ou celle donnée). */
export const post = (
  app: INestApplication,
  path: string,
  headers: Record<string, string>,
  body: unknown,
  key: string = randomUUID(),
) =>
  request(app.getHttpServer())
    .post(`/v1${path}`)
    .set(headers)
    .set('Idempotency-Key', key)
    .send(body as object);

export const wrong = (code: string): string => (code === '000000' ? '000001' : '000000');
