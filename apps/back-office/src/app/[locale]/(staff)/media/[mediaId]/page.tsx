import { MediaDetail } from '@/features/media/media-detail';

export default async function MediaDetailPage({
  params,
}: {
  params: Promise<{ mediaId: string }>;
}) {
  const { mediaId } = await params;
  return <MediaDetail mediaId={mediaId} />;
}
