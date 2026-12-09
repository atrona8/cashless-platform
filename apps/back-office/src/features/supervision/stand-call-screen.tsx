'use client';
// SUP-02 : un appel de stand. Prise en charge et clôture réservées au superviseur (`can('takeStandCall')`) ;
// les administrateurs de l'organisateur et du prestataire lisent seulement. Le texte du stand est rendu en texte.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { KeyValueList } from '@/components/ui/key-value';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { SUPERVISION_MESSAGES } from './messages';
import { CALLS_REFRESH_MS, type StandCall } from './stand-calls-card';

type CloseOutcome = components['schemas']['StandCallClose']['outcome'];
// Sans `CANCELLED_BY_STAND`, réservé au terminal.
const OUTCOMES: readonly CloseOutcome[] = [
  'RESOLVED',
  'CANCELLATION_REQUESTED',
  'REFERRED_TO_OPERATOR',
  'NO_ACTION',
];
const LINK =
  'inline-flex min-h-[44px] items-center rounded-r border border-line2 bg-surface px-4 text-[15px] text-ink hover:bg-sunk';

export function StandCallScreen({ callId }: { callId: string }) {
  return (
    <RequireOperation op="getStandCall">
      <Screen callId={callId} />
    </RequireOperation>
  );
}

function Screen({ callId }: { callId: string }) {
  const t = useT(SUPERVISION_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const qc = useQueryClient();
  const key = ['getStandCall', callId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => bffGet<StandCall>('getStandCall', { call_id: callId }),
    refetchInterval: (query) => (query.state.data?.status === 'CLOSED' ? false : CALLS_REFRESH_MS),
    refetchIntervalInBackground: false,
  });
  const call = q.data;
  const refresh = (fresh?: StandCall): void => {
    if (fresh) qc.setQueryData(key, fresh);
    void qc.invalidateQueries({ queryKey: ['listEventStandCalls'] });
  };
  return (
    <>
      <PageHeader
        title={t('call.title')}
        back={{ href: `/${locale}/supervision`, label: t('call.back') }}
      />
      {q.error ? (
        <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
      ) : call ? (
        <div className="space-y-4">
          <Card>
            <CardContent>
              <Details call={call} />
            </CardContent>
          </Card>
          {can('takeStandCall') ? (
            <Actions call={call} onChanged={refresh} />
          ) : (
            <Banner tone="info">{t('call.readonly')}</Banner>
          )}
          <div className="flex flex-wrap gap-3">
            {can('getDevice') ? (
              <Link className={LINK} href={`/${locale}/devices/${call.device_id}`}>
                {t('call.link.terminal')}
              </Link>
            ) : null}
            {can('listEventBlockedVendors') ? (
              <Link className={LINK} href={`/${locale}/supervision/blocked-vendors`}>
                {t('call.link.blocked')}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

function Details({ call }: { call: StandCall }) {
  const t = useT(SUPERVISION_MESSAGES);
  const items = [
    { label: t('call.field.stand'), value: call.pos_name },
    { label: t('call.field.terminal'), value: call.device_serial },
    { label: t('call.field.reason'), value: t(`call.reason.${call.reason}`) },
    { label: t('call.field.note'), value: call.note ?? t('call.noNote') },
    { label: t('call.field.created'), value: <DateTime iso={call.created_at} /> },
    {
      label: t('call.field.status'),
      value: (
        <Badge tone={call.status === 'OPEN' ? 'danger' : 'info'}>
          {t(`call.status.${call.status}`)}
        </Badge>
      ),
    },
  ];
  if (call.taken_at) {
    items.push(
      { label: t('call.field.takenBy'), value: call.taken_by_name ?? '' },
      { label: t('call.field.takenAt'), value: <DateTime iso={call.taken_at} /> },
    );
  }
  if (call.closed_at) {
    items.push({ label: t('call.field.closedAt'), value: <DateTime iso={call.closed_at} /> });
  }
  if (call.outcome) {
    items.push({ label: t('call.field.outcome'), value: t(`call.outcome.${call.outcome}`) });
  }
  return <KeyValueList items={items} />;
}

function Actions({ call, onChanged }: { call: StandCall; onChanged: (fresh?: StandCall) => void }) {
  const t = useT(SUPERVISION_MESSAGES);
  const tc = useCommonT();
  const tg = useT(COHERENCE_MESSAGES);
  const { profile } = useStaff();
  const [outcome, setOutcome] = useState<CloseOutcome | ''>('');
  const take = useWrite(
    (idempotencyKey) =>
      bffPost<StandCall>('takeStandCall', { call_id: call.call_id }, undefined, { idempotencyKey }),
    { onSuccess: (fresh) => onChanged(fresh) },
  );
  const close = useWrite(
    (idempotencyKey) =>
      bffPost<StandCall>(
        'closeStandCall',
        { call_id: call.call_id },
        { outcome },
        { idempotencyKey },
      ),
    { onSuccess: (fresh) => onChanged(fresh) },
  );
  const failureText = (f: ApiFailure, conflictKey: string): string =>
    f.status === 409 ? (f.detail ?? t(conflictKey)) : messageForFailure(f, tc);
  const onTake = async (): Promise<void> => {
    const done = await take.submit();
    if (!done) onChanged(); // conflit : relire l'appel pour voir qui l'a pris
  };

  if (call.status === 'OPEN') {
    return (
      <div>
        {take.state.failure && !take.state.needsReauth ? (
          <Banner tone="danger" className="mb-3">
            {failureText(take.state.failure, 'call.take.conflict')}
          </Banner>
        ) : null}
        {take.state.needsReauth ? <ReauthPrompt onReauthenticate={take.reauthenticate} /> : null}
        <Button className="min-h-[44px] text-[15px]" disabled={take.state.pending} onClick={onTake}>
          {take.state.pending ? t('call.taking') : t('call.take')}
        </Button>
      </div>
    );
  }
  if (call.status === 'TAKEN' && call.taken_by && call.taken_by !== profile.user_id) {
    // L'API ne laisse clore l'appel qu'à la personne qui l'a pris (409) : pas de formulaire pour une autre.
    return (
      <p className="text-sm text-ink2" role="status">
        {tg('call.takenByOther', { name: call.taken_by_name ?? call.taken_by.slice(0, 8) })}
      </p>
    );
  }
  if (call.status === 'TAKEN') {
    const id = `outcome-${call.call_id}`;
    return (
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (outcome) void close.submit();
        }}
      >
        <div className="max-w-sm">
          <Combobox
            id={id}
            label={t('call.close.label')}
            placeholder={t('call.close.choose')}
            options={OUTCOMES.map((o) => ({ value: o, label: t(`call.outcome.${o}`) }))}
            value={outcome || null}
            onChange={(v) => setOutcome((v ?? '') as CloseOutcome | '')}
            disabled={close.state.pending}
            emptyText={t('combo.empty')}
          />
        </div>
        {close.state.failure && !close.state.needsReauth ? (
          <Banner tone="danger">{failureText(close.state.failure, 'call.close.conflict')}</Banner>
        ) : null}
        {close.state.needsReauth ? <ReauthPrompt onReauthenticate={close.reauthenticate} /> : null}
        <Button
          type="submit"
          className="min-h-[44px] text-[15px]"
          disabled={!outcome || close.state.pending}
        >
          {close.state.pending ? t('call.close.sending') : t('call.close.button')}
        </Button>
      </form>
    );
  }
  return null;
}
