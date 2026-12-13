import { AudienceScreen } from '@/features/audience/audience-screen';

export default async function AudiencePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <AudienceScreen eventId={eventId} />;
}
