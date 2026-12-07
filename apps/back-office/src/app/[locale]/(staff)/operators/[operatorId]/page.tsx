import { OperatorDetail } from '@/features/operators/operator-detail';

export default async function OperatorPage({
  params,
}: {
  params: Promise<{ operatorId: string }>;
}) {
  const { operatorId } = await params;
  return <OperatorDetail operatorId={operatorId} />;
}
