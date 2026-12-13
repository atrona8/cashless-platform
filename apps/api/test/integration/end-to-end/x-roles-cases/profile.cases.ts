// Cas de la matrice x-roles : profil de l'utilisateur (mission K, WP09 ; 23 opérations, WP04). Les
// 7 du festivalier sont `external` (aucun rôle du personnel : la sonde vérifie que le personnel y
// est refusé). Les 7 de la personne sur son propre profil admettent les 7 rôles. Les 8 lectures du
// support et les statistiques amorcent un compte réel de A (profil renseigné) pour que le refus
// d'un rôle non déclaré vienne du DROIT et non d'un identifiant inconnu.
import { createProfileCustomer } from '../../profile/profile-fixtures';
import type { PreparedCall, XRolesCase, XRolesFixture } from './registry';

const CUSTOMER_ONLY =
  'Festivalier seulement (jeton de l’application) : aucun rôle du personnel déclaré ; le ' +
  'personnel est seulement refusé (sonde).';

interface Targets {
  customerId: string;
  userId: string;
}

// Comptes cibles de A, créés une fois par monde de test (un monde par exécution de la matrice).
const targets = new WeakMap<XRolesFixture, Promise<Targets>>();

function targetsOf(fx: XRolesFixture): Promise<Targets> {
  let cached = targets.get(fx);
  if (!cached) {
    cached = (async () => {
      const operatorId = fx.ids.operator_id!;
      const userId = await fx.newTargetUser();
      const customerId = await fx.owner(async (db) => {
        const customer = await createProfileCustomer(db, operatorId);
        await db.query(
          `INSERT INTO customer_profile (customer_id, operator_id, birth_date, sex, city, district)
           VALUES ($1, $2, '1990-05-17', 'FEMALE', 'Dakar', 'Plateau')`,
          [customer.customerId, operatorId],
        );
        await db.query(
          `INSERT INTO staff_profile (user_id, operator_id, birth_date, sex, city, district)
           VALUES ($1, $2, '1985-01-02', 'MALE', 'Thiès', 'Centre')`,
          [userId, operatorId],
        );
        return customer.customerId;
      });
      return { customerId, userId };
    })();
    targets.set(fx, cached);
  }
  return cached;
}

const get = (path: string): PreparedCall => ({ method: 'GET', path });

/**
 * Lecture du profil ou de la photo d'un compte de A, sous le chemin donné (`{id}` : le compte
 * cible).
 */
const support = (
  operationId: string,
  kind: 'customer' | 'user',
  suffix: '/profile' | '/profile/photo',
  operatorPath: boolean,
): XRolesCase => ({
  operationId,
  prepare: async (fx) => {
    const t = await targetsOf(fx);
    const base = operatorPath ? `/operators/${fx.ids.operator_id}` : '';
    return get(
      kind === 'customer'
        ? `${base}/customers/${t.customerId}${suffix}`
        : `${base}/users/${t.userId}${suffix}`,
    );
  },
  note:
    'Compte réel de A, profil renseigné : le refus d’un rôle non déclaré est un 403 ' +
    'FORBIDDEN du droit. La photo est absente (404 pour le rôle déclaré, qui n’est pas un ' +
    'refus de droit).',
});

export const cases: XRolesCase[] = [
  ...[
    'getMyProfile',
    'putMyProfile',
    'getMyProfilePhoto',
    'putMyProfilePhoto',
    'deleteMyProfilePhoto',
    'requestMyPhoneChange',
    'confirmMyPhoneChange',
  ].map((operationId): XRolesCase => ({ operationId, external: CUSTOMER_ONLY })),
  { operationId: 'getMyStaffUserProfile' },
  { operationId: 'putMyStaffUserProfile', validBody: true },
  { operationId: 'getMyStaffProfilePhoto' },
  { operationId: 'putMyStaffProfilePhoto', validBody: true },
  { operationId: 'deleteMyStaffProfilePhoto' },
  {
    operationId: 'requestStaffPhoneVerification',
    validBody: true,
    note: 'Corps valide du schéma : le droit est jugé avant la validation.',
  },
  {
    operationId: 'confirmStaffPhoneVerification',
    validBody: true,
    note:
      'Aucun code demandé pour ce rôle : 409 ou 422 pour un rôle déclaré, qui n’est pas ' +
      'un refus de droit.',
  },
  support('getCustomerUserProfile', 'customer', '/profile', false),
  support('getStaffUserProfile', 'user', '/profile', false),
  support('getCustomerUserProfilePhoto', 'customer', '/profile/photo', false),
  support('getStaffUserProfilePhoto', 'user', '/profile/photo', false),
  support('getOperatorCustomerUserProfile', 'customer', '/profile', true),
  support('getOperatorStaffUserProfile', 'user', '/profile', true),
  support('getOperatorCustomerUserProfilePhoto', 'customer', '/profile/photo', true),
  support('getOperatorStaffUserProfilePhoto', 'user', '/profile/photo', true),
  {
    operationId: 'getEventAudienceStats',
    note:
      'ORGANIZER_ADMIN et OPERATOR_ADMIN de A : 200 (grille). Les autres rôles : 403 ' +
      'FORBIDDEN (ADR-355).',
  },
];
