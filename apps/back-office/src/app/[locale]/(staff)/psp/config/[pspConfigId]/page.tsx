import { PspDetail } from '@/features/psp/psp-detail';

export default async function PspConfigPage({
  params,
}: {
  params: Promise<{ pspConfigId: string }>;
}) {
  const { pspConfigId } = await params;
  return <PspDetail pspConfigId={pspConfigId} />;
}
