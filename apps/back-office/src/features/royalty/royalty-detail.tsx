'use client';
// PLT-07 : détail d'une ligne de redevance (`getRoyaltyLine`), en panneau. Lecture seule. Le lien « Justificatif » du
// versement n'existe pas ici : `getOperatorPayoutJustification` rend `403` au `PLATFORM_ADMIN` (OP-N237, A10).
import { useQuery } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { DateTime } from '@/components/date-time';
import { Money } from '@/components/money';
import { Badge } from '@/components/ui/badge';
import { KeyValueList } from '@/components/ui/key-value';
import { SidePanel } from '@/components/ui/side-panel';
import { bffGet } from '@/lib/api/bff-client';
import { formatDate } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import type { RoyaltyLine } from './royalty-dialogs';
import { royaltyMessages } from './messages';

export function RoyaltyDetailPanel({ lineId, onClose }: { lineId: string; onClose: () => void }) {
  const t = useT(royaltyMessages);
  const tc = useCommonT();
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['getRoyaltyLine', lineId],
    queryFn: () => bffGet<RoyaltyLine>('getRoyaltyLine', { line_id: lineId }),
  });
  const l = q.data;
  const dash = '—';
  return (
    <SidePanel title={t('detail.title')} open onClose={onClose} width="lg">
      {q.isError ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {l ? (
        <KeyValueList
          items={[
            { label: t('col.operator'), value: l.operator_name },
            { label: t('col.event'), value: l.event_name },
            { label: t('col.currency'), value: l.currency },
            { label: t('col.ttc'), value: <Money minor={l.amount_ttc} currency={l.currency} /> },
            { label: t('detail.ht'), value: <Money minor={l.amount_ht} currency={l.currency} /> },
            { label: t('detail.tax'), value: <Money minor={l.amount_tax} currency={l.currency} /> },
            { label: t('col.status'), value: <Badge tone="neutral">{t(`tab.${l.status}`)}</Badge> },
            {
              label: t('detail.deadline'),
              value: l.contest_deadline ? <DateTime iso={l.contest_deadline} long /> : dash,
            },
            { label: t('detail.blockReason'), value: l.block_reason ?? dash },
            { label: t('detail.contestReason'), value: l.contest_reason ?? dash },
            { label: t('detail.validationNote'), value: l.validation_note ?? dash },
            {
              label: t('detail.paid'),
              value: l.paid_on
                ? `${formatDate(l.paid_on, 'UTC', locale)} · ${l.payment_reference ?? dash}`
                : dash,
            },
            { label: t('detail.created'), value: <DateTime iso={l.created_at} long /> },
            { label: t('detail.updated'), value: <DateTime iso={l.updated_at} long /> },
          ]}
        />
      ) : null}
    </SidePanel>
  );
}
