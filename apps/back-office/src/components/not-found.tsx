'use client';
import { Banner } from '@/components/ui/banner';
import { useCommonT } from '@/lib/i18n';

export function NotFound() {
  const t = useCommonT();
  return <Banner tone="info">{t('notFound')}</Banner>;
}
