// Intégration : en production, migrate.ts refuse la série si le mot de passe du rôle cashless_notifier manque
// (mission 14m, WP07, renforcement ; même refus que cashless_claimadmin) ; hors production, pas de refus ; le rôle se
// connecte avec le mot de passe en vigueur (défaut local `cashless_notifier_local`). Les mots de passe passés à migrate()
// sont ceux déjà en vigueur : les rôles sont globaux au cluster, on n'en change jamais un dans un test.
import { randomBytes } from 'node:crypto';
import { Client } from 'pg';
import { migrate } from '../../../../../packages/ledger-sql/src/migrate';
import { NOTIFIER_URL, OWNER_URL, connect, withOwner } from '../../support/db';

// La recréation de la base ou la série de migrations dépasse 5 s : délai de préparation, pas un seuil mesuré.
jest.setTimeout(60_000);

const DB = `cashless_migrate_${randomBytes(4).toString('hex')}`;
const urlFor = (base: string): string => {
  const url = new URL(base);
  url.pathname = `/${DB}`;
  return url.toString();
};
const current = (role: string): string =>
  process.env[`CASHLESS_${role.toUpperCase()}_PASSWORD`] ?? `cashless_${role}_local`;
const OTHERS = {
  CASHLESS_EDGE_PASSWORD: current('edge'),
  CASHLESS_EDGEADMIN_PASSWORD: current('edgeadmin'),
  CASHLESS_CLAIMADMIN_PASSWORD: current('claimadmin'),
};

describe('migrate.ts : mot de passe de cashless_notifier', () => {
  let db: Client;

  beforeAll(async () => {
    await withOwner((owner) => owner.query(`CREATE DATABASE ${DB}`));
    db = await connect(urlFor(OWNER_URL));
  }, 30_000);

  afterAll(async () => {
    await db?.end();
    await withOwner((owner) => owner.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`));
  });

  it('production sans CASHLESS_NOTIFIER_PASSWORD : refus, série annulée', async () => {
    await expect(
      migrate(db, undefined, undefined, { NODE_ENV: 'production', ...OTHERS }),
    ).rejects.toThrow(/CASHLESS_NOTIFIER_PASSWORD manquant/);
    const { rows } = await db.query("SELECT to_regclass('public.party') AS t");
    expect(rows).toEqual([{ t: null }]);
  }, 60_000);

  it('hors production sans le mot de passe : pas de refus', async () => {
    const report = await migrate(db, undefined, undefined, { NODE_ENV: 'test' });
    expect(report.postRoles).toBe(true);
  }, 60_000);

  it('production avec le mot de passe : la série passe et le mot de passe est posé', async () => {
    await migrate(db, undefined, undefined, {
      NODE_ENV: 'production',
      CASHLESS_NOTIFIER_PASSWORD: current('notifier'),
      ...OTHERS,
    });
    const { rows } = await db.query(
      "SELECT rolpassword IS NOT NULL AS avec FROM pg_authid WHERE rolname = 'cashless_notifier'",
    );
    expect(rows).toEqual([{ avec: true }]);
  }, 60_000);

  it('en local, le rôle se connecte avec l’URL par défaut (le cluster local est en trust : le mot de passe posé est prouvé ci-dessus)', async () => {
    const client = await connect(NOTIFIER_URL);
    try {
      expect((await client.query('SELECT current_user AS u')).rows).toEqual([
        { u: 'cashless_notifier' },
      ]);
    } finally {
      await client.end();
    }
  });
});
