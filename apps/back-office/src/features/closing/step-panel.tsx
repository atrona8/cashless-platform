'use client';
// Une étape de clôture. Irréversible : l'aperçu `200` de CETTE étape, puis une confirmation explicite, puis la
// réauthentification récente. L'aperçu est une protection d'interface, pas un droit : l'API reste seule juge.
// L'état « aperçu ouvert » est local à l'instance (le parent la remonte à chaque étape) ; à faire relire.
import { useEffect, useRef, useState } from 'react';
import { Money } from '@/components/money';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { useCommonT, useT } from '@/lib/i18n';
import { messageForFailure } from '@/lib/errors';
import { useStaff } from '@/lib/staff/staff-context';
import type { ClosingStep } from './types';
import { CLOSING_MESSAGES, enumLabel } from './messages';
import { ConditionsList } from './status-transition';
import { approvalIdOf, useReloadClosing } from './use-closing';
import { FailureBanner, PendingBanner, WriteFeedback, isDefinitiveRefusal } from './write-feedback';

type Preview =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'error'; failure: ApiFailure }
  | { state: 'ok'; data: Ok<'previewEventClosingStep'> };

type Outcome = { kind: 'done' } | { kind: 'pending'; id: string } | { kind: 'unknown' };

export function StepPanel({
  eventId,
  step,
  stepStatus,
  awaitingId,
  onAwaiting,
  onBusy,
  onClose,
}: {
  eventId: string;
  step: ClosingStep;
  stepStatus: 'TODO' | 'DONE' | 'NOT_APPLICABLE';
  /** Demande à deux déjà créée pour cette étape (`202`) : aucune exécution tant que la liste ne change pas. */
  awaitingId?: string;
  onAwaiting: (approvalRequestId: string) => void;
  /** Un envoi est en vol : le parent ne démonte ni ne change d'étape. */
  onBusy: (busy: boolean) => void;
  onClose: () => void;
}) {
  const t = useT(CLOSING_MESSAGES);
  const tc = useCommonT();
  const { operatorId, can } = useStaff();
  const [preview, setPreview] = useState<Preview>({ state: 'idle' });
  const [confirming, setConfirming] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [sending, setSending] = useState(false);
  const [checked, setChecked] = useState(false);
  const [refusal, setRefusal] = useState<ApiFailure | null>(null);
  // Une nouvelle clé d'idempotence seulement après un refus 4xx définitif (l'API le rejoue sous la même clé).
  const [attempt, setAttempt] = useState(0);
  const reload = useReloadClosing();
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function openPreview(): Promise<void> {
    if (sending) return;
    setPreview({ state: 'loading' });
    setConfirming(false);
    setRefusal(null);
    try {
      const data = await bffGet<Ok<'previewEventClosingStep'>>('previewEventClosingStep', {
        operator_id: operatorId,
        event_id: eventId,
        step,
      });
      if (!alive.current) return;
      // Ne vaut que pour cette étape : une réponse d'une autre étape n'ouvre rien.
      if (data?.step !== step) {
        setPreview({ state: 'error', failure: new ApiFailure({ status: 0, code: 'UNKNOWN' }) });
        return;
      }
      setPreview({ state: 'ok', data });
    } catch (err) {
      if (!alive.current) return;
      const failure =
        err instanceof ApiFailure ? err : new ApiFailure({ status: 0, code: 'UNKNOWN' });
      setPreview({ state: 'error', failure });
    }
  }

  const stepName = enumLabel(t, 'step', step);
  const todo = stepStatus === 'TODO';
  const waiting = awaitingId !== undefined;
  const canPreview = todo && !waiting && can('previewEventClosingStep');
  const canExecute = todo && !waiting && can('executeEventClosingStep');
  return (
    <Card className="mt-4">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{t('panel.title', { step: stepName })}</CardTitle>
        <Button type="button" variant="ghost" size="sm" disabled={sending} onClick={onClose}>
          {t('panel.close')}
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {outcome?.kind === 'done' ? (
          <Banner tone="success">{t('execute.done', { step: stepName })}</Banner>
        ) : null}
        {awaitingId !== undefined && todo ? <PendingBanner approvalRequestId={awaitingId} /> : null}
        {outcome?.kind === 'unknown' ? <Banner tone="warn">{t('execute.unknown')}</Banner> : null}
        {stepStatus === 'DONE' && outcome?.kind !== 'done' ? <p>{t('panel.done')}</p> : null}
        {stepStatus === 'NOT_APPLICABLE' ? <p>{t('panel.notApplicable')}</p> : null}
        {canPreview ? (
          <Button
            type="button"
            variant="secondary"
            disabled={preview.state === 'loading' || sending}
            onClick={() => void openPreview()}
          >
            {t('preview.button')}
          </Button>
        ) : null}
        {preview.state === 'loading' ? <p className="text-sm">{t('preview.loading')}</p> : null}
        {preview.state === 'error' ? (
          <Banner tone="danger">{messageForFailure(preview.failure, tc)}</Banner>
        ) : null}
        {preview.state === 'ok' && todo ? <PreviewView data={preview.data} /> : null}
        {todo && !waiting && preview.state !== 'ok' ? (
          <p className="text-sm text-ink2">{t('preview.required')}</p>
        ) : null}
        {/* Pas de bouton sans `200` de l'aperçu de cette étape : il n'est pas rendu (pas seulement grisé). */}
        {canExecute && preview.state === 'ok' && !confirming ? (
          <Button type="button" onClick={() => setConfirming(true)}>
            {t('execute.button')}
          </Button>
        ) : null}
        {canExecute && preview.state === 'ok' && confirming ? (
          // `key` : une clé d'idempotence par essai ; nouvelle seulement après un refus 4xx définitif.
          <ExecuteConfirm
            key={attempt}
            eventId={eventId}
            step={step}
            stepName={stepName}
            checked={checked}
            onChecked={setChecked}
            refusal={refusal}
            onBusy={(b) => {
              setSending(b);
              onBusy(b);
              if (b) setRefusal(null);
            }}
            onRefused={(f) => {
              setRefusal(f);
              setAttempt((a) => a + 1);
              if (f.status === 409) reload();
            }}
            onCancel={() => setConfirming(false)}
            onResult={(o) => {
              // Après toute exécution, l'aperçu est à refaire : plus d'« Exécuter » sans nouvel aperçu `200`.
              setOutcome(o);
              setPreview({ state: 'idle' });
              setConfirming(false);
              setChecked(false);
              setRefusal(null);
              if (o.kind === 'pending') onAwaiting(o.id);
            }}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

function PreviewView({ data }: { data: Ok<'previewEventClosingStep'> }) {
  const t = useT(CLOSING_MESSAGES);
  return (
    <div className="space-y-2 rounded-r border border-line p-3 text-sm">
      <h3 className="font-semibold">{t('preview.title')}</h3>
      {data.applicable ? null : <Banner tone="info">{t('preview.notApplicable')}</Banner>}
      {data.lines.length === 0 ? (
        <p>{t('preview.noLines')}</p>
      ) : (
        <table className="w-full text-left">
          <thead>
            <tr>
              <th>{t('preview.party')}</th>
              <th>{t('preview.amount')}</th>
              <th>{t('preview.reference')}</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((l, i) => (
              <tr key={`${l.party_id}-${i}`}>
                <td>{l.label ?? l.party_id}</td>
                <td>
                  <Money minor={l.amount} currency={data.currency} />
                </td>
                <td>{l.reference ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="font-semibold">
        {t('preview.total')} : <Money minor={data.total} currency={data.currency} />
      </p>
    </div>
  );
}

function ExecuteConfirm({
  eventId,
  step,
  stepName,
  checked,
  onChecked,
  refusal,
  onBusy,
  onRefused,
  onCancel,
  onResult,
}: {
  eventId: string;
  step: ClosingStep;
  stepName: string;
  checked: boolean;
  onChecked: (v: boolean) => void;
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
      bffPost<Ok<'executeEventClosingStep'>>(
        'executeEventClosingStep',
        { operator_id: operatorId, event_id: eventId, step },
        undefined,
        { idempotencyKey },
      ),
    {
      onSuccess: (data) => {
        // `202` : le contrat ne l'annonce pas pour cette opération ; traité par prudence, étape non faite.
        const id = approvalIdOf(data);
        if (id !== undefined) return onResult({ kind: 'pending', id });
        reload();
        const ok =
          data.step === step && (data.status === 'DONE' || data.status === 'NOT_APPLICABLE');
        onResult(ok ? { kind: 'done' } : { kind: 'unknown' });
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
  useEffect(() => () => busyRef.current(false), []);
  useEffect(() => {
    if (failure && isDefinitiveRefusal(failure)) refusedRef.current(failure);
  }, [failure]);
  const shown = refusal ?? undefined;
  return (
    <div className="space-y-3 rounded-r border border-line p-4">
      <h3 className="font-semibold">{t('execute.title', { step: stepName })}</h3>
      <Banner tone="warn">{t('execute.irreversible')}</Banner>
      <div className="flex items-center gap-2">
        <input
          id="closing-confirm"
          type="checkbox"
          checked={checked}
          disabled={pending}
          onChange={(e) => onChecked(e.target.checked)}
        />
        <Label htmlFor="closing-confirm">{t('execute.check', { step: stepName })}</Label>
      </div>
      {shown ? <FailureBanner failure={shown} /> : null}
      <WriteFeedback state={state} reauthenticate={reauthenticate} hideDefinitive />
      {shown?.status === 409 ? <ConditionsList eventId={eventId} onlyUnmet /> : null}
      <div className="flex gap-2">
        <Button type="button" disabled={!checked || pending} onClick={() => void submit()}>
          {pending ? t('execute.sending') : t('execute.confirm')}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>
          {t('execute.cancel')}
        </Button>
      </div>
    </div>
  );
}
