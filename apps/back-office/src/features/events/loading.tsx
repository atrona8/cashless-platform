'use client';
import { Spinner } from '@/components/ui/spinner';
import { useCommonT } from '@/lib/i18n';

export function Loading() {
  const t = useCommonT();
  return <Spinner aria-label={t('loading')} />;
}
