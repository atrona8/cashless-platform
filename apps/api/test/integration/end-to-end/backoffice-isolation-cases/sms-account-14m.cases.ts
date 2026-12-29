// Cas d'isolement du compte SMS d'un prestataire (14m, WP06 ; PLT-09, ADR-336, ADR-434) : le personnel de B qui vise le
// prestataire de A ne lit ni n'écrit rien (403 ou 404, aucune donnée), réglage fermé comme ouvert (l'isolement réglage
// ouvert est prouvé par `operator-settings/sms/sms-operator.spec.ts`).
import type { BackofficeIsolationCase } from './registry';

const url = (operator: string, tail = '') => `/operators/${operator}/sms-account${tail}`;

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'getOperatorSmsAccount',
    method: 'GET',
    path: (fx) => url(fx.w.ops.a),
  },
  {
    operationId: 'setOperatorSmsAccount',
    method: 'PUT',
    path: (fx) => url(fx.w.ops.a),
    body: () => ({ provider: 'FAKE_A', sender_id: 'TERANGA' }),
  },
  {
    operationId: 'setOperatorSmsAccountState',
    method: 'PUT',
    path: (fx) => url(fx.w.ops.a, '/state'),
    body: () => ({ active: true }),
  },
  {
    operationId: 'testOperatorSmsAccount',
    method: 'POST',
    path: (fx) => url(fx.w.ops.a, '/test'),
  },
];
