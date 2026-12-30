// Textes destinés au festivalier après la correction ou l'annulation d'une recharge en espèces
// (mission RE, WP06 ; ADR-475, ADR-476) : SMS, variables du modèle WhatsApp, ligne de la liste de
// l'application, alerte du téléphone. Cinq langues ; français tant que la langue est inconnue
// (OP-N455). Jamais de solde, de nom ni de lien ; l'alerte ne porte ni montant ni événement.
// Fonctions pures, sans accès à la base : lues aussi par `customer-app`.
import { clean, localeOf, SMS_MAX_LENGTH, truncate, type MessageLocale } from './messages';

export interface CorrectionMessageSource {
  event_name: string;
  old_amount: bigint | string | number;
  /** `null` : recharge annulée. */
  new_amount: bigint | string | number | null;
  currency: string;
  /** Décimales de la devise (`currency_exponent`). */
  minor_units: number;
  locale: string;
}

const GROUP: Record<MessageLocale, string> = { fr: ' ', en: ',', es: '.', it: '.', pt: ' ' };
const DECIMAL: Record<MessageLocale, string> = { fr: ',', en: '.', es: ',', it: ',', pt: ',' };

/** Montant en unités mineures, écrit avec la devise, en arithmétique entière seulement. */
export function formatAmount(
  amount: bigint | string | number,
  currency: string,
  minorUnits: number,
  locale: MessageLocale,
): string {
  const scale = 10n ** BigInt(minorUnits);
  const value = BigInt(amount);
  const whole = (value / scale).toString().replace(/\B(?=(\d{3})+(?!\d))/g, GROUP[locale]);
  const fraction =
    minorUnits === 0
      ? ''
      : `${DECIMAL[locale]}${(value % scale).toString().padStart(minorUnits, '0')}`;
  const unit = currency.trim() === 'XOF' ? 'FCFA' : currency.trim();
  return `${whole}${fraction} ${unit}`;
}

interface Words {
  title: { corrected: string; cancelled: string };
  /** Fin de la phrase « votre recharge de X a été … ». */
  outcome: { corrected: (amount: string) => string; cancelled: string };
  /** Début de phrase jusqu'au montant ancien. */
  lead: (event: string, old: string) => string;
  alert: { title: string; body: string };
}

const WORDS: Record<MessageLocale, Words> = {
  fr: {
    title: { corrected: 'Recharge corrigée', cancelled: 'Recharge annulée' },
    outcome: { corrected: (a) => `corrigée à ${a}`, cancelled: 'annulée' },
    lead: (e, old) => `${e} : votre recharge en espèces de ${old} a été`,
    alert: { title: 'Cashless', body: 'Du nouveau sur votre compte. Ouvrez l’application.' },
  },
  en: {
    title: { corrected: 'Top-up corrected', cancelled: 'Top-up cancelled' },
    outcome: { corrected: (a) => `corrected to ${a}`, cancelled: 'cancelled' },
    lead: (e, old) => `${e}: your cash top-up of ${old} has been`,
    alert: { title: 'Cashless', body: 'There is something new on your account. Open the app.' },
  },
  es: {
    title: { corrected: 'Recarga corregida', cancelled: 'Recarga anulada' },
    outcome: { corrected: (a) => `corregida a ${a}`, cancelled: 'anulada' },
    lead: (e, old) => `${e}: su recarga en efectivo de ${old} ha sido`,
    alert: { title: 'Cashless', body: 'Hay novedades en su cuenta. Abra la aplicación.' },
  },
  it: {
    title: { corrected: 'Ricarica corretta', cancelled: 'Ricarica annullata' },
    outcome: { corrected: (a) => `corretta a ${a}`, cancelled: 'annullata' },
    lead: (e, old) => `${e}: la sua ricarica in contanti di ${old} è stata`,
    alert: { title: 'Cashless', body: 'Ci sono novità sul suo conto. Apra l’applicazione.' },
  },
  pt: {
    title: { corrected: 'Carregamento corrigido', cancelled: 'Carregamento anulado' },
    outcome: { corrected: (a) => `corrigido para ${a}`, cancelled: 'anulado' },
    lead: (e, old) => `${e}: o seu carregamento em dinheiro de ${old} foi`,
    alert: { title: 'Cashless', body: 'Há novidades na sua conta. Abra a aplicação.' },
  },
};

function parts(source: CorrectionMessageSource) {
  const locale = localeOf(source.locale);
  const words = WORDS[locale];
  const amount = (value: bigint | string | number) =>
    formatAmount(value, source.currency, source.minor_units, locale);
  return {
    locale,
    words,
    cancelled: source.new_amount === null,
    oldAmount: amount(source.old_amount),
    outcome:
      source.new_amount === null
        ? words.outcome.cancelled
        : words.outcome.corrected(amount(source.new_amount)),
    event: clean(source.event_name),
  };
}

/** Titre et texte de la ligne de la liste de l'application. */
export function correctionNotice(source: CorrectionMessageSource): { title: string; body: string } {
  const p = parts(source);
  return {
    title: p.cancelled ? p.words.title.cancelled : p.words.title.corrected,
    body: `${p.words.lead(p.event, p.oldAmount)} ${p.outcome}.`,
  };
}

/** SMS de 160 caractères au plus : le nom de l'événement est tronqué avant tout montant. */
export function correctionSms(source: CorrectionMessageSource): string {
  const p = parts(source);
  const text = (event: string) => `Cashless. ${p.words.lead(event, p.oldAmount)} ${p.outcome}.`;
  const room = SMS_MAX_LENGTH - [...text('')].length;
  return truncate(text(truncate(p.event, Math.max(1, room))), SMS_MAX_LENGTH);
}

/** Variables du modèle WhatsApp : événement, ancien montant, issue. */
export function correctionTemplateParts(source: CorrectionMessageSource): {
  eventName: string;
  oldAmount: string;
  outcome: string;
} {
  const p = parts(source);
  return { eventName: p.event, oldAmount: p.oldAmount, outcome: p.outcome };
}

/** Langue de la liste : celle préférée de `Accept-Language` parmi les cinq, sinon le français. */
export function localeFromHeader(header: string | undefined): MessageLocale {
  const ranked = (header ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const weight = q ? Number.parseFloat(q.slice(2)) : 1;
      return {
        lang: tag.trim().toLowerCase().split('-')[0]!,
        weight: Number.isNaN(weight) ? 0 : weight,
      };
    })
    .filter((entry) => entry.weight > 0)
    .sort((a, b) => b.weight - a.weight);
  const chosen = ranked.find((entry) => Object.hasOwn(WORDS, entry.lang));
  return (chosen?.lang as MessageLocale | undefined) ?? 'fr';
}

/** Alerte du téléphone : texte général, elle passe par un tiers (ADR-476). */
export function pushAlert(locale: string): { title: string; body: string } {
  return { ...WORDS[localeOf(locale)].alert };
}
