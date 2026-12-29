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
import {
  cashierCodeHash,
  cashierCodeKey,
  generateCashierCode,
} from '../../apps/api/src/identity/cashier-access/cashier-code';
import {
  generateVendorCode,
  vendorCodeHash,
  vendorCodeKey,
} from '../../apps/api/src/vendors/vendor-codes';
import { OWNER_URL, withOwner } from '../../apps/api/test/support/db';
import { demoId } from './seed-demo';
import { checkSeedTarget } from './seed-guard';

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
  /** Numéro injoignable (indicatif 999, non attribué) : un agent sans téléphone ne peut pas identifier un festivalier (SPEC §6.3). */
  phone: string;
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
    phone: '+999000000001',
    roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: ORGANIZER }],
  },
  {
    username: 'presta.demo',
    subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0002',
    email: 'cheikh.mbaye@teranga-cashless.example',
    displayName: 'Cheikh Mbaye',
    phone: '+999000000002',
    roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: OPERATOR }],
  },
  {
    username: 'superviseur.demo',
    subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0003',
    email: 'mamadou.gueye@teranga-cashless.example',
    displayName: 'Mamadou Guèye',
    phone: '+999000000003',
    roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: EVENT }],
  },
  {
    username: 'sansrole.demo',
    subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0004',
    email: 'rokhaya.faye@teranga-cashless.example',
    displayName: 'Rokhaya Faye',
    phone: '+999000000004',
    roles: [],
  },
  {
    username: 'plateforme.demo',
    subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0005',
    email: 'seydou.camara@cashless-platform.example',
    displayName: 'Seydou Camara',
    phone: '+999000000005',
    platform: true,
    roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM', scopeId: null }],
  },
];

/** Applique une personne ; rend les changements faits (vide = rien à changer). */
async function seedPerson(db: Client, issuer: string, p: StaffPerson): Promise<string[]> {
  const changes: string[] = [];
  const email = p.email;
  const found = await db.query<{
    id: string;
    display_name: string;
    email: string | null;
    phone: string | null;
  }>(`SELECT id, display_name, email, phone FROM app_user WHERE issuer = $1 AND subject = $2`, [
    issuer,
    p.subject,
  ]);
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO app_user (operator_id, issuer, subject, email, display_name, phone)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (issuer, subject) DO UPDATE SET display_name = EXCLUDED.display_name, email = EXCLUDED.email,
       phone = COALESCE(app_user.phone, EXCLUDED.phone)
     RETURNING id`,
    [p.platform ? null : OPERATOR, issuer, p.subject, email, p.displayName, p.phone],
  );
  const userId = rows[0]!.id;
  const before = found.rows[0];
  if (!before) changes.push('personne créée');
  else if (before.display_name !== p.displayName || before.email !== email || !before.phone)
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

// ---------------------------------------------------------------------------------------------------------------------
// Mission E (WP14, T071) : de quoi montrer la connexion du personnel. Développement seulement (garde `seed-guard.ts`,
// refusée en production), idempotent. AUCUN code ni PIN fixe : les codes d'activation sont TIRÉS à chaque émission,
// affichés UNE fois sur la sortie du script (jamais écrits ailleurs), et leur empreinte (HMAC à clé dédiée) est seule en
// base. Un code déjà émis et encore ouvert n'est pas réémis : pour en obtenir un autre, `SEED_STAFF_REISSUE=1`.
// ---------------------------------------------------------------------------------------------------------------------
export const CASHIER_TO_ACTIVATE = {
  subject: 'demo-caissier-a-activer',
  displayName: 'Caissier démo (à activer)',
};
export const VENDOR_TO_ACTIVATE_NAME = 'Vendeur démo (à activer, PIN choisi)';
export const OUT_OF_RULE_WITNESS = {
  subject: 'demo-temoin-hors-regle',
  displayName: 'Témoin hors règle (caissier de portée ORGANIZER)',
};

/** Utilisateur (créé s'il manque) : rend son identifiant. */
async function ensureUser(
  db: Client,
  issuer: string,
  subject: string,
  displayName: string,
  phone: string,
): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO app_user (operator_id, issuer, subject, email, display_name, phone)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (issuer, subject) DO UPDATE SET display_name = EXCLUDED.display_name,
       phone = COALESCE(app_user.phone, EXCLUDED.phone)
     RETURNING id`,
    [OPERATOR, issuer, subject, `${subject}@demo-personnel.example`, displayName, phone],
  );
  return rows[0]!.id;
}

async function ensureRole(
  db: Client,
  userId: string,
  role: string,
  scopeType: string,
  scopeId: string,
  grantedBy: string | null = null,
): Promise<void> {
  const held = await db.query(
    `SELECT 1 FROM role_assignment WHERE user_id = $1 AND role = $2 AND scope_type = $3
        AND scope_id = $4 AND revoked_at IS NULL`,
    [userId, role, scopeType, scopeId],
  );
  if (held.rowCount === 0)
    await db.query(
      `INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, role, scopeType, scopeId, grantedBy],
    );
}

/** L'ORGANIZER_ADMIN de démo (`orga.demo`), auteur des codes ; la session de la base doit porter le prestataire. */
async function organizerAdminId(db: Client, issuer: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    'SELECT id FROM app_user WHERE issuer = $1 AND subject = $2',
    [issuer, STAFF[0]!.subject],
  );
  if (!rows[0])
    throw new Error('orga.demo absent : la personne est créée avant les données de la mission E.');
  return rows[0].id;
}

/**
 * Caissier à activer (code d'activation connu de la démo, jamais de PIN) et vendeur `SELF_CHOSEN` à activer.
 * Rend les codes tirés (`undefined` si un code encore ouvert existe déjà).
 */
export async function seedActivationDemo(
  db: Client,
  issuer: string,
  reissue = process.env.SEED_STAFF_REISSUE === '1',
): Promise<{ cashierCode?: string; vendorCode?: string }> {
  const actor = await organizerAdminId(db, issuer);
  const out: { cashierCode?: string; vendorCode?: string } = {};

  const cashier = await ensureUser(
    db,
    issuer,
    CASHIER_TO_ACTIVATE.subject,
    CASHIER_TO_ACTIVATE.displayName,
    '+999000000006',
  );
  await ensureRole(db, cashier, 'CASHIER', 'EVENT', EVENT);
  const openCashier = await db.query(
    `SELECT 1 FROM cashier_activation_code WHERE user_id = $1 AND used_at IS NULL
        AND cancelled_at IS NULL AND expires_at > clock_timestamp()`,
    [cashier],
  );
  const pinSet = await db.query(
    'SELECT 1 FROM staff_mirror_account WHERE user_id = $1 AND pin_set',
    [cashier],
  );
  if (pinSet.rowCount === 0 && (openCashier.rowCount === 0 || reissue)) {
    const code = generateCashierCode();
    const hmac = cashierCodeHash(cashier, code, cashierCodeKey(process.env, false));
    await db.query('SELECT cashier_activation_code_issue($1, $2, $3)', [cashier, hmac, actor]);
    out.cashierCode = code;
  }

  const merchant = (
    await db.query<{ merchant_id: string }>(
      'SELECT merchant_id FROM merchant_participation WHERE event_id = $1 ORDER BY id LIMIT 1',
      [EVENT],
    )
  ).rows[0]?.merchant_id;
  if (!merchant) throw new Error("Aucun commerçant de démo : lancer d'abord seed-demo.ts.");
  // Auteur : la fonction exige un droit sur le commerçant ; attribution MERCHANT_ADMIN le temps de l'appel, retirée aussitôt
  // (même amorçage que les fixtures de test), rien ne reste actif.
  const temporary =
    (
      await db.query(
        `SELECT 1 FROM role_assignment WHERE user_id = $1 AND role = 'MERCHANT_ADMIN'
          AND scope_type = 'MERCHANT' AND scope_id = $2 AND revoked_at IS NULL`,
        [actor, merchant],
      )
    ).rowCount === 0;
  if (temporary)
    await db.query(
      `INSERT INTO role_assignment (user_id, role, scope_type, scope_id) VALUES ($1, 'MERCHANT_ADMIN', 'MERCHANT', $2)`,
      [actor, merchant],
    );
  try {
    let vendor = (
      await db.query<{ id: string }>(
        'SELECT id FROM vendor WHERE merchant_id = $1 AND display_name = $2',
        [merchant, VENDOR_TO_ACTIVATE_NAME],
      )
    ).rows[0]?.id;
    if (!vendor)
      vendor = (
        await db.query<{ id: string }>('SELECT create_vendor($1, $2, NULL, $3) AS id', [
          merchant,
          VENDOR_TO_ACTIVATE_NAME,
          actor,
        ])
      ).rows[0]!.id;
    const openVendor = await db.query(
      `SELECT 1 FROM vendor_activation_code WHERE vendor_id = $1 AND used_at IS NULL
          AND cancelled_at IS NULL AND expires_at > clock_timestamp()`,
      [vendor],
    );
    const hasPin = await db.query('SELECT 1 FROM vendor WHERE id = $1 AND pin_hash IS NOT NULL', [
      vendor,
    ]);
    if (hasPin.rowCount === 0 && (openVendor.rowCount === 0 || reissue)) {
      const code = generateVendorCode();
      const hmac = vendorCodeHash(vendor, code, vendorCodeKey(process.env, false));
      await db.query('SELECT vendor_code_issue($1, $2, $3)', [vendor, hmac, actor]);
      out.vendorCode = code;
    }
  } finally {
    if (temporary)
      await db.query(
        `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = $1
          WHERE user_id = $1 AND role = 'MERCHANT_ADMIN' AND scope_type = 'MERCHANT'
            AND scope_id = $2 AND revoked_at IS NULL`,
        [actor, merchant],
      );
  }
  return out;
}

/**
 * Témoin HORS RÈGLE (SC-002) : un rôle `CASHIER` de portée `ORGANIZER`, attribué par un `OPERATOR_ADMIN`, comme avant la
 * migration `0128`. Il n'est JAMAIS posé par un lancement ordinaire (une ligne active hors règle fait échouer
 * `tests_role_scope_bound.sql`) : seulement avec `SEED_STAFF_OUT_OF_RULE=1`, ou par la suite `staff-demo-cleanup.spec.ts`,
 * qui compte ensuite ce que `retire_out_of_rule_roles()` retire. Rend la personne et l'attribution.
 */
export async function seedOutOfRuleWitness(
  db: Client,
  issuer: string,
  subject: string = OUT_OF_RULE_WITNESS.subject,
): Promise<{ userId: string; assignmentId: string }> {
  const operatorAdmin = (
    await db.query<{ id: string }>('SELECT id FROM app_user WHERE issuer = $1 AND subject = $2', [
      issuer,
      STAFF[1]!.subject,
    ])
  ).rows[0]?.id;
  if (!operatorAdmin) throw new Error('presta.demo absent : lancer seed-staff.ts.');
  const userId = await ensureUser(
    db,
    issuer,
    subject,
    OUT_OF_RULE_WITNESS.displayName,
    '+999000000007',
  );
  await ensureRole(db, userId, 'CASHIER', 'ORGANIZER', ORGANIZER, operatorAdmin);
  const { rows } = await db.query<{ id: string }>(
    `SELECT id FROM role_assignment WHERE user_id = $1 AND role = 'CASHIER' AND scope_type = 'ORGANIZER'
        AND scope_id = $2 AND revoked_at IS NULL`,
    [userId, ORGANIZER],
  );
  return { userId, assignmentId: rows[0]!.id };
}

async function main(): Promise<void> {
  const issuer = process.env.OIDC_ISSUER;
  if (!issuer)
    throw new Error(
      "OIDC_ISSUER manquant : poser l'émetteur Keycloak (ex. http://localhost:8180/realms/cashless).",
    );
  if (process.env.NODE_ENV === 'production')
    throw new Error('Personnel de démo refusé en configuration de production.');
  // Règle 2 : base de développement ou de test connue seulement (garde commune des scripts de démonstration).
  checkSeedTarget(process.env.NODE_ENV, OWNER_URL, {});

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
      // Mission E : caissier et vendeur à activer. Les codes tirés ne sont montrés qu'ici, une seule fois.
      const codes = await seedActivationDemo(db, issuer);
      if (codes.cashierCode)
        console.log(
          `${CASHIER_TO_ACTIVATE.subject} : code d'activation ${codes.cashierCode} (affiché une seule fois, 72 h)`,
        );
      if (codes.vendorCode)
        console.log(
          `${VENDOR_TO_ACTIVATE_NAME} : code d'activation ${codes.vendorCode} (affiché une seule fois, 72 h)`,
        );
      if (process.env.SEED_STAFF_OUT_OF_RULE === '1') {
        await seedOutOfRuleWitness(db, issuer);
        console.log(
          `${OUT_OF_RULE_WITNESS.subject} : rôle hors règle posé (SC-002, à retirer par retire_out_of_rule_roles())`,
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
