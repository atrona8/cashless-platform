'use client';
// Lien « Retour à l'événement » des écrans ouverts depuis un événement (Ventes, Anomalies, Terminaux, Commerçants) :
// demande du porteur du 10/12/2026, navigation plus évidente. Sans événement : aucun lien.
import { useCommonT, useLocale } from '@/lib/i18n';

export function useBackToEvent(
  eventId: string | undefined,
): { href: string; label: string } | undefined {
  const locale = useLocale();
  const tc = useCommonT();
  return eventId
    ? { href: `/${locale}/events/${encodeURIComponent(eventId)}`, label: tc('nav.backToEvent') }
    : undefined;
}
