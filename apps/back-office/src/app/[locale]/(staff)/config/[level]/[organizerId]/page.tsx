import { notFound, permanentRedirect } from 'next/navigation';
import { replacementOf } from '@/features/config/old-routes';

// Ancien BO-08 : le niveau `organizer` d'un organisateur ; redirection permanente, l'organisateur est gardé.
export default async function ConfigOrganizerPage({
  params,
}: {
  params: Promise<{ locale: string; level: string; organizerId: string }>;
}) {
  const { locale, level, organizerId } = await params;
  const to = replacementOf(locale, level, organizerId);
  if (to === null) notFound();
  permanentRedirect(to);
}
