// Cas d'isolement du profil de l'utilisateur (mission K, WP09) : les 9 lectures du support et des
// statistiques, appelées sur les objets du prestataire A par le personnel de B (403 ou 404, jamais
// 200), sans jeton (401), avec un festivalier ou un terminal (refus). La ville et le quartier de A
// sont des « secrets » : aucune réponse faite à B ne doit les contenir. Le cas PLATFORM_ADMIN (bon
// et mauvais prestataire dans le chemin) est joué par
// `integration/profile/support/profile-support.spec.ts` et `stats/audience-stats.spec.ts`.
import { withOwner } from '../../../support/db';
import { createProfileCustomer } from '../../profile/profile-fixtures';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

const CITY_A = 'VilleSecreteDeA';
const DISTRICT_A = 'QuartierSecretDeA';

/** Compte festivalier et personne du personnel de A, avec un profil renseigné (une fois). */
async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.profileCustomerId) return;
  await withOwner(async (db) => {
    const customer = await createProfileCustomer(db, fx.w.ops.a);
    const user = await fx.w.idp.createPerson(db, { operatorId: fx.w.ops.a, roles: [] });
    await db.query(
      `INSERT INTO customer_profile (customer_id, operator_id, birth_date, sex, city, district)
       VALUES ($1, $2, '1990-05-17', 'FEMALE', $3, $4)`,
      [customer.customerId, fx.w.ops.a, CITY_A, DISTRICT_A],
    );
    await db.query(
      `INSERT INTO staff_profile (user_id, operator_id, birth_date, sex, city, district)
       VALUES ($1, $2, '1985-01-02', 'MALE', $3, $4)`,
      [user.userId, fx.w.ops.a, CITY_A, DISTRICT_A],
    );
    fx.data.profileCustomerId = customer.customerId;
    fx.data.profileUserId = user.userId;
  });
  fx.secrets.push(CITY_A, DISTRICT_A);
}

const read = (
  operationId: string,
  path: (fx: BackofficeFixture) => string,
): BackofficeIsolationCase => ({
  operationId,
  method: 'GET',
  prepare,
  path,
});

export const cases: BackofficeIsolationCase[] = [
  read('getCustomerUserProfile', (fx) => `/customers/${fx.data.profileCustomerId}/profile`),
  read('getStaffUserProfile', (fx) => `/users/${fx.data.profileUserId}/profile`),
  read(
    'getCustomerUserProfilePhoto',
    (fx) => `/customers/${fx.data.profileCustomerId}/profile/photo`,
  ),
  read('getStaffUserProfilePhoto', (fx) => `/users/${fx.data.profileUserId}/profile/photo`),
  read(
    'getOperatorCustomerUserProfile',
    (fx) => `/operators/${fx.w.ops.a}/customers/${fx.data.profileCustomerId}/profile`,
  ),
  read(
    'getOperatorStaffUserProfile',
    (fx) => `/operators/${fx.w.ops.a}/users/${fx.data.profileUserId}/profile`,
  ),
  read(
    'getOperatorCustomerUserProfilePhoto',
    (fx) => `/operators/${fx.w.ops.a}/customers/${fx.data.profileCustomerId}/profile/photo`,
  ),
  read(
    'getOperatorStaffUserProfilePhoto',
    (fx) => `/operators/${fx.w.ops.a}/users/${fx.data.profileUserId}/profile/photo`,
  ),
  read('getEventAudienceStats', (fx) => `/events/${fx.w.ids.eventA}/audience-stats`),
];
