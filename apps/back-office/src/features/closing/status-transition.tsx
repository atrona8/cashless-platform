'use client';
// Conditions et transition d'état de l'événement. Le statut ne change que par `transitionEventStatus` ; l'écran
// propose l'état suivant du cycle du contrat, l'API juge (409, 422 : condition nommée ; 202 : demande à deux).
import { useEffect, useRef, useState } from 'react';
import { ErrorBanner } from '@/components/error-banner';
import { Banner } from '@/components/ui/banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { bffPost, type ApiFailure } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { useT } from '@/lib/i18n';
import { eventsMessages } from '@/features/events/messages';
import { conditionAction, conditionLabel } from '@/features/events/condition-labels';
import { useStaff } from '@/lib/staff/staff-context';
import { EVENT_STATUSES, type EventStatus } from '@/features/events/status';
import { DeviceSync } from './device-sync';
import { CLOSING_MESSAGES, enumLabel } from './messages';
import { approvalIdOf, useReloadClosing, useStatusConditions } from './use-closing';
import { FailureBanner, PendingBanner, WriteFeedback, isDefinitiveRefusal } from './write-feedback';

/** État suivant dans le cycle de `EventStatus` du contrat ; aucun après `CLOSED`. */
export function nextStatus(status: EventStatus): EventStatus | undefined {
  return EVENT_STATUSES[EVENT_STATUSES.indexOf(status) + 1];
}

export function ConditionsList({ eventId, onlyUnmet }: { eventId: string; onlyUnmet?: boolean }) {
  const t = useT(CLOSING_MESSAGES);
  const te = useT(eventsMessages);
  const q = useStatusConditions(eventId);
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const all = q.data ?? [];
  const rows = onlyUnmet ? all.filter((c) => c.met !== true) : all;
  if (q.data && rows.length === 0 && !onlyUnmet) return <p>{t('conditions.empty')}</p>;
  if (rows.length === 0) return null;
  return (
    <div>
      <h3 className="mb-1 text-sm font-semibold">
        {onlyUnmet ? t('conditions.unmet') : t('conditions.title')}
      </h3>
      <ul className="space-y-1 text-sm">
        {rows.map((c) => (
          <li key={c.code} className="flex flex-wrap items-baseline gap-2">
            <Badge tone={c.met === true ? 'ok' : c.met === false ? 'danger' : 'neutral'}>
              {c.met === true
                ? t('conditions.met')
                : c.met === false
                  ? t('conditions.notMet')
                  : t('conditions.unknown')}
            </Badge>
            <span className="font-medium" title={c.code}>
              {conditionLabel(te, c.code)}
            </span>
            <span className="text-ink2">{c.detail}</span>
            {c.met === false && conditionAction(te, c.code, null) ? (
              <span className="basis-full text-ink">→ {conditionAction(te, c.code, null)}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Passages approuvés par une seconde personne (ADR-305) : repris du contrat de `transitionEventStatus`. */
const TWO_PERSONS: EventStatus[] = ['LIVE', 'SETTLING', 'CLOSED'];

type Outcome = { kind: 'done'; status: string } | { kind: 'pending'; id: string };

export function StatusTransition({ eventId, status }: { eventId: string; status: EventStatus }) {
  const t = useT(CLOSING_MESSAGES);
  const { can } = useStaff();
  const [confirming, setConfirming] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [refusal, setRefusal] = useState<ApiFailure | null>(null);
  // Nouvelle clé d'idempotence seulement après un refus 4xx définitif (l'API le rejoue sous la même clé).
  const [attempt, setAttempt] = useState(0);
  const next = nextStatus(status);
  // Bouton inactif tant qu'une condition est dite non remplie (UX-062) ; « pas encore calculable » : l'API juge.
  const blocked = (useStatusConditions(eventId).data ?? []).some((c) => c.met === false);
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>{t('transition.title')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {outcome?.kind === 'done' ? (
          <Banner tone="success">
            {t('transition.done', { status: enumLabel(t, 'eventStatus', outcome.status) })}
          </Banner>
        ) : null}
        {outcome?.kind === 'pending' ? <PendingBanner approvalRequestId={outcome.id} /> : null}
        <ConditionsList eventId={eventId} />
        {next === 'RECONCILING' || next === 'SETTLING' ? <DeviceSync eventId={eventId} /> : null}
        {next === undefined ? (
          <p className="text-sm text-ink2">{t('transition.final')}</p>
        ) : (
          <>
            <p className="text-sm">
              {t('transition.next', { status: enumLabel(t, 'eventStatus', next) })}
            </p>
            {can('transitionEventStatus') && !confirming ? (
              <Button
                type="button"
                disabled={blocked}
                onClick={() => {
                  setOutcome(null);
                  setRefusal(null);
                  setConfirming(true);
                }}
              >
                {t('transition.button', { status: enumLabel(t, 'eventStatus', next) })}
              </Button>
            ) : null}
            {can('transitionEventStatus') && blocked ? (
              <p className="text-sm text-ink2">{t('transition.blocked')}</p>
            ) : null}
            {confirming ? (
              // `key` : une clé d'idempotence par essai (créée au montage, gardée sauf refus 4xx définitif).
              <TransitionConfirm
                key={`${next}-${attempt}`}
                eventId={eventId}
                to={next}
                refusal={refusal}
                onBusy={(b) => {
                  if (b) setRefusal(null);
                }}
                onRefused={(f) => {
                  setRefusal(f);
                  setAttempt((a) => a + 1);
                }}
                onCancel={() => setConfirming(false)}
                onResult={(o) => {
                  setOutcome(o);
                  setConfirming(false);
                }}
              />
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function TransitionConfirm({
  eventId,
  to,
  refusal,
  onBusy,
  onRefused,
  onCancel,
  onResult,
}: {
  eventId: string;
  to: EventStatus;
  refusal: ApiFailure | null;
  onBusy: (busy: boolean) => void;
  onRefused: (f: ApiFailure) => void;
  onCancel: () => void;
  onResult: (o: Outcome) => void;
}) {
  const t = useT(CLOSING_MESSAGES);
  const { operatorId } = useStaff();
  const reload = useReloadClosing();
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) =>
      bffPost<Ok<'transitionEventStatus'>>(
        'transitionEventStatus',
        { operator_id: operatorId, event_id: eventId },
        { to },
        { idempotencyKey },
      ),
    {
      onSuccess: (data) => {
        // 202 : demande créée, état inchangé à l'écran ; 200 : l'état est relu, jamais déduit.
        const id = approvalIdOf(data);
        if (id !== undefined) return onResult({ kind: 'pending', id });
        reload();
        onResult({ kind: 'done', status: (data as { status?: string }).status ?? to });
      },
    },
  );
  const { pending, failure } = state;
  const busyRef = useRef(onBusy);
  busyRef.current = onBusy;
  const refusedRef = useRef(onRefused);
  refusedRef.current = onRefused;
  useEffect(() => {
    busyRef.current(pending);
  }, [pending]);
  useEffect(() => {
    if (failure && isDefinitiveRefusal(failure)) refusedRef.current(failure);
  }, [failure]);
  const label = enumLabel(t, 'eventStatus', to);
  return (
    <div className="space-y-3 rounded-r border border-line p-4">
      <Banner tone="warn">
        <p>{t(`transition.effect.${to}`)}</p>
        <p className="mt-1">{t('transition.irreversible')}</p>
        {TWO_PERSONS.includes(to) ? <p className="mt-1">{t('transition.twoPersons')}</p> : null}
        <p className="mt-1">{t('transition.warning')}</p>
      </Banner>
      {refusal ? <FailureBanner failure={refusal} named422 /> : null}
      <WriteFeedback state={state} reauthenticate={reauthenticate} named422 hideDefinitive />
      <div className="flex gap-2">
        <Button type="button" disabled={state.pending} onClick={() => void submit()}>
          {state.pending ? t('transition.sending') : t('transition.confirm', { status: label })}
        </Button>
        <Button type="button" variant="ghost" disabled={state.pending} onClick={onCancel}>
          {t('transition.cancel')}
        </Button>
      </div>
    </div>
  );
}
