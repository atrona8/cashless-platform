'use client';
// Fiche d'une personne : identité, état, rôles et portées, dernières actions du journal (`recent_audit`, jamais de
// `before` ni `after`). Une personne inconnue, hors descendance ou refusée affiche LE MÊME texte (aucun oracle).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { useCommonT, useT } from '@/lib/i18n';
import { OPERATOR_AUDIT_MESSAGES } from '@/features/operator-audit/messages';
import { codeLabel } from '@/features/audit/audit-labels';
import { auditMessages } from '@/features/audit/messages';
import { STAFF_MESSAGES, enumLabel } from './messages';
import { UserActions, activeAssignments, type StaffUser } from './user-actions';

export function UserDetail({
  operatorId,
  userId,
  onClose,
}: {
  operatorId: string;
  userId: string;
  onClose: () => void;
}) {
  const t = useT(STAFF_MESSAGES);
  const tc = useCommonT();
  const to = useT(OPERATOR_AUDIT_MESSAGES);
  const ta = useT(auditMessages);
  const qc = useQueryClient();
  const queryKey = ['getUser', operatorId, userId];
  const q = useQuery<StaffUser>({
    queryKey,
    retry: false,
    queryFn: () => bffGet<StaffUser>('getUser', { operator_id: operatorId, user_id: userId }),
  });
  const hidden =
    q.error instanceof ApiFailure && (q.error.status === 404 || q.error.status === 403);
  const actionLabel = (code: string): string => {
    const own = to(`action.${code}`);
    return own === `action.${code}` ? codeLabel(ta, 'action', code) : own;
  };
  const user = q.data;
  return (
    <section
      aria-label={t('detail.title', { name: user?.display_name ?? '' })}
      className="mb-6 rounded-r2 border border-line p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold">
          {user ? t('detail.title', { name: user.display_name }) : t('detail.heading')}
        </h3>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          {t('detail.close')}
        </Button>
      </div>
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {hidden ? <Banner tone="info">{t('detail.notFound')}</Banner> : null}
      {q.error && !hidden ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {user ? (
        <div className="space-y-4">
          <p className="flex flex-wrap items-center gap-3 text-sm">
            <Badge tone={user.status === 'ACTIVE' ? 'ok' : 'danger'}>
              {enumLabel(t, 'status', user.status)}
            </Badge>
            <Badge tone={user.managed === true ? 'info' : 'neutral'}>
              {user.managed === true ? t('managed.yes') : t('managed.no')}
            </Badge>
            {user.kc_sync_pending === true ? (
              <Badge tone="warn">{t('detail.kcSync.badge')}</Badge>
            ) : null}
          </p>
          {user.kc_sync_pending === true ? (
            <p className="text-sm text-ink2">{t('detail.kcSync.help')}</p>
          ) : null}
          <div>
            <h4 className="mb-1 text-[13px] font-semibold">{t('col.roles')}</h4>
            {activeAssignments(user).length === 0 ? (
              <p className="text-sm text-ink2">{t('noRole')}</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {activeAssignments(user).map((a) => (
                  <li key={a.assignment_id}>
                    {enumLabel(t, 'role', a.role)} ({enumLabel(t, 'scope', a.scope_type)})
                    {a.managed === true ? '' : ` · ${t('assignment.readonly')}`}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <UserActions
            user={user}
            operatorId={operatorId}
            onChanged={() => {
              void qc.invalidateQueries({ queryKey });
            }}
          />
          <div>
            <h4 className="mb-1 text-[13px] font-semibold">{t('detail.audit.title')}</h4>
            {(user.recent_audit ?? []).length === 0 ? (
              <p className="text-sm text-ink2">{t('detail.audit.empty')}</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {(user.recent_audit ?? []).map((e, i) => (
                  <li key={`${e.at}-${e.action}-${i}`}>
                    {actionLabel(e.action)} · <DateTime iso={e.at} /> ·{' '}
                    {e.actor_display_name ?? t('detail.audit.system')}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
