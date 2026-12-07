import fr from './messages.fr.json';
import en from './messages.en.json';
import type { Messages, TFunction } from '@/lib/i18n';

export const CLOSING_MESSAGES: Messages = { fr, en };

/** Libellé d'une valeur du contrat ; la valeur brute si le texte manque. */
export function enumLabel(t: TFunction, prefix: string, value: string): string {
  const key = `${prefix}.${value}`;
  const text = t(key);
  return text === key ? value : text;
}
