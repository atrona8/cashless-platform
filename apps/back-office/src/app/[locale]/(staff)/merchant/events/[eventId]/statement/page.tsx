import { MerchantStatement } from '@/features/merchant-space/merchant-statement';

export default async function MerchantStatementPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <MerchantStatement eventId={eventId} />;
}
