// Opérations à deux personnes dans les essais (ADR-358) : si la route répond 202, la seconde personne approuve et
// l'appelant reçoit le résultat exécuté (200), ou 409 avec le code d'échec. Toute autre réponse est rendue telle quelle.
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { withOwner } from './db';
import type { FakeIdp, TestPerson } from './fake-idp';

export interface Outcome {
  status: number;
  body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  headers: Record<string, string>;
  text: string;
}

export async function settled(
  res: { status: number; body?: unknown; headers?: unknown; text?: string },
  approve: (approvalRequestId: string) => PromiseLike<{ status: number; body?: unknown }>,
): Promise<Outcome> {
  if (res.status !== 202) return res as Outcome;
  const demand = res.body as { approval_request_id: string };
  const decision = await approve(demand.approval_request_id);
  const body = decision.body as { status?: string; result?: unknown; failure_code?: string };
  const headers = (res.headers ?? {}) as Record<string, string>;
  if (decision.status !== 200)
    return { status: decision.status, body, headers, text: JSON.stringify(body) };
  if (body.status === 'EXECUTED')
    return { status: 200, body: body.result, headers, text: JSON.stringify(body.result) };
  const failed = { code: body.failure_code, detail: body.failure_code };
  return { status: 409, body: failed, headers, text: JSON.stringify(failed) };
}

/** Approbation par la route, pour une application Nest de test. */
export const approveWith =
  (app: INestApplication, who: TestPerson | string) => (approvalRequestId: string) =>
    request(app.getHttpServer())
      .post(`/v1/approval-requests/${approvalRequestId}/approve`)
      .set('Authorization', `Bearer ${typeof who === 'string' ? who : who.token}`)
      .set('Idempotency-Key', randomUUID());

/** Seconde personne du même rôle sur la même portée. */
export const secondPerson = (
  idp: FakeIdp,
  operatorId: string,
  role: 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN',
  scopeId: string,
): Promise<TestPerson> =>
  withOwner((db) =>
    idp.createPerson(db, {
      operatorId,
      roles: [{ role, scopeType: role === 'OPERATOR_ADMIN' ? 'OPERATOR' : 'ORGANIZER', scopeId }],
    }),
  );
