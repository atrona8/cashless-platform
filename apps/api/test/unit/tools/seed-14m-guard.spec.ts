// Garde de `seed-14m-demo.ts` (règle 2 : aucun faux en production) : refus prouvés avant toute écriture, sans base.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { guardTarget } from '../../../../../tools/demo-data/seed-14m-guard';

const OWNER = 'postgres://postgres@127.0.0.1:5434/cashless_dev';
const APP = 'postgres://cashless_app:secret-a@127.0.0.1:5434/cashless_dev';

describe('garde de seed-14m-guard', () => {
  it('accepte une base de dev dont toutes les URL visent la même base', () => {
    expect(guardTarget('development', false, { OWNER_URL: OWNER, APP_URL: APP })).toMatchObject({
      database: 'cashless_dev',
    });
  });

  it('accepte une base de lot (cashless_wp16)', () => {
    expect(
      guardTarget('test', false, { OWNER_URL: 'postgres://postgres@127.0.0.1:5433/cashless_wp16' }),
    ).toMatchObject({ database: 'cashless_wp16' });
  });

  it('refuse la configuration de production, même sur une base de dev', () => {
    expect(() => guardTarget('development', true, { OWNER_URL: OWNER })).toThrow(/production/);
  });

  it('refuse NODE_ENV=production', () => {
    expect(() => guardTarget('production', false, { OWNER_URL: OWNER })).toThrow(/production/);
  });

  it('refuse une base hors de la liste de dev/test', () => {
    for (const name of ['cashless_prod', 'cashless', 'cashless_production', 'autre']) {
      expect(() =>
        guardTarget('development', false, {
          OWNER_URL: `postgres://postgres@127.0.0.1:5434/${name}`,
        }),
      ).toThrow(/Base refusée/);
    }
  });

  it('refuse une URL qui vise une autre base que le propriétaire', () => {
    expect(() =>
      guardTarget('development', false, {
        OWNER_URL: OWNER,
        APP_URL: 'postgres://cashless_app:x@127.0.0.1:5434/cashless_test',
      }),
    ).toThrow(/même base/);
  });

  it('refuse une URL propriétaire absente ou illisible', () => {
    expect(() => guardTarget('development', false, {})).toThrow(/propriétaire/);
    expect(() => guardTarget('development', false, { OWNER_URL: 'pas une url' })).toThrow(
      /illisible/,
    );
  });

  it('ne laisse aucun mot de passe dans les URL rendues', () => {
    const target = guardTarget('development', false, { OWNER_URL: OWNER, APP_URL: APP });
    expect(JSON.stringify(target)).not.toContain('secret-a');
  });
});

describe('seed-14m-demo.ts appelle la garde avant toute écriture', () => {
  const source = readFileSync(
    resolve(__dirname, '../../../../../tools/demo-data/seed-14m-demo.ts'),
    'utf8',
  );

  it('la garde précède toute ouverture de connexion du propriétaire', () => {
    const guard = source.indexOf('guardTarget(process.env.NODE_ENV, config.production');
    const write = source.indexOf('await withOwner(');
    expect(guard).toBeGreaterThan(-1);
    expect(write).toBeGreaterThan(guard);
  });

  it('la configuration de production est celle de l’API, pas une valeur en dur', () => {
    expect(source).toContain('config.production');
    expect(source).not.toMatch(/guardTarget\([^)]*,\s*false\s*,/);
  });
});
