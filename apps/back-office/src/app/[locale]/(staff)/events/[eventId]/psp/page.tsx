import { permanentRedirect } from 'next/navigation';
import { eventPspReplacement } from '@/features/psp-selection/old-route';

// Ancien BO-16 : le choix des moyens de paiement est l'onglet « App festivalier » des réglages (ORG-20).
export default async function EventPspPage({
  params,
}: {
  params: Promise<{ locale: string; eventId: string }>;
}) {
  const { locale, eventId } = await params;
  permanentRedirect(eventPspReplacement(locale, eventId));
}
