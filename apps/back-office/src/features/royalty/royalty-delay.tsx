'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { components } from '@cashless/contracts';
import { ErrorBanner } from '@/components/error-banner';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { useOptionsFrom } from '@/components/ui/use-options';
import { Label } from '@/components/ui/label';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { formatDate, isDate } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { royaltyMessages } from './messages';

type Operator = components['schemas']['Operator'];
type Delay = components['schemas']['RoyaltyContestDelay'];

const operatorOption = (o: Operator) => ({ value: o.operator_id, label: o.legal_name });

/** Délai de contestation d'un prestataire (valeur provisoire tant qu'elle n'est pas confirmée). */
export function ContestDelayCard() {
  const t = useT(royaltyMessages);
  const operators = useCursorList<Operator>('listOperators', {});
  const [operatorId, setOperatorId] = useState('');
  const operatorOptions = useOptionsFrom(operators.items, operatorOption);
  return (
    <Card className="mt-8">
      <CardHeader>
        <CardTitle>{t('delay.title')}</CardTitle>
      </CardHeader>
      <div className="space-y-3 p-4">
        {operators.error ? (
          <ErrorBanner error={operators.error} onRetry={operators.reload} />
        ) : null}
        <div className="max-w-sm space-y-1">
          <Combobox
            id="royalty-delay-operator"
            label={t('delay.operator')}
            placeholder={t('delay.pick')}
            options={operatorOptions}
            value={operatorId || null}
            onChange={(v) => setOperatorId(v ?? '')}
            loading={operators.loading}
            emptyText={t('combo.empty')}
          />
        </div>
        {operatorId ? <DelayForm key={operatorId} operatorId={operatorId} /> : null}
      </div>
    </Card>
  );
}

function DelayForm({ operatorId }: { operatorId: string }) {
  const t = useT(royaltyMessages);
  const tc = useCommonT();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['getRoyaltyContestDelay', operatorId],
    queryFn: () => bffGet<Delay>('getRoyaltyContestDelay', { operator_id: operatorId }),
  });
  const [text, setText] = useState('');
  const { can } = useStaff();
  const canSet = can('setRoyaltyContestDelay');
  const [saved, setSaved] = useState(false);
  const days = Number(text);
  const valid = /^\d+$/.test(text) && days >= 1 && days <= 90;
  const { state, submit, reauthenticate } = useWrite(
    (key) =>
      bffPost<Delay>(
        'setRoyaltyContestDelay',
        { operator_id: operatorId },
        { days },
        {
          idempotencyKey: key,
        },
      ),
    {
      onSuccess: (delay) => {
        queryClient.setQueryData(['getRoyaltyContestDelay', operatorId], delay);
        setSaved(true);
      },
    },
  );
  const { pending, failure, needsReauth } = state;
  if (query.error) return <ErrorBanner error={query.error} onRetry={() => void query.refetch()} />;
  const delay = query.data;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        if (canSet && !pending && valid) void submit();
      }}
    >
      {delay ? (
        <p className="text-sm text-ink">
          {t('delay.value', { days: delay.days })}{' '}
          <Badge tone={delay.provisional ? 'warn' : 'ok'}>
            {t(delay.provisional ? 'delay.provisional' : 'delay.confirmed')}
          </Badge>
          {delay.provisional && delay.confirm_by
            ? ` · ${
                // L'API rend aujourd'hui « porteur du projet » (qui confirme) et non une date : écart au contrat.
                isDate(delay.confirm_by)
                  ? t('delay.confirmBy', { date: formatDate(delay.confirm_by, 'UTC', locale) })
                  : t('delay.confirmByWho', { who: delay.confirm_by })
              }`
            : ''}
        </p>
      ) : null}
      {canSet ? (
        <div className="max-w-[200px] space-y-1">
          <Label htmlFor="royalty-delay-days">{t('delay.days')}</Label>
          <Input
            id="royalty-delay-days"
            inputMode="numeric"
            value={text}
            maxLength={2}
            disabled={pending}
            aria-invalid={text !== '' && !valid}
            onChange={(e) => setText(e.target.value)}
          />
          {text !== '' && !valid ? (
            <p role="alert" className="text-xs text-red">
              {t('delay.invalid')}
            </p>
          ) : null}
        </div>
      ) : null}
      {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
      {failure && !needsReauth ? (
        <Banner tone="danger">{messageForFailure(failure, tc)}</Banner>
      ) : null}
      {saved ? (
        <p role="status" className="text-sm text-ink2">
          {t('delay.saved')}
        </p>
      ) : null}
      {canSet ? (
        <Button type="submit" disabled={pending || !valid}>
          {pending ? t('delay.sending') : t('delay.save')}
        </Button>
      ) : null}
    </form>
  );
}
