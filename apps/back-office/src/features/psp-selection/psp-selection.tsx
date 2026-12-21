'use client';
// Choix de la configuration de paiement par moyen pour un événement (`getEventPspSelections`,
// `setEventPspSelection`). Aucune configuration modifiée : seul le choix change. Hors LIVE : 200, écrit ; pendant
// LIVE : 202, demande à deux personnes, jamais présentée comme faite. Le titulaire, le moyen et l'organisateur
// sont jugés par l'API (422 affiché). Aucun secret ici, pas même sa référence.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { ErrorBanner } from '@/components/error-banner';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT, type TFunction } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { PSP_SELECTION_MESSAGES } from './messages';

export const METHODS = ['WAVE', 'ORANGE_MONEY', 'CARD'] as const;
type Method = (typeof METHODS)[number];
const GET_SELECTIONS = 'getEventPspSelections';
const SET_SELECTION = 'setEventPspSelection';
type Config = Ok<'listPspConfigurations'>['data'][number];
type Selection = Ok<'getEventPspSelections'>['data'][number];
type Outcome = { kind: 'applied' } | { kind: 'pending'; approvalRequestId: string };

/**
 * `embedded` : bloc de l'onglet « App festivalier » des réglages (ORG-20, ancien BO-16) ; sans droit de lecture,
 * le bloc est omis. Hors de ce cas, page entière.
 */
export function PspSelection({
  eventId,
  embedded = false,
}: {
  eventId: string;
  embedded?: boolean;
}) {
  const { can } = useStaff();
  if (embedded && !can(GET_SELECTIONS)) return null;
  return (
    <RequireOperation op="getEventPspSelections">
      <Body eventId={eventId} embedded={embedded} />
    </RequireOperation>
  );
}

const enumLabel = (t: TFunction, prefix: string, value: string): string => {
  const key = `${prefix}.${value}`;
  const text = t(key);
  return text === key ? value : text;
};

function Body({ eventId, embedded }: { eventId: string; embedded: boolean }) {
  const t = useT(PSP_SELECTION_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { operatorId, can } = useStaff();
  const event = useQuery({
    queryKey: ['getEvent', operatorId, eventId],
    queryFn: () =>
      bffGet<Ok<'getEvent'>>('getEvent', { operator_id: operatorId, event_id: eventId }),
  });
  const selections = useQuery({
    queryKey: ['getEventPspSelections', eventId],
    queryFn: () => bffGet<Ok<'getEventPspSelections'>>(GET_SELECTIONS, { event_id: eventId }),
  });
  const organizerId = event.data?.organizer_id;
  if (event.error) return <ErrorBanner error={event.error} onRetry={() => void event.refetch()} />;
  if (selections.error)
    return <ErrorBanner error={selections.error} onRetry={() => void selections.refetch()} />;
  if (!event.data || !selections.data || !organizerId)
    return <p className="text-sm text-ink2">{tc('loading')}</p>;
  return (
    <>
      {embedded ? (
        <h2 className="mb-3 mt-8 text-lg font-medium text-ink" data-testid="psp-selection">
          {t('title')}
        </h2>
      ) : (
        <>
          <PageHeader
            title={t('title')}
            subtitle={t('event.prefix')}
            back={{ href: `/${locale}/events/${eventId}`, label: t('back') }}
          />
          <p className="mb-2 text-sm text-ink2">
            <ObjectLabel type="event" id={eventId} name={event.data.name} />
          </p>
        </>
      )}
      <p className="mb-4 text-sm text-ink2">{t('intro')}</p>
      {event.data.status === 'LIVE' ? (
        <Banner tone="warn" className="mb-4">
          {t('live')}
        </Banner>
      ) : null}
      {can('setEventPspSelection') ? null : (
        <Banner tone="info" className="mb-4">
          {t('readonly')}
        </Banner>
      )}
      <Rows
        eventId={eventId}
        organizerId={organizerId}
        selections={selections.data.data}
        canWrite={can('setEventPspSelection')}
      />
    </>
  );
}

function Rows({
  eventId,
  organizerId,
  selections,
  canWrite,
}: {
  eventId: string;
  organizerId: string;
  selections: readonly Selection[];
  canWrite: boolean;
}) {
  const t = useT(PSP_SELECTION_MESSAGES);
  // Configurations ACTIVE du même organisateur ; le moyen est filtré par ligne.
  const list = useCursorList<Config>('listPspConfigurations', {
    organizer_id: organizerId,
    status: 'ACTIVE',
  });
  // Toutes les pages : une configuration ACTIVE absente de la première page ne doit pas manquer au choix.
  const { hasMore, loading: listLoading, error: listFailure, loadMore } = list;
  useEffect(() => {
    if (hasMore && !listLoading && !listFailure) loadMore();
  }, [hasMore, listLoading, listFailure, loadMore]);
  // Une manche par moyen : après un envoi réussi, la ligne repart avec une nouvelle clé d'idempotence.
  const [rounds, setRounds] = useState<Record<string, number>>({});
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const listError = list.error ? 'error' : null;
  return (
    <div className="grid gap-4">
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {METHODS.map((method) => {
        const current = selections.find((s) => s.method === method);
        const configs = list.items.filter((c) => c.status === 'ACTIVE' && c.method === method);
        return (
          <Card key={method}>
            <CardContent className="pt-6">
              <h2 className="mb-1 text-base font-semibold">
                <PaymentMethodBadge kind={method} label={enumLabel(t, 'method', method)} />
              </h2>
              <Row
                key={`${method}-${rounds[method] ?? 0}`}
                eventId={eventId}
                method={method}
                current={current}
                configs={configs}
                loading={list.loading || list.hasMore}
                hasError={listError !== null}
                canWrite={canWrite}
                outcome={outcomes[method] ?? null}
                onSaved={(o) => {
                  setOutcomes((p) => ({ ...p, [method]: o }));
                  setRounds((p) => ({ ...p, [method]: (p[method] ?? 0) + 1 }));
                }}
              />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

const shortId = (id: string): string => id.slice(0, 8);

function Row({
  eventId,
  method,
  current,
  configs,
  loading,
  hasError,
  canWrite,
  outcome,
  onSaved,
}: {
  eventId: string;
  method: Method;
  current: Selection | undefined;
  configs: readonly Config[];
  loading: boolean;
  hasError: boolean;
  canWrite: boolean;
  outcome: Outcome | null;
  onSaved: (o: Outcome) => void;
}) {
  const t = useT(PSP_SELECTION_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const qc = useQueryClient();
  const [choice, setChoice] = useState<string | null>(current?.psp_config_id ?? null);
  const choiceRef = useRef(choice);
  choiceRef.current = choice;
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;
  // Le fournisseur seul : la liste distingue elle-même deux configurations du même fournisseur (Combobox).
  const label = (c: Config): string => enumLabel(t, 'provider', c.provider);
  const options: ComboboxOption[] = configs.map((c) => ({
    value: c.psp_config_id,
    label: label(c),
    hint: t('option.hint', { version: c.version }),
  }));
  const currentConfig = configs.find((c) => c.psp_config_id === current?.psp_config_id);

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<Outcome> => {
      const r = await bffPost<Ok<'setEventPspSelection'> | Ok<'requestPspConfigurationChange'>>(
        SET_SELECTION,
        { event_id: eventId, method },
        { psp_config_id: choiceRef.current },
        { idempotencyKey },
      );
      const approval = (r as { approval_request_id?: string }).approval_request_id;
      if (approval) {
        void qc.invalidateQueries({ queryKey: ['listApprovalRequests'] });
        return { kind: 'pending', approvalRequestId: approval };
      }
      void qc.invalidateQueries({ queryKey: ['getEventPspSelections', eventId] });
      return { kind: 'applied' };
    },
    { onSuccess: (o) => onSavedRef.current(o) },
  );
  const { pending, failure, needsReauth } = state;
  const selectedText = current
    ? t('current.selected', {
        name: currentConfig ? label(currentConfig) : shortId(current.psp_config_id),
      })
    : t('current.default');
  const id = `psp-${method}`;
  return (
    <>
      <p className="mb-3 text-sm text-ink2">{selectedText}</p>
      {outcome?.kind === 'applied' ? (
        <Banner tone="success" className="mb-3">
          {t('done')}
        </Banner>
      ) : null}
      {outcome?.kind === 'pending' ? (
        <Banner tone="info" className="mb-3">
          {t('pending')}{' '}
          <Link className="underline" href={`/${locale}/approvals/${outcome.approvalRequestId}`}>
            {t('pending.link')}
          </Link>
        </Banner>
      ) : null}
      <Combobox
        id={id}
        label={t('field.label')}
        options={options}
        value={choice}
        onChange={setChoice}
        loading={loading}
        error={hasError ? tc('errors.INTERNAL_ERROR') : null}
        emptyText={t('field.empty')}
        placeholder={t('field.placeholder')}
        disabled={!canWrite || pending}
      />
      {needsReauth ? (
        <div className="mt-3">
          <ReauthPrompt onReauthenticate={reauthenticate} />
        </div>
      ) : null}
      {failure && !needsReauth ? (
        <Banner tone="danger" className="mt-3">
          {messageForFailure(failure, tc)}
          {failure.status === 422 ? <span className="block">{t('error.holder')}</span> : null}
        </Banner>
      ) : null}
      {canWrite ? (
        <div className="mt-3">
          <Button
            type="button"
            disabled={pending || choice === null || choice === current?.psp_config_id}
            onClick={() => void submit()}
          >
            {pending ? t('saving') : t('save')}
          </Button>
        </div>
      ) : null}
    </>
  );
}
