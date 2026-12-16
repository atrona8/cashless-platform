'use client';
// ORG-07 : fiche du commerçant d'une participation, modifiable par qui l'API autorise (`updateMerchant`).
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { EditMerchantDialog } from './edit-merchant-dialog';
import { MERCHANT_MESSAGES } from './messages';

export function MerchantCard({
  operatorId,
  merchantId,
}: {
  operatorId: string;
  merchantId: string;
}) {
  const { can } = useStaff();
  return can('getMerchant') ? <Card1 operatorId={operatorId} merchantId={merchantId} /> : null;
}

function Card1({ operatorId, merchantId }: { operatorId: string; merchantId: string }) {
  const t = useT(MERCHANT_MESSAGES);
  const tc = useCommonT();
  const { can } = useStaff();
  const [editing, setEditing] = useState(false);
  const q = useQuery({
    queryKey: ['getMerchant', operatorId, merchantId],
    queryFn: () =>
      bffGet<Ok<'getMerchant'>>('getMerchant', {
        operator_id: operatorId,
        merchant_id: merchantId,
      }),
  });
  const m = q.data;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{t('merchant.card.title')}</CardTitle>
        {m && can('updateMerchant') ? (
          <Button type="button" variant="secondary" onClick={() => setEditing(true)}>
            {t('merchant.edit.open')}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {q.isPending ? (
          <p className="text-sm text-ink2">{tc('loading')}</p>
        ) : q.error ? (
          <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <KeyValueList
            items={[
              { label: t('f.legalName'), value: m!.legal_name },
              { label: t('f.country'), value: m!.country_code ?? t('none') },
              { label: t('f.taxId'), value: m!.tax_id ?? t('none') },
            ]}
          />
        )}
      </CardContent>
      {editing && m ? <EditMerchantDialog merchant={m} onClose={() => setEditing(false)} /> : null}
    </Card>
  );
}
