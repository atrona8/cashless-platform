import { PspList } from '@/features/psp/psp-list';

export default async function PspOrganizerPage({
  params,
}: {
  params: Promise<{ organizerId: string }>;
}) {
  const { organizerId } = await params;
  return <PspList organizerId={organizerId} />;
}
