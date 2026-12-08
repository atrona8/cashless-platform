import { PointsOfSaleScreen } from '@/features/merchants/pos-screen';

export default async function PointsOfSalePage({
  params,
}: {
  params: Promise<{ eventId: string; participationId: string }>;
}) {
  const { eventId, participationId } = await params;
  return <PointsOfSaleScreen eventId={eventId} participationId={participationId} />;
}
