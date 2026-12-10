// La copie du catalogue (back-office) doit rester identique à celle de l'API, champ par champ.
import {
  resolvedKeys,
  type SettingDefinition,
} from '../../../../api/src/configuration/settings-catalog';
import {
  PRODUCTION_VALUES,
  SETTINGS_CATALOG,
  type CatalogEntry,
} from '@/features/config/settings-catalog';

const project = (d: SettingDefinition | CatalogEntry) => ({
  key: d.key,
  levels: [...d.levels],
  type: d.type,
  setBy: d.setBy,
  default: d.default,
  cappedBy: d.cappedBy,
});

describe('catalogue des réglages : copie et source', () => {
  const source = resolvedKeys();

  it('mêmes clés, dans le même ordre (ni ajout ni retrait)', () => {
    expect(SETTINGS_CATALOG.map((e) => e.key)).toEqual(source.map((d) => d.key));
  });

  it.each(source.map((d) => [d.key, d] as const))(
    '%s : niveaux, type, rôle, défaut, plafond',
    (key, d) => {
      const copy = SETTINGS_CATALOG.find((e) => e.key === key);
      expect(copy).toBeDefined();
      expect(project(copy!)).toEqual(project(d));
    },
  );

  it('valeurs admises en production : clés et valeurs du catalogue', () => {
    expect(Object.keys(PRODUCTION_VALUES)).toEqual(['customer_app_mode']);
    const def = source.find((d) => d.key === 'customer_app_mode')!;
    for (const v of PRODUCTION_VALUES.customer_app_mode!) {
      expect((def.type as unknown as { values: string[] }).values).toContain(v);
    }
    expect(PRODUCTION_VALUES.customer_app_mode).toEqual(['NONE']);
  });
});
