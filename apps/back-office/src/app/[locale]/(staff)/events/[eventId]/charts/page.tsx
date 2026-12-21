import { EventChartsScreen } from '@/features/event-charts/event-charts-screen';

export default async function EventChartsPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <EventChartsScreen eventId={eventId} />;
}
