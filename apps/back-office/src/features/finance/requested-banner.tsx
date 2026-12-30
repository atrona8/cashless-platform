'use client';
// Demande à deux envoyée (perte, perte groupée, annulation) : rien n'est écrit avant l'approbation.
import Link from 'next/link';
import { Banner } from '@/components/ui/banner';
import { useLocale, useT } from '@/lib/i18n';
import { financeMessages } from './messages';

export function RequestedBanner({ approvalRequestId }: { approvalRequestId: string }) {
  const t = useT(financeMessages);
  const locale = useLocale();
  return (
    <Banner tone="gold" role="status">
      {t('loss.sent')}{' '}
      <Link className="underline" href={`/${locale}/approvals/${approvalRequestId}`}>
        {t('loss.approvalsLink')}
      </Link>
    </Banner>
  );
}
