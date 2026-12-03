import { SalesList } from '@/features/sales/sales-list';

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string | string[] }>;
}) {
  const { eventId } = await searchParams;
  return <SalesList eventId={Array.isArray(eventId) ? eventId[0] : eventId} />;
}
