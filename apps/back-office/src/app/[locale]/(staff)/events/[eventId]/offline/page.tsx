import { OfflinePolicyScreen } from '@/features/offline-policy/offline-policy';

export default async function OfflinePolicyPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <OfflinePolicyScreen eventId={eventId} />;
}
