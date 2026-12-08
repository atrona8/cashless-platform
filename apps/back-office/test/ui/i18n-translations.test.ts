// Cohérence des traductions : le français est la référence ; l'anglais est complet ; l'espagnol, l'italien et
// le portugais peuvent être partiels (repli sur le français) mais ne portent ni clé inconnue, ni variable
// `{x}` différente, ni texte vide.
import { translate, type Messages } from '@/lib/i18n';
import { isLocale, localeFromAcceptLanguage, toApiLocale } from '@/lib/i18n/locales';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { analyse, REQUIRED } = require('../../scripts/i18n-lib.cjs') as {
  analyse: () => {
    name: string;
    langs: Record<string, { missing: string[]; extra: string[]; badVars: string[]; empty: string[] }>;
  }[];
  REQUIRED: Set<string>;
};

describe('fichiers de traduction', () => {
  const bundles = analyse();
  it('trouve les lots de textes', () => expect(bundles.length).toBeGreaterThanOrEqual(11));
  for (const b of bundles) {
    for (const [lang, r] of Object.entries(b.langs)) {
      it(`${b.name} (${lang})`, () => {
        expect(r.extra).toEqual([]);
        expect(r.badVars).toEqual([]);
        expect(r.empty).toEqual([]);
        if (REQUIRED.has(lang)) expect(r.missing).toEqual([]);
      });
    }
  }
  it('le socle commun est traduit en es, it et pt', () => {
    for (const name of ['i18n/common', 'i18n/errors']) {
      const b = bundles.find((x) => x.name === name);
      for (const lang of ['es', 'it', 'pt']) expect(b?.langs[lang]?.missing).toEqual([]);
    }
  });
});

describe('langues', () => {
  it('reconnaît les cinq langues', () => {
    for (const l of ['fr', 'en', 'es', 'it', 'pt']) expect(isLocale(l)).toBe(true);
    expect(isLocale('de')).toBe(false);
  });
  it("lit l'en-tête Accept-Language", () => {
    expect(localeFromAcceptLanguage('pt-BR,pt;q=0.9,en;q=0.8')).toBe('pt');
    expect(localeFromAcceptLanguage('de-DE,it;q=0.8')).toBe('it');
    expect(localeFromAcceptLanguage('de')).toBe('fr');
    expect(localeFromAcceptLanguage(null)).toBe('fr');
  });
  it("l'API ne reçoit que fr ou en", () => {
    expect(toApiLocale('es')).toBe('fr');
    expect(toApiLocale('en')).toBe('en');
  });
  it('une clé absente retombe sur le français', () => {
    const m: Messages = { fr: { a: 'Bonjour {n}' }, en: { a: 'Hello {n}' }, es: {} };
    expect(translate(m, 'es', 'a', { n: 2 })).toBe('Bonjour 2');
    expect(translate(m, 'it', 'a')).toBe('Bonjour {n}');
    expect(translate(m, 'en', 'a', { n: 2 })).toBe('Hello 2');
  });
});
