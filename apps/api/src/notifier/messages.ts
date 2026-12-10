// Textes des notifications de clôture (mission 14m, WP07 ; COM-08, research R3) : fr et en (langue de la personne, sinon
// fr), nom de l'événement, étape attendue, lien vers le back-office. Jamais de donnée de festivalier : la livraison n'en
// porte aucune. Le SMS tient en 160 caractères au plus (le nom de l'événement est tronqué avant le lien).
export type MessageLocale = 'fr' | 'en';

export interface MessageSource {
  event_name: string;
  expected_step: string;
  kind: string;
  reminder_no: number;
  locale: string;
}

export interface BuiltMessage {
  subject: string;
  text: string;
  sms: string;
}

export const SMS_MAX_LENGTH = 160;

const STEP: Record<MessageLocale, Record<string, string>> = {
  fr: {
    CLOSING: 'la clôture',
    RECONCILING: 'le rapprochement',
    SETTLING: 'le règlement',
    CLOSED: 'la fermeture',
  },
  en: {
    CLOSING: 'closing',
    RECONCILING: 'reconciliation',
    SETTLING: 'settlement',
    CLOSED: 'closed',
  },
};

export const localeOf = (value: string): MessageLocale => (value === 'en' ? 'en' : 'fr');

/** Nom d'événement sans caractère de contrôle, replié sur une ligne. */
const clean = (value: string): string =>
  // eslint-disable-next-line no-control-regex
  value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim();

/** Tronque à `max` caractères (points de code), « … » en fin si coupé. */
export function truncate(value: string, max: number): string {
  const chars = [...value];
  if (chars.length <= max) return value;
  return `${chars.slice(0, Math.max(0, max - 1)).join('')}…`;
}

/** Adresse du back-office pour le lien : https (http seulement hors production et vers la machine locale). */
export function backOfficeBase(raw: string | undefined, production: boolean): string | null {
  if (raw === undefined || raw === '') return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('NOTIFIER_BACKOFFICE_URL : adresse https attendue');
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local && !production))
    throw new Error('NOTIFIER_BACKOFFICE_URL : adresse https attendue');
  if (url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '')
    throw new Error('NOTIFIER_BACKOFFICE_URL : adresse sans identifiant, requête ni fragment');
  return url.origin;
}

export function buildMessage(job: MessageSource, base: string | null): BuiltMessage {
  const locale = localeOf(job.locale);
  const step = STEP[locale][job.expected_step] ?? job.expected_step;
  const event = clean(job.event_name);
  const escalation = job.kind === 'CLOSING_ESCALATION';
  const link = base === null ? null : `${base}/${locale}/notifications`;
  const fr = locale === 'fr';
  const subject = fr
    ? `Cashless : ${escalation ? 'escalade' : 'rappel'} pour ${event}`
    : `Cashless: ${escalation ? 'escalation' : 'reminder'} for ${event}`;
  const lines = fr
    ? [
        `${escalation ? 'Escalade' : 'Rappel'} : l’événement « ${event} » attend ${step}.`,
        ...(link ? [`Ouvrir les notifications : ${link}`] : []),
      ]
    : [
        `${escalation ? 'Escalation' : 'Reminder'}: the event “${event}” is waiting for ${step}.`,
        ...(link ? [`Open the notifications: ${link}`] : []),
      ];
  // SMS : nom de l'événement tronqué pour que le tout tienne ; le lien saute s'il ne laisse pas 8 caractères au nom.
  const head = fr
    ? `Cashless ${escalation ? 'escalade' : 'rappel'} : `
    : `Cashless ${escalation ? 'escalation' : 'reminder'}: `;
  const tail = fr ? ` attend ${step}.` : ` waits for ${step}.`;
  const withLink = link === null ? '' : ` ${link}`;
  const budget = (extra: string): number =>
    SMS_MAX_LENGTH - [...head].length - [...tail].length - [...extra].length;
  const extra = link !== null && budget(withLink) >= 8 ? withLink : '';
  const sms = `${head}${truncate(event, Math.max(1, budget(extra)))}${tail}${extra}`;
  return { subject, text: lines.join('\n\n'), sms: truncate(sms, SMS_MAX_LENGTH) };
}

export interface WhatsAppParts {
  kindLabel: string;
  eventName: string;
  stepLabel: string;
}

/**
 * Variables du modèle WhatsApp (mission W) : nature du message, nom de l'événement, étape attendue ; la langue est celle de
 * la personne (fr, sinon en). Rien d'autre : ni prénom, ni lien, ni donnée de festivalier.
 */
export function whatsappParts(job: MessageSource): WhatsAppParts {
  const locale = localeOf(job.locale);
  const escalation = job.kind === 'CLOSING_ESCALATION';
  const fr = locale === 'fr';
  return {
    kindLabel: fr ? (escalation ? 'Escalade' : 'Rappel') : escalation ? 'Escalation' : 'Reminder',
    eventName: clean(job.event_name),
    stepLabel: STEP[locale][job.expected_step] ?? job.expected_step,
  };
}
