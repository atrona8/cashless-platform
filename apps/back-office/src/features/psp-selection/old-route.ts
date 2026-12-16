/** Onglet des réglages de l'événement qui porte le choix des moyens de paiement (ORG-20). */
export const PSP_TAB = 'app';

/** Adresse qui remplace `events/<événement>/psp` (ancien BO-16) ; l'événement est gardé. */
export function eventPspReplacement(locale: string, eventId: string): string {
  return `/${locale}/events/${encodeURIComponent(eventId)}/settings?onglet=${PSP_TAB}`;
}
