import { AnomaliesList } from '@/features/anomalies/anomalies-list';

export default async function AnomaliesPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string | string[] }>;
}) {
  const { eventId } = await searchParams;
  return <AnomaliesList eventId={Array.isArray(eventId) ? eventId[0] : eventId} />;
}
