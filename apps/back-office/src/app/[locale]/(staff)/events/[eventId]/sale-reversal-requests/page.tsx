import { SaleReversalRequestsScreen } from '@/features/sale-reversal-requests/sale-reversal-requests-screen';

export default async function SaleReversalRequestsPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <SaleReversalRequestsScreen eventId={eventId} />;
}
