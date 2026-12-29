'use client';
import Link from 'next/link';
import { useState } from 'react';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import type { ApiFailure } from '@/lib/api/bff-client';
import { useLocale, useT } from '@/lib/i18n';
import { isResolutionAction } from '@/features/anomalies/resolution';
import { useStaff } from '@/lib/staff/staff-context';
import { holdsActionRole, rolesForAction } from './action-roles';
import { TARGET_TYPES } from './target-types';
import { useObjectName } from '@/lib/names/use-object-name';
import { canDecide } from './can-decide';
import { PayloadSummary } from './payload-summary';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { enumLabel, APPROVALS_MESSAGES } from './messages';
import {
  NOTE_MAX,
  NOTE_POINTER,
  useDecision,
  type ApprovalRequest,
  type DecisionOutcome,
} from './use-decision';

type Mode = 'approve' | 'reject' | null;

/** Bandeau d'état d'une demande non décidable : résultat réel rendu par l'API, jamais déduit. */
function StateBanner({ request, expired }: { request: ApprovalRequest; expired: boolean }) {
  const t = useT(APPROVALS_MESSAGES);
  const s = request.status;
  if (s === 'PENDING')
    return expired ? <Banner tone="warn">{t('state.PENDING.expired')}</Banner> : null;
  const known = ['EXECUTED', 'FAILED', 'REJECTED', 'EXPIRED', 'APPROVED'].includes(s);
  const tone = s === 'FAILED' ? 'danger' : s === 'EXPIRED' ? 'warn' : 'info';
  return (
    <Banner tone={tone}>
      <p>{known ? t(`state.${s}`) : t('state.unknown', { status: enumLabel(t, 'status', s) })}</p>
      {s === 'FAILED' ? (
        <p className="mt-1">
          {t('state.FAILED.detail', {
            code: request.failure_code ?? '—',
            reason: request.failure_reason ?? '—',
          })}
        </p>
      ) : null}
      {s === 'FAILED' && isResolutionAction(request.action) ? (
        <ResolutionFailure request={request} />
      ) : null}
    </Banner>
  );
}

/** Résolution refusée à l'exécution : pourquoi redemander, et où. */
function ResolutionFailure({ request }: { request: ApprovalRequest }) {
  const t = useT(APPROVALS_MESSAGES);
  const locale = useLocale();
  return (
    <p className="mt-1">
      {t(
        request.failure_code === 'CONFLICT_STATE'
          ? 'resolution.failed.changed'
          : 'resolution.failed.other',
      )}{' '}
      {request.target_id ? (
        <Link className="underline" href={`/${locale}/anomalies/${request.target_id}`}>
          {t('resolution.anomaly')}
        </Link>
      ) : null}
    </p>
  );
}

export function DecisionPanel({ request }: { request: ApprovalRequest }) {
  const t = useT(APPROVALS_MESSAGES);
  const tg = useT(COHERENCE_MESSAGES);
  const staff = useStaff();
  const { approve, reject, settle } = useDecision(request.approval_request_id);
  const [mode, setMode] = useState<Mode>(null);
  const [stale, setStale] = useState(false);

  const expired = new Date(request.expires_at).getTime() <= Date.now();
  const targetType = TARGET_TYPES[request.action];
  const targetName = useObjectName(
    targetType ?? 'event',
    targetType && request.target_id ? request.target_id : '',
  );
  const decidable = request.status === 'PENDING' && !expired;
  const mine = request.requested_by === staff.profile.user_id;
  const canApprove = staff.can('approveApprovalRequest');
  const canReject = staff.can('rejectApprovalRequest');
  const offerChoice = canDecide(request, staff.profile.user_id, staff.can, Date.now(), staff.roles);
  const roleOk = holdsActionRole(staff.roles, request.action);
  const needed = rolesForAction(request.action) ?? [];

  const describe = isResolutionAction(request.action)
    ? (f: ApiFailure) => (f.status === 403 ? t('resolution.forbidden') : undefined)
    : undefined;

  const done = (outcome: DecisionOutcome): void => {
    setMode(null);
    setStale(outcome.kind === 'stale');
    settle(outcome);
  };
  const vars = {
    action: enumLabel(t, 'action', request.action),
    target: targetName ?? (request.target_id ? request.target_id.slice(0, 8) : t('none')),
  };

  return (
    <div className="mb-4 space-y-3" aria-label={t('decision.title')}>
      {stale ? <Banner tone="warn">{t('decision.stale')}</Banner> : null}
      <StateBanner request={request} expired={expired} />
      {decidable && mine ? (
        <Banner tone="info">
          <p>{t('decision.author')}</p>
          {isResolutionAction(request.action) ? (
            <p className="mt-1">{t('resolution.sole')}</p>
          ) : null}
        </Banner>
      ) : null}
      {decidable && !mine && !roleOk && (canApprove || canReject) ? (
        <Banner tone="info">
          {tg('approval.wrongRole', {
            roles: needed.map((r) => tg(`role.${r}`)).join(` ${tg('or')} `),
          })}
        </Banner>
      ) : null}
      {offerChoice ? (
        <div className="flex gap-2">
          {canApprove ? (
            <Button onClick={() => setMode('approve')}>{t('decision.approve')}</Button>
          ) : null}
          {canReject ? (
            <Button variant="destructive" onClick={() => setMode('reject')}>
              {t('decision.reject')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {decidable && !mine && mode === 'approve' && canApprove ? (
        <WriteDialog<DecisionOutcome>
          title={t('decision.approve.title')}
          summary={<Frozen text={t('decision.approve.summary', vars)} request={request} />}
          reason={{
            label: t('decision.noteOptional'),
            required: false,
            maxLength: NOTE_MAX,
            pointer: NOTE_POINTER,
          }}
          confirmLabel={t('decision.approve.confirm')}
          run={approve}
          describeFailure={describe}
          onDone={done}
          onClose={() => setMode(null)}
        />
      ) : null}
      {decidable && !mine && mode === 'reject' && canReject ? (
        <WriteDialog<DecisionOutcome>
          title={t('decision.reject.title')}
          summary={<p>{t('decision.reject.summary', vars)}</p>}
          reason={{
            label: t('decision.noteRequired'),
            required: true,
            maxLength: NOTE_MAX,
            pointer: NOTE_POINTER,
          }}
          destructive
          confirmLabel={t('decision.reject.confirm')}
          run={reject}
          onDone={done}
          onClose={() => setMode(null)}
        />
      ) : null}
    </div>
  );
}

/** Paramètres figés, lisibles (UX-054) ; contenu de l'API rendu en texte seulement. */
function Frozen({ text, request }: { text: string; request: ApprovalRequest }) {
  return (
    <>
      <p>{text}</p>
      <div className="mt-2 max-h-72 overflow-auto rounded-r bg-sunk p-2 text-sm text-ink">
        <PayloadSummary
          action={request.action}
          payload={request.payload}
          targetId={request.target_id}
          deciding
        />
      </div>
    </>
  );
}
