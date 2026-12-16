import fr from './messages.fr.json';
import en from './messages.en.json';
import es from './messages.es.json';
import it from './messages.it.json';
import pt from './messages.pt.json';
import type { Messages, TFunction } from '@/lib/i18n';

export const BATCH_MESSAGES: Messages = { fr, en, es, it, pt };

/** Libellé d'une valeur énumérée ; à défaut de traduction, la valeur brute. */
export function enumLabel(t: TFunction, prefix: string, value: string): string {
  const key = `${prefix}.${value}`;
  const text = t(key);
  return text === key ? value : text;
}
