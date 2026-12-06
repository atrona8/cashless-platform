import { OrganizerDetail } from '@/features/organizers/organizer-detail';

export default async function OrganizerPage({
  params,
}: {
  params: Promise<{ organizerId: string }>;
}) {
  const { organizerId } = await params;
  return <OrganizerDetail organizerId={organizerId} />;
}
