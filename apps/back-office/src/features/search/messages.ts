import fr from './messages.fr.json';
import en from './messages.en.json';
import type { Messages, TFunction } from '@/lib/i18n';

export const SEARCH_MESSAGES: Messages = { fr, en };

/** Libellé traduit d'une valeur d'énumération ; la valeur brute si la clé manque. */
export function enumLabel(t: TFunction, prefix: string, value: string): string {
  const key = `${prefix}.${value}`;
  const text = t(key);
  return text === key ? value : text;
}
