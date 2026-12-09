// Garde de `seed-14i-demo.ts` (règle 2 : aucun faux en production) : refus prouvés avant toute écriture, sans base.
import { guardTarget } from '../../../../../tools/demo-data/seed-14i-guard';

const OWNER = 'postgres://postgres@127.0.0.1:5434/cashless_dev';
const APP = 'postgres://cashless_app:secret-a@127.0.0.1:5434/cashless_dev';

describe('garde de seed-14i-guard', () => {
  it('accepte une base de dev dont toutes les URL visent la même base', () => {
    expect(guardTarget('development', false, { OWNER_URL: OWNER, APP_URL: APP })).toMatchObject({
      database: 'cashless_dev',
    });
  });

  it('refuse la configuration de production, même sur une base de dev', () => {
    expect(() => guardTarget('development', true, { OWNER_URL: OWNER })).toThrow(/production/);
  });

  it('refuse NODE_ENV=production', () => {
    expect(() => guardTarget('production', false, { OWNER_URL: OWNER })).toThrow(/production/);
  });

  it('refuse une base hors de la liste de dev/test', () => {
    expect(() =>
      guardTarget('development', false, {
        OWNER_URL: 'postgres://postgres@127.0.0.1:5434/cashless_prod',
      }),
    ).toThrow(/cashless_prod/);
  });

  it('refuse une URL qui vise une autre base que le propriétaire', () => {
    expect(() =>
      guardTarget('development', false, {
        OWNER_URL: OWNER,
        APP_URL: 'postgres://cashless_app:x@127.0.0.1:5434/cashless_test',
      }),
    ).toThrow(/même base/);
  });
});
