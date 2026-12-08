import { MerchantsScreen } from '@/features/merchants/merchants-screen';

export default async function MerchantsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <MerchantsScreen eventId={eventId} />;
}
