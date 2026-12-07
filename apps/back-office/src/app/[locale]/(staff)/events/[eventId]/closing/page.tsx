import { ClosingScreen } from '@/features/closing/closing-track';

export default async function ClosingPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <ClosingScreen eventId={eventId} />;
}
