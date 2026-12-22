// Garde de test/support/db.ts : toutes les connexions de test visent la base de `PGDATABASE`, celle que
// `resetDatabase()` recrée. Erreur passée (fiches 5b, 6, 8, 11a, 11b, 14f) : base du lot recréée, mais une partie des
// tests sur `cashless_test`, en silence.
import { mismatchedTestDatabase, resetDatabase } from '../support/db';

const url = (database: string) => `postgres://cashless_app:x@127.0.0.1:5433/${database}`;

describe('mismatchedTestDatabase', () => {
  it('accepte des URL qui visent toutes la base de PGDATABASE', () => {
    expect(
      mismatchedTestDatabase(
        { DATABASE_URL_OWNER: url('cashless_wp04'), DATABASE_URL_APP: url('cashless_wp04') },
        'cashless_wp04',
      ),
    ).toBeUndefined();
  });

  it('refuse une URL restée sur cashless_test et nomme la variable', () => {
    const error = mismatchedTestDatabase(
      { DATABASE_URL_OWNER: url('cashless_wp04'), DATABASE_URL_APP: url('cashless_test') },
      'cashless_wp04',
    );
    expect(error).toContain('DATABASE_URL_APP');
    expect(error).toContain('cashless_test');
    expect(error).toContain('PGDATABASE');
  });

  it('refuse des URL posées vers la base du lot quand PGDATABASE est absent', () => {
    expect(
      mismatchedTestDatabase({ DATABASE_URL_OWNER: url('cashless_wp04') }, 'cashless_test'),
    ).toContain('DATABASE_URL_OWNER');
  });
});

describe('resetDatabase', () => {
  const saved = process.env.SKIP_LATENCY;
  afterEach(() => {
    if (saved === undefined) delete process.env.SKIP_LATENCY;
    else process.env.SKIP_LATENCY = saved;
  });
  it('refuse la passe parallèle, base partagée avec les suites voisines', () => {
    process.env.SKIP_LATENCY = '1';
    expect(() => resetDatabase()).toThrow(/testPathIgnorePatterns/);
  });
});
