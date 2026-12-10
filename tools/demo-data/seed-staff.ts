// Personnel de DÉMONSTRATION du back-office : lie les cinq personnes du royaume Keycloak `cashless`
// (tools/keycloak/realm-cashless.json) à l'API (`app_user`, `role_assignment`). Développement seulement.
//
// Idempotent : un second lancement ne change rien. Ne touche que les cinq personnes ci-dessous (jamais les rôles
// d'autres personnes). `plateforme.demo` est une personne de la plateforme (aucun prestataire, portée PLATFORM) :
// le schéma refuse de la rattacher à un prestataire (garde role_assignment_guard). Un rôle devenu inutile est RETIRÉ (revoked_at), jamais supprimé.
//
// Usage (variables de `tools/dev-db/env.sh` posées, base visée par DATABASE_URL_OWNER) :
//   OIDC_ISSUER=http://localhost:8180/realms/cashless \
//     npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-staff.ts
import type { Client } from 'pg';
import { withOwner } from '../../apps/api/test/support/db';
import { demoId } from './seed-demo';

type ScopeType = 'PLATFORM' | 'ORGANIZER' | 'OPERATOR' | 'EVENT';
interface StaffRole {
  role: 'PLATFORM_ADMIN' | 'ORGANIZER_ADMIN' | 'OPERATOR_ADMIN' | 'SUPERVISOR';
  scopeType: ScopeType;
  /** `null` seulement pour la portée PLATFORM. */
  scopeId: string | null;
}
interface StaffPerson {
  username: string;
  /** Adresse (domaine réservé `.example`) : la même que celle du royaume Keycloak. */
  email: string;
  /** `sub` du jeton Keycloak : identifiant fixe du royaume importé. */
  subject: string;
  displayName: string;
  /** Personne de la plateforme : aucun prestataire de rattachement (`app_user.operator_id` nul). */
  platform?: boolean;
  roles: StaffRole[];
}

const OPERATOR = demoId('operator:A');
const ORGANIZER = demoId('organizer:A');
const EVENT = demoId('event:A');

export const STAFF: StaffPerson[] = [
  {
    username: 'orga.demo',
    subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0001',
    email: 'aminata.diallo@baobab-productions.example',
    displayName: 'Aminata Diallo',
    roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: ORGANIZER }],
  },
  {
    username: 'presta.demo',
    subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0002',
    email: 'cheikh.mbaye@teranga-cashless.example',
    displayName: 'Cheikh Mbaye',
    roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: OPERATOR }],
  },
  {
    username: 'superviseur.demo',
    subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0003',
    email: 'mamadou.gueye@teranga-cashless.example',
    displayName: 'Mamadou Guèye',
    roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: EVENT }],
  },
  {
    username: 'sansrole.demo',
    subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0004',
    email: 'rokhaya.faye@teranga-cashless.example',
    displayName: 'Rokhaya Faye',
    roles: [],
  },
  {
    username: 'plateforme.demo',
    subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0005',
    email: 'seydou.camara@cashless-platform.example',
    displayName: 'Seydou Camara',
    platform: true,
    roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM', scopeId: null }],
  },
];

/** Applique une personne ; rend les changements faits (vide = rien à changer). */
async function seedPerson(db: Client, issuer: string, p: StaffPerson): Promise<string[]> {
  const changes: string[] = [];
  const email = p.email;
  const found = await db.query<{ id: string; display_name: string; email: string | null }>(
    `SELECT id, display_name, email FROM app_user WHERE issuer = $1 AND subject = $2`,
    [issuer, p.subject],
  );
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO app_user (operator_id, issuer, subject, email, display_name)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (issuer, subject) DO UPDATE SET display_name = EXCLUDED.display_name, email = EXCLUDED.email
     RETURNING id`,
    [p.platform ? null : OPERATOR, issuer, p.subject, email, p.displayName],
  );
  const userId = rows[0]!.id;
  const before = found.rows[0];
  if (!before) changes.push('personne créée');
  else if (before.display_name !== p.displayName || before.email !== email)
    changes.push('personne mise à jour');

  const active = await db.query<{
    id: string;
    role: string;
    scope_type: string;
    scope_id: string | null;
  }>(
    `SELECT id, role, scope_type, scope_id FROM role_assignment
      WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  );
  const wanted = (r: StaffRole) => `${r.role}|${r.scopeType}|${r.scopeId ?? ''}`;
  const wantedKeys = new Set(p.roles.map(wanted));
  for (const a of active.rows) {
    if (wantedKeys.has(`${a.role}|${a.scope_type}|${a.scope_id ?? ''}`)) continue;
    // Retrait selon le mécanisme du schéma (jamais de DELETE) ; retiré par la personne elle-même (amorçage).
    await db.query(
      `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = $2 WHERE id = $1`,
      [a.id, userId],
    );
    changes.push(`rôle retiré ${a.role}`);
  }
  const activeKeys = new Set(
    active.rows.map((a) => `${a.role}|${a.scope_type}|${a.scope_id ?? ''}`),
  );
  for (const r of p.roles) {
    if (activeKeys.has(wanted(r))) continue;
    await db.query(
      `INSERT INTO role_assignment (user_id, role, scope_type, scope_id) VALUES ($1, $2, $3, $4)`,
      [userId, r.role, r.scopeType, r.scopeId],
    );
    changes.push(`rôle ajouté ${r.role}`);
  }
  return changes;
}

async function main(): Promise<void> {
  const issuer = process.env.OIDC_ISSUER;
  if (!issuer)
    throw new Error(
      "OIDC_ISSUER manquant : poser l'émetteur Keycloak (ex. http://localhost:8180/realms/cashless).",
    );
  if (process.env.NODE_ENV === 'production')
    throw new Error('Personnel de démo refusé en configuration de production.');

  await withOwner(async (db) => {
    const operator = await db.query(`SELECT 1 FROM party WHERE id = $1 AND kind = 'OPERATOR'`, [
      OPERATOR,
    ]);
    if (operator.rowCount === 0)
      throw new Error("Prestataire de démo A absent : lancer d'abord seed-demo.ts.");
    await db.query('BEGIN');
    try {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [OPERATOR]);
      let total = 0;
      for (const p of STAFF) {
        const changes = await seedPerson(db, issuer, p);
        total += changes.length;
        const roles = p.roles.map((r) => r.role).join(', ') || 'aucun rôle';
        console.log(
          `${p.username} (${p.subject}) : ${roles}${changes.length ? ` [${changes.join(', ')}]` : ''}`,
        );
      }
      await db.query('COMMIT');
      console.log(total === 0 ? 'Rien à changer.' : `${total} changement(s) appliqué(s).`);
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    }
  });
}

if (require.main === module)
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
