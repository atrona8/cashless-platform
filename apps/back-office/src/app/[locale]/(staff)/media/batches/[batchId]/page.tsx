import { BatchDetail } from '@/features/media-batches/batch-detail';

export default async function MediaBatchDetailPage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = await params;
  return <BatchDetail batchId={batchId} />;
}
