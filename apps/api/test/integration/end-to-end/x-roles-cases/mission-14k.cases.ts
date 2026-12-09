// Cas de la matrice x-roles : mission 14k (WP04 ; ADR-330), quatre opérations décidées par le porteur le 09/12/2026 :
// `listPlatformAdmins`, `revokePlatformAdmin` (PLATFORM_ADMIN seul), `listKycVerifications` et `listCashDeposits`
// (OPERATOR_ADMIN et ORGANIZER_ADMIN). La portée de chaque cas est celle de l'événement et du grand livre du monde de
// test (organisateur A) : les rôles déclarés aboutissent (2xx), les autres sont refusés pour droit (403).
import { randomUUID } from 'node:crypto';
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'listPlatformAdmins' },
  {
    operationId: 'revokePlatformAdmin',
    note: 'Administrateur de la plateforme frais à chaque appel (créé en propriétaire, jamais le dernier ni l’appelant) : un appel déclaré le retire.',
    prepare: async (fx) => {
      const id = await fx.owner(async (db) => {
        const subject = `sub-${randomUUID()}`;
        const user = (
          await db.query<{ id: string }>(
            `INSERT INTO app_user (operator_id, issuer, subject, email, display_name)
             SELECT NULL, issuer, $1, $2, 'Administrateur de la matrice' FROM app_user LIMIT 1
             RETURNING id`,
            [subject, `${subject}@test.local`],
          )
        ).rows[0]!.id;
        return (
          await db.query<{ id: string }>(
            `INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
             VALUES ($1, 'PLATFORM_ADMIN', 'PLATFORM', NULL) RETURNING id`,
            [user],
          )
        ).rows[0]!.id;
      });
      return { method: 'POST', path: `/platform/admins/${id}/revoke`, body: {} };
    },
  },
  {
    operationId: 'listKycVerifications',
    note: 'event_id de l’événement de l’organisateur A : obligatoire pour ORGANIZER_ADMIN, simple filtre pour OPERATOR_ADMIN.',
    prepare: (fx) => ({ method: 'GET', path: `/kyc-verifications?event_id=${fx.ids.event_id}` }),
  },
  {
    operationId: 'listCashDeposits',
    prepare: (fx) => ({ method: 'GET', path: `/ledgers/${fx.ids.ledger_id}/cash-deposits` }),
  },
];
