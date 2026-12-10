'use client';
// PLT-09 : compte SMS d'un prestataire, dans « Identité et SMS ». Le secret du fournisseur est un secret en
// écriture seule : jamais lu (la lecture n'en porte aucun), jamais réaffiché, jamais gardé après l'envoi.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorBanner } from '@/components/error-banner';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { messageForFailure } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { SMS_ACCOUNT_MESSAGES } from './messages';
import { SmsAccountForm } from './sms-account-form';
import { SmsAccountActions } from './sms-account-actions';

export type SmsAccount = Ok<'getOperatorSmsAccount'>;
interface OperatorRow {
  operator_id: string;
  legal_name: string;
}
const operatorOption = (o: OperatorRow): ComboboxOption => ({
  value: o.operator_id,
  label: `${o.legal_name} · ${o.operator_id.slice(0, 8)}`,
});

export function SmsAccountSection() {
  const { can } = useStaff();
  if (!can('getOperatorSmsAccount')) return null;
  return <Section />;
}

function Section() {
  const t = useT(SMS_ACCOUNT_MESSAGES);
  const tc = useCommonT();
  const [operatorId, setOperatorId] = useState<string | null>(null);
  const operators = useCursorList<OperatorRow>('listOperators', {}, { limit: 100 });
  const options = useOptionsFrom(operators.items, operatorOption);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <p className="text-sm text-ink2">{t('hint')}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Combobox
          id="sms-operator"
          label={t('operator')}
          placeholder={t('operator.placeholder')}
          emptyText={t('operator.empty')}
          options={options}
          value={operatorId}
          loading={operators.loading}
          error={
            operators.error
              ? operators.error instanceof ApiFailure
                ? messageForFailure(operators.error, tc)
                : t('operator.error')
              : null
          }
          onChange={setOperatorId}
        />
        {operatorId ? (
          <AccountPanel key={operatorId} operatorId={operatorId} />
        ) : (
          <p className="text-sm text-ink2">{t('operator.pick')}</p>
        )}
      </CardContent>
    </Card>
  );
}

function AccountPanel({ operatorId }: { operatorId: string }) {
  const t = useT(SMS_ACCOUNT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const queryKey = ['getOperatorSmsAccount', operatorId];
  const q = useQuery({
    queryKey,
    queryFn: () => bffGet<SmsAccount>('getOperatorSmsAccount', { operator_id: operatorId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const account = q.data;
  const onChanged = (next: SmsAccount): void => {
    queryClient.setQueryData(queryKey, next);
  };
  const reload = (): void => void queryClient.invalidateQueries({ queryKey });
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm">
        <span className="text-ink2">{t('state')} : </span>
        {!account.configured ? (
          <Badge>{t('state.unset')}</Badge>
        ) : account.active ? (
          <Badge tone="ok">{t('state.active')}</Badge>
        ) : (
          <Badge tone="warn">{t('state.inactive')}</Badge>
        )}
      </p>
      <SmsAccountForm
        key={`form:${account.updated_at ?? 'none'}`}
        operatorId={operatorId}
        account={account}
        onSaved={(next) => {
          onChanged(next);
          setSaved(true);
        }}
        onStart={() => setSaved(false)}
      />
      {saved ? <Banner tone="success">{t('saved')}</Banner> : null}
      <SmsAccountActions
        operatorId={operatorId}
        account={account}
        onChanged={onChanged}
        onTested={reload}
        formatDate={(iso) => formatDateTime(iso, undefined, locale)}
      />
    </div>
  );
}
