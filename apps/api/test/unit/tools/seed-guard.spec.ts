// Garde des scripts de données de démonstration (règle 2) : refus prouvés, sans base ni réseau.
import { checkSeedTarget } from '../../../../../tools/demo-data/seed-guard';

const OWNER = 'postgres://postgres@127.0.0.1:5434/cashless_dev';
const APP = 'postgres://cashless_app:secret-a@127.0.0.1:5434/cashless_dev';
const PLATFORM = 'postgres://cashless_platform:secret-p@127.0.0.1:5434/cashless_dev';

describe('garde de seed-backoffice-demo', () => {
  it('accepte une base de dev dont toutes les URL visent le même hôte:port et la même base', () => {
    const target = checkSeedTarget('development', OWNER, {
      DATABASE_URL_APP: APP,
      DATABASE_URL_PLATFORM: PLATFORM,
      DATABASE_URL_PIN: undefined,
    });
    expect(target).toMatchObject({ database: 'cashless_dev', endpoint: '127.0.0.1:5434' });
    expect(target.urls.join(' ')).not.toMatch(/secret/);
  });

  it('refuse NODE_ENV=production', () => {
    expect(() => checkSeedTarget('production', OWNER, {})).toThrow(/production/);
  });

  it('refuse une base cashless_prod', () => {
    expect(() =>
      checkSeedTarget('development', 'postgres://postgres@127.0.0.1:5434/cashless_prod', {}),
    ).toThrow(/cashless_prod/);
  });

  it('refuse un nom qui ne correspond pas à la liste (cashless_dev_x)', () => {
    expect(() =>
      checkSeedTarget('development', 'postgres://postgres@127.0.0.1:5434/cashless_dev_x', {}),
    ).toThrow(/cashless_dev_x/);
  });

  it('refuse une URL applicative sur un autre port que l’URL propriétaire, sans montrer le mot de passe', () => {
    const fallback = 'postgres://cashless_app:secret-a@127.0.0.1:5433/cashless_test';
    let message = '';
    try {
      checkSeedTarget('development', OWNER, { DATABASE_URL_APP: fallback });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/DATABASE_URL_APP=cashless_app@127\.0\.0\.1:5433\/cashless_test/);
    expect(message).not.toMatch(/secret/);
  });

  it('refuse une URL de plateforme sur une autre base du même serveur', () => {
    expect(() =>
      checkSeedTarget('development', OWNER, {
        DATABASE_URL_PLATFORM: 'postgres://p@127.0.0.1:5434/cashless_test',
      }),
    ).toThrow(/même base/);
  });

  it('refuse une URL illisible', () => {
    expect(() =>
      checkSeedTarget('development', OWNER, { DATABASE_URL_APP: 'pas une url' }),
    ).toThrow(/illisible/);
  });
});
