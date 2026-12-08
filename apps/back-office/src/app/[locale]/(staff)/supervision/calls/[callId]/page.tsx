import { StandCallScreen } from '@/features/supervision/stand-call-screen';

export default async function StandCallPage({ params }: { params: Promise<{ callId: string }> }) {
  const { callId } = await params;
  return <StandCallScreen callId={callId} />;
}
