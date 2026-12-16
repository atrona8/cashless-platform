import fr from './messages.fr.json';
import en from './messages.en.json';
import es from './messages.es.json';
import it from './messages.it.json';
import pt from './messages.pt.json';
import type { Messages, TFunction } from '@/lib/i18n';

export const TAG_KEYS_MESSAGES: Messages = { fr, en, es, it, pt };

/** Clé de l'index de route : entier décimal sans zéro initial, de 0 à 65535 ; sinon `null` (aucune requête). */
export const KEY_INDEX_PATTERN = /^(0|[1-9][0-9]{0,4})$/;
export function parseKeyIndex(raw: string): number | null {
  if (!KEY_INDEX_PATTERN.test(raw)) return null;
  const n = Number(raw);
  return n <= 65535 ? n : null;
}

export function enumLabel(t: TFunction, prefix: string, value: string): string {
  const key = `${prefix}.${value}`;
  const text = t(key);
  return text === key ? value : text;
}
