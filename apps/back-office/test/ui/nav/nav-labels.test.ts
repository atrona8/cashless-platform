import { NAV_LABEL_KEYS } from '@/lib/nav/nav-model';
import { SCREEN_MAP } from '@/lib/nav/screen-map';
import { LOCALES } from '@/lib/i18n/locales';
import fr from '@/i18n/common.fr.json';
import en from '@/i18n/common.en.json';
import es from '@/i18n/common.es.json';
import it_ from '@/i18n/common.it.json';
import pt from '@/i18n/common.pt.json';

const DICT: Record<string, Record<string, string>> = { fr, en, es, it: it_, pt };

describe('libellés du menu : une clé par entrée, dans les cinq langues', () => {
  const entries = SCREEN_MAP.filter((e) => e.nav !== null);

  it.each([...LOCALES])('%s : chaque entrée de barre a un libellé', (l) => {
    const missing = entries
      .map((e) => NAV_LABEL_KEYS[e.id] ?? `nav.${e.id}`)
      .filter((k) => !DICT[l]![k] || DICT[l]![k]!.trim() === '');
    expect(missing).toEqual([]);
  });

  it('chaque entrée a aussi sa clé nav.<id> (même quand un ancien libellé est conservé)', () => {
    for (const l of LOCALES) {
      for (const e of entries) expect(DICT[l]![`nav.${e.id}`]).toBeTruthy();
    }
  });
});
