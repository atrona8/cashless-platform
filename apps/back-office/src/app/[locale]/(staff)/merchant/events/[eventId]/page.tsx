import { MerchantDashboard } from '@/features/merchant-space/merchant-dashboard';

export default async function MerchantEventPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <MerchantDashboard eventId={eventId} />;
}
