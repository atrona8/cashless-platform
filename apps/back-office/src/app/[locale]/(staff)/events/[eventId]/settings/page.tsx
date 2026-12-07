import { EventSettings } from '@/features/event-settings/event-settings';

export default async function EventSettingsPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <EventSettings eventId={eventId} />;
}
