// Garde de démarrage du processus `notifier` (mission 14m, WP07 ; même forme que `db/maintenance-role-guard.ts`) : en
// production, la connexion de `DATABASE_URL_NOTIFIER` doit être celle du rôle `cashless_notifier` (ou d'un membre),
// jamais celle du propriétaire de la base ni d'un superutilisateur : le processus tiendrait alors des droits bien plus
// larges que ses deux fonctions.
import type { Pool } from 'pg';

export class NotifierRoleError extends Error {}

interface RoleRow {
  who: string;
  is_super: boolean;
  bypass_rls: boolean;
  owns_database: boolean;
  is_notifier_member: boolean;
}

/** Hors production, aucun contrôle (le poste local peut pointer vers le propriétaire). */
export async function assertNotifierRole(
  pool: Pick<Pool, 'query'>,
  production: boolean,
): Promise<void> {
  if (!production) return;
  const { rows } = await pool.query<RoleRow>(
    `SELECT r.rolname AS who, r.rolsuper AS is_super, r.rolbypassrls AS bypass_rls,
            (d.datdba = r.oid) AS owns_database,
            COALESCE(pg_has_role(r.oid, 'cashless_notifier', 'MEMBER'), false) AS is_notifier_member
       FROM pg_roles r, pg_database d
      WHERE r.rolname = current_user AND d.datname = current_database()`,
  );
  const row = rows[0];
  const problem = !row
    ? 'rôle introuvable'
    : row.is_super
      ? `${row.who} est superutilisateur`
      : row.bypass_rls
        ? `${row.who} contourne la sécurité par ligne`
        : row.owns_database
          ? `${row.who} est propriétaire de la base`
          : !row.is_notifier_member
            ? `${row.who} n’est pas membre de cashless_notifier`
            : null;
  if (problem)
    throw new NotifierRoleError(
      `DATABASE_URL_NOTIFIER refusé en production : ${problem} (rôle cashless_notifier exigé)`,
    );
}
