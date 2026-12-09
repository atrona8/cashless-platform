import { PspSelection } from '@/features/psp-selection/psp-selection';

export default async function EventPspPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <PspSelection eventId={eventId} />;
}
