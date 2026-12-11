'use client';
// PLT-11 : dette du guichet d'un événement (lecture) et demande de passage en créance sur le prestataire
// (deux personnes : réponse 202, rien n'est fait tant qu'une autre personne n'a pas approuvé).
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { formatMoney } from '@/lib/format';
import { useStaff } from '@/lib/staff/staff-context';
import { DESK_DEBT_MESSAGES } from './messages';

type Debt = Ok<'getDeskDebt'>;
interface OperatorRow {
  operator_id: string;
  legal_name: string;
}
interface EventRow {
  event_id: string;
  name: string;
  ledger_id: string;
}

const LOCAL = 'LOCAL';
/**
 * Passage en créance depuis le back-office : FERMÉ tant que l'API refuse la demande à une personne de la plateforme
 * (route sans prestataire, ADR-315, OP-N237 ; la lecture a été ouverte par ADR-350). L'ouvrir avec cette limite levée.
 */
export const WRITEOFF_FROM_BACK_OFFICE = false;
const label = (name: string, id: string): string => `${name} · ${id.slice(0, 8)}`;
const operatorOption = (o: OperatorRow): ComboboxOption => ({
  value: o.operator_id,
  label: label(o.legal_name, o.operator_id),
});
const eventOption = (e: EventRow): ComboboxOption => ({
  value: e.event_id,
  label: label(e.name, e.event_id),
});

export function DeskDebtScreen() {
  return (
    <RequireOperation op="getDeskDebt">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(DESK_DEBT_MESSAGES);
  const { can, operatorId: ownOperator } = useStaff();
  // La plateforme choisit un prestataire ; un rôle de prestataire lit le sien (la liste des prestataires lui est fermée).
  const platform = can('listOperators');
  const [picked, setPicked] = useState<string | null>(null);
  const operatorId = platform ? picked : ownOperator || null;
  const [ledgerId, setLedgerId] = useState<string | null>(null);
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <div className="mb-6 grid max-w-xl gap-4">
        {platform ? (
          <OperatorPicker
            value={picked}
            onChange={(v) => {
              setPicked(v);
              setLedgerId(null);
            }}
          />
        ) : null}
        {operatorId ? (
          <EventPicker key={operatorId} operatorId={operatorId} onLedger={setLedgerId} />
        ) : (
          <p className="text-sm text-ink2">{t('event.pickOperator')}</p>
        )}
      </div>
      {ledgerId && operatorId ? (
        <DebtCard key={ledgerId} ledgerId={ledgerId} operatorId={operatorId} />
      ) : null}
    </>
  );
}

function EventPicker({
  operatorId,
  onLedger,
}: {
  operatorId: string;
  onLedger: (ledgerId: string | null) => void;
}) {
  const t = useT(DESK_DEBT_MESSAGES);
  const tc = useCommonT();
  const [eventId, setEventId] = useState<string | null>(null);
  const events = useCursorList<EventRow>('listEvents', { operator_id: operatorId }, { limit: 100 });
  const options = useOptionsFrom(events.items, eventOption);
  return (
    <Combobox
      id="dd-event"
      label={t('event')}
      placeholder={t('event.placeholder')}
      emptyText={t('event.empty')}
      options={options}
      value={eventId}
      loading={events.loading}
      error={
        events.error
          ? events.error instanceof ApiFailure
            ? messageForFailure(events.error, tc)
            : t('event.error')
          : null
      }
      onChange={(v) => {
        setEventId(v);
        onLedger(events.items.find((e) => e.event_id === v)?.ledger_id ?? null);
      }}
    />
  );
}

function OperatorPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const t = useT(DESK_DEBT_MESSAGES);
  const tc = useCommonT();
  const operators = useCursorList<OperatorRow>('listOperators', {}, { limit: 100 });
  const options = useOptionsFrom(operators.items, operatorOption);
  return (
    <Combobox
      id="dd-operator"
      label={t('operator')}
      placeholder={t('operator.placeholder')}
      emptyText={t('operator.empty')}
      options={options}
      value={value}
      loading={operators.loading}
      error={
        operators.error
          ? operators.error instanceof ApiFailure
            ? messageForFailure(operators.error, tc)
            : t('operator.error')
          : null
      }
      onChange={onChange}
    />
  );
}

function DebtCard({ ledgerId, operatorId }: { ledgerId: string; operatorId: string }) {
  const t = useT(DESK_DEBT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const [asking, setAsking] = useState(false);
  const [approvalId, setApprovalId] = useState<string | null>(null);
  // ADR-350 : lecture par le prestataire du chemin, seule voie ouverte à une personne de la plateforme.
  const q = useQuery({
    queryKey: ['getOperatorDeskDebt', operatorId, ledgerId],
    queryFn: () =>
      bffGet<Debt>('getOperatorDeskDebt', { operator_id: operatorId, ledger_id: ledgerId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const opened = d.writeoff_opens_at !== null && new Date(d.writeoff_opens_at) <= new Date();
  const rows: Array<[string, number]> = [
    [t('debt.inCashDesks'), d.in_cash_desks],
    [t('debt.inTransit'), d.in_transit],
    [t('debt.deposited'), d.deposited],
    [t('debt.writtenOff'), d.written_off],
    [t('debt.outstanding'), d.outstanding],
  ];
  const run = async (key: string, reason: string): Promise<unknown> => {
    try {
      return await bffPost<unknown>(
        'requestDeskDebtWriteoff',
        { ledger_id: ledgerId },
        { reason },
        { idempotencyKey: key },
      );
    } catch (e) {
      if (e instanceof ApiFailure && e.fieldErrors.length === 0) {
        const message =
          e.status === 403
            ? t('writeoff.early')
            : e.status === 409
              ? t('writeoff.conflict')
              : e.status === 422
                ? t('writeoff.invalid')
                : null;
        if (message) {
          throw new ApiFailure({
            status: e.status,
            code: e.code,
            reason: LOCAL,
            fieldErrors: [{ pointer: '/reason', message }],
          });
        }
      }
      throw e;
    }
  };
  return (
    <Card>
      <CardContent>
        {approvalId !== null ? (
          <Banner tone="gold" className="mb-4">
            {t('pending')}{' '}
            <Link className="underline" href={`/${locale}/approvals`}>
              {t('pending.link')}
            </Link>
          </Banner>
        ) : null}
        <dl className="grid max-w-md gap-2 text-sm">
          {rows.map(([name, amount]) => (
            <div key={name} className="flex justify-between gap-4">
              <dt className="text-ink2">{name}</dt>
              <dd>
                <Money minor={amount} currency={d.currency} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-ink2">
          {d.writeoff_opens_at ? (
            <>
              {t('debt.opensAt')} <DateTime iso={d.writeoff_opens_at} long />
            </>
          ) : (
            t('debt.notClosed')
          )}
        </p>
        {d.outstanding === 0 ? <p className="mt-2 text-sm text-ink2">{t('debt.settled')}</p> : null}
        {can('requestDeskDebtWriteoff') && d.outstanding > 0 ? (
          WRITEOFF_FROM_BACK_OFFICE ? (
            <Button
              type="button"
              className="mt-4"
              disabled={!opened || approvalId !== null}
              onClick={() => setAsking(true)}
            >
              {t('writeoff.open')}
            </Button>
          ) : (
            // Note plutôt qu'un bouton qui recevrait 403 (voir WRITEOFF_FROM_BACK_OFFICE).
            <p className="mt-4 text-sm text-ink2">{t('writeoff.unavailable')}</p>
          )
        ) : null}
        {asking ? (
          <WriteDialog<unknown>
            title={t('writeoff.title')}
            summary={t('writeoff.summary', {
              amount: formatMoney(d.outstanding, d.currency, locale),
            })}
            reason={{ label: t('writeoff.reason'), required: true, maxLength: 500 }}
            confirmLabel={t('writeoff.confirm')}
            run={run}
            onDone={(r) => {
              const id = (r as { approval_request_id?: string } | null)?.approval_request_id;
              setApprovalId(id ?? 'pending');
              setAsking(false);
              void q.refetch();
            }}
            onClose={() => setAsking(false)}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}
