// Contrôles de fin de la mission 14k (T083) : les cinq langues sont complètes pour tous les lots de textes,
// indépendamment de la dette de traduction, et la carte des écrans ne compte plus aucun écran de la mission « manquant ».
import { SCREEN_MAP } from '@/lib/nav/screen-map';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { analyse } = require('../../scripts/i18n-lib.cjs') as { analyse: () => Bundle[] };
interface Bundle {
  name: string;
  langs: Record<string, { missing: string[]; extra: string[]; badVars: string[]; empty: string[] }>;
}

/** Problèmes « lot (langue) : nature clé » de tous les lots, dans toutes les langues. */
export function problems(bundles: Bundle[]): string[] {
  return bundles.flatMap((b) =>
    Object.entries(b.langs).flatMap(([lang, r]) =>
      (['missing', 'extra', 'badVars', 'empty'] as const).flatMap((kind) =>
        r[kind].map((k) => `${b.name} (${lang}) : ${kind} ${k}`),
      ),
    ),
  );
}

const MISSION_SCREENS = [
  'PLT-10',
  'PLT-11',
  'OPE-13',
  'OPE-15',
  'OPE-16',
  'OPE-17',
  'ORG-21',
  'ORG-22',
  'ORG-23',
  'SUP-10',
  // 14m (WP16)
  'SUP-08',
  'OPE-14',
  'COM-08',
  'PLT-01',
  'PLT-09',
  'COM-06',
  'ORG-15',
  'MCH-06',
  'MCH-07',
  'MCH-08',
];

describe('langues strictes (fr, en, es, it, pt)', () => {
  it('aucune clé manquante, en trop, vide ou à variables différentes, pour aucun lot', () => {
    const bundles = analyse();
    expect(bundles.length).toBeGreaterThanOrEqual(11);
    expect(problems(bundles)).toEqual([]);
  });

  it('sensibilité : une clé manquante est signalée', () => {
    const lang = (missing: string[]) => ({ missing, extra: [], badVars: [], empty: [] });
    const b: Bundle = { name: 'x', langs: { en: lang([]), pt: lang(['a']) } };
    expect(problems([b])).toEqual(['x (pt) : missing a']);
  });
});

describe('carte des écrans de la mission', () => {
  it('aucun des dix écrans n’est classé manquant, tous sont servis', () => {
    for (const id of MISSION_SCREENS) {
      const e = SCREEN_MAP.find((x) => x.id === id);
      expect(e).toBeDefined();
      expect(e!.classement).toBe('servi');
    }
  });
});
