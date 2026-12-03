'use client';
import { Button } from '@/components/ui/button';
import { useCommonT } from '@/lib/i18n';

export function LoadMore({
  hasMore,
  onLoadMore,
  loading,
}: {
  hasMore: boolean;
  onLoadMore: () => void;
  loading: boolean;
}) {
  const t = useCommonT();
  if (!hasMore) return null;
  return (
    <div className="mt-4 flex justify-center">
      <Button variant="secondary" onClick={onLoadMore} disabled={loading}>
        {loading ? t('loading') : t('actions.loadMore')}
      </Button>
    </div>
  );
}
