import { notFound } from 'next/navigation';
import { ConfigLevel } from '@/features/config/config-level';
import { isUuid } from '@/features/config/levels';

export default async function ConfigOrganizerPage({
  params,
}: {
  params: Promise<{ level: string; organizerId: string }>;
}) {
  const { level, organizerId } = await params;
  if (level !== 'organizer' || !isUuid(organizerId)) notFound();
  return <ConfigLevel level="organizer" organizerId={organizerId} />;
}
