import { AnomalyDetail } from '@/features/anomalies/anomaly-detail';

export default async function AnomalyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ anomalyId: string }>;
  searchParams: Promise<{ eventId?: string | string[] }>;
}) {
  const { anomalyId } = await params;
  const { eventId } = await searchParams;
  return (
    <AnomalyDetail anomalyId={anomalyId} eventId={Array.isArray(eventId) ? eventId[0] : eventId} />
  );
}
