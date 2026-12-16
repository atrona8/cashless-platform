import { PspTopupDetail } from '@/features/topups-psp/psp-topup-detail';

export default async function PspTopupPage({ params }: { params: Promise<{ topupId: string }> }) {
  const { topupId } = await params;
  return <PspTopupDetail topupId={topupId} />;
}
