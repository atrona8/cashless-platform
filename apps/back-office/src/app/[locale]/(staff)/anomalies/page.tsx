import { AnomaliesList } from '@/features/anomalies/anomalies-list';
import { SuspenseTile } from '@/features/suspense-balance/suspense-tile';

export default async function AnomaliesPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string | string[] }>;
}) {
  const { eventId } = await searchParams;
  const id = Array.isArray(eventId) ? eventId[0] : eventId;
  // ORG-15 : tuile du compte d'attente de l'événement, sous l'en-tête de la liste.
  return <AnomaliesList eventId={id} extra={id ? <SuspenseTile eventId={id} /> : null} />;
}
