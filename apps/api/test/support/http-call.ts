// Appel HTTP en POST avec clé d'idempotence et jeton de personne. Déplacé depuis
// `integration/refunds/refund-flow-fixtures.ts` (mission B, WP04).
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { TestPerson } from './fake-idp';

export const call = (
  app: INestApplication,
  who: TestPerson | null,
  path: string,
  body: unknown = {},
  key: string = randomUUID(),
) => {
  const req = request(app.getHttpServer()).post(`/v1${path}`).set('Idempotency-Key', key);
  return (who ? req.set('Authorization', `Bearer ${who.token}`) : req).send(body as object);
};
