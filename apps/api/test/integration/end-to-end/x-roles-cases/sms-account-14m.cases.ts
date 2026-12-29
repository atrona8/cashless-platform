// Compte SMS par prestataire (PLT-09). `PLATFORM_ADMIN`, et `OPERATOR_ADMIN` quand la plateforme l'autorise
// (mission AL, WP13 ; ADR-434) : chaque appel est joué réglage ouvert, posé juste avant lui (un cas de la matrice le
// referme). Le refus réglage fermé est prouvé par `operator-settings/sms/sms-operator.spec.ts`.
import type { CaseMethod, XRolesCase, XRolesFixture } from './registry';

const opened =
  (method: CaseMethod, tail = '') =>
  async (fx: XRolesFixture) => {
    await fx.owner((db) =>
      db.query(`UPDATE platform_sms_policy SET sms_operator_choice = 'OPERATOR_CHOICE'`),
    );
    return { method, path: `/operators/${fx.ids.operator_id}/sms-account${tail}` };
  };

export const cases: XRolesCase[] = [
  { operationId: 'getOperatorSmsAccount', prepare: opened('GET') },
  {
    operationId: 'setOperatorSmsAccount',
    prepare: opened('PUT'),
    validBody: true,
    note: 'Corps valide du schéma : le droit est jugé avant la validation, le corps valide évite un 422 masquant.',
  },
  {
    operationId: 'setOperatorSmsAccountState',
    prepare: opened('PUT', '/state'),
    validBody: true,
    note: 'Les rôles admis reçoivent 409 (compte absent, secret absent ou essai manquant) : ce n’est pas un refus de droit.',
  },
  {
    operationId: 'testOperatorSmsAccount',
    prepare: opened('POST', '/test'),
    note: 'Sans corps. Les rôles admis reçoivent 409 (secret absent) : ce n’est pas un refus de droit.',
  },
];
