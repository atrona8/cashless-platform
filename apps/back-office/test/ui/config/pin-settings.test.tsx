import fr from '@/features/config/messages.fr.json';
import en from '@/features/config/messages.en.json';
import es from '@/features/config/messages.es.json';
import it_ from '@/features/config/messages.it.json';
import pt from '@/features/config/messages.pt.json';
import { catalogEntry } from '@/features/config/settings-catalog';

// WP13 (T066) : les deux réglages du mode de PIN des vendeurs et de l'accès des caissiers se règlent à l'écran.
const LOCALES: Record<string, Record<string, string>> = { fr, en, es, it: it_, pt };
const VALUES: Record<string, string[]> = {
  vendor_pin_mode: ['GENERATED', 'SELF_CHOSEN'],
  cashier_access_method: ['IN_PERSON', 'SMS', 'EMAIL'],
};

describe('réglages vendor_pin_mode et cashier_access_method', () => {
  it.each(Object.keys(VALUES))('%s est dans la copie du catalogue', (key) => {
    expect(catalogEntry(key)).toBeDefined();
  });

  it.each(Object.keys(LOCALES))('libellé, aide et valeurs en %s', (loc) => {
    const m = LOCALES[loc]!;
    for (const [key, values] of Object.entries(VALUES)) {
      for (const k of [
        `setting.${key}.label`,
        `setting.${key}.help`,
        ...values.map((v) => `enum.${key}.${v}`),
      ]) {
        expect(typeof m[k]).toBe('string');
        expect(m[k]!.length).toBeGreaterThan(0);
      }
    }
  });
});
