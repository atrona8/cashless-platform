import { CashTopupCorrectionsScreen } from '@/features/cash-topup-corrections/cash-topup-corrections-screen';

export default async function CashTopupCorrectionsPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <CashTopupCorrectionsScreen eventId={eventId} />;
}
