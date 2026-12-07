import { TagKeyDetail } from '@/features/tag-keys/tag-key-detail';

export default async function TagKeyPage({ params }: { params: Promise<{ keyIndex: string }> }) {
  const { keyIndex } = await params;
  return <TagKeyDetail keyIndex={keyIndex} />;
}
