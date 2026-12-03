import { SaleDetail } from '@/features/sales/sale-detail';

export default async function SalePage({ params }: { params: Promise<{ transactionId: string }> }) {
  const { transactionId } = await params;
  return <SaleDetail transactionId={transactionId} />;
}
