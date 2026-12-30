// Textes des notifications de clôture (mission 14m, WP07 ; COM-08, research R3 ; mission RS, WP17 :
// cinq langues) : fr, en,
// es, it et pt (langue du travail de livraison, sinon fr ; la base n'en connaît pas encore d'autre
// que fr), nom de l'événement, étape attendue, lien vers le back-office. Jamais de donnée de
// festivalier : la livraison n'en
// porte aucune. Le SMS tient en 160 caractères au plus (le nom de l'événement est tronqué avant le lien).
export type MessageLocale = 'fr' | 'en' | 'es' | 'it' | 'pt';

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
  es: {
    CLOSING: 'el cierre',
    RECONCILING: 'la conciliación',
    SETTLING: 'la liquidación',
    CLOSED: 'el cierre definitivo',
  },
  it: {
    CLOSING: 'la chiusura',
    RECONCILING: 'la riconciliazione',
    SETTLING: 'il regolamento',
    CLOSED: 'la chiusura definitiva',
  },
  pt: {
    CLOSING: 'o encerramento',
    RECONCILING: 'a reconciliação',
    SETTLING: 'a liquidação',
    CLOSED: 'o fecho definitivo',
  },
};

interface Words {
  reminder: string;
  escalation: string;
  subject: (nature: string, event: string) => string;
  line: (nature: string, event: string, step: string) => string;
  open: string;
  smsHead: (nature: string) => string;
  smsTail: (step: string) => string;
}

const WORDS: Record<MessageLocale, Words> = {
  fr: {
    reminder: 'Rappel',
    escalation: 'Escalade',
    subject: (n, e) => `Cashless : ${n.toLowerCase()} pour ${e}`,
    line: (n, e, s) => `${n} : l’événement « ${e} » attend ${s}.`,
    open: 'Ouvrir les notifications : ',
    smsHead: (n) => `Cashless ${n.toLowerCase()} : `,
    smsTail: (s) => ` attend ${s}.`,
  },
  en: {
    reminder: 'Reminder',
    escalation: 'Escalation',
    subject: (n, e) => `Cashless: ${n.toLowerCase()} for ${e}`,
    line: (n, e, s) => `${n}: the event “${e}” is waiting for ${s}.`,
    open: 'Open the notifications: ',
    smsHead: (n) => `Cashless ${n.toLowerCase()}: `,
    smsTail: (s) => ` waits for ${s}.`,
  },
  es: {
    reminder: 'Recordatorio',
    escalation: 'Escalada',
    subject: (n, e) => `Cashless: ${n.toLowerCase()} para ${e}`,
    line: (n, e, s) =>
      `${n}: el evento «${e}» está pendiente ${`de ${s}`.replace(/^de el /, 'del ')}.`,
    open: 'Abrir las notificaciones: ',
    smsHead: (n) => `Cashless ${n.toLowerCase()}: `,
    smsTail: (s) => ` espera ${s}.`,
  },
  it: {
    reminder: 'Promemoria',
    escalation: 'Sollecito urgente',
    subject: (n, e) => `Cashless: ${n.toLowerCase()} per ${e}`,
    line: (n, e, s) => `${n}: l’evento «${e}» è in attesa per ${s}.`,
    open: 'Apri le notifiche: ',
    smsHead: (n) => `Cashless ${n.toLowerCase()}: `,
    smsTail: (s) => ` attende ${s}.`,
  },
  pt: {
    reminder: 'Lembrete',
    escalation: 'Escalonamento',
    subject: (n, e) => `Cashless: ${n.toLowerCase()} para ${e}`,
    line: (n, e, s) => `${n}: o evento «${e}» aguarda ${s}.`,
    open: 'Abrir as notificações: ',
    smsHead: (n) => `Cashless ${n.toLowerCase()}: `,
    smsTail: (s) => ` aguarda ${s}.`,
  },
};

export const localeOf = (value: string): MessageLocale =>
  Object.hasOwn(WORDS, value) ? (value as MessageLocale) : 'fr';

/** Nom d'événement sans caractère de contrôle, replié sur une ligne. */
export const clean = (value: string): string =>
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
  const words = WORDS[locale];
  const nature = job.kind === 'CLOSING_ESCALATION' ? words.escalation : words.reminder;
  const link = base === null ? null : `${base}/${locale}/notifications`;
  const subject = words.subject(nature, event);
  const lines = [words.line(nature, event, step), ...(link ? [`${words.open}${link}`] : [])];
  // SMS : nom de l'événement tronqué pour que le tout tienne ; le lien saute s'il ne laisse pas 8 caractères au nom.
  const head = words.smsHead(nature);
  const tail = words.smsTail(step);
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
 * Variables du modèle WhatsApp (mission W) : nature du message, nom de l'événement, étape attendue
 * ; la langue est celle du
 * travail de livraison. Rien d'autre : ni prénom, ni lien, ni donnée de festivalier.
 */
export function whatsappParts(job: MessageSource): WhatsAppParts {
  const locale = localeOf(job.locale);
  const words = WORDS[locale];
  return {
    kindLabel: job.kind === 'CLOSING_ESCALATION' ? words.escalation : words.reminder,
    eventName: clean(job.event_name),
    stepLabel: STEP[locale][job.expected_step] ?? job.expected_step,
  };
}
