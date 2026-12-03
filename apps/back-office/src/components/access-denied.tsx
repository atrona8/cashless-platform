'use client';
import { Banner } from '@/components/ui/banner';
import { useCommonT } from '@/lib/i18n';

export function AccessDenied() {
  const t = useCommonT();
  return <Banner tone="warn">{t('accessDenied')}</Banner>;
}
