'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { WriteDialog } from '@/components/write-dialog';
import { useLocale, useT } from '@/lib/i18n';
import { canCall } from '@/lib/roles';
import { useStaff } from '@/lib/staff/staff-context';
import { mediaActionApplies } from './action-statuses';
import { MEDIA_MESSAGES } from './messages';
import { useMediaAction, type MediaActionOp } from './use-media-action';

const ACTIONS: ReadonlyArray<{ op: MediaActionOp; label: string; destructive?: boolean }> = [
  { op: 'blacklistMedia', label: 'action.blacklist', destructive: true },
  { op: 'reportMediaLost', label: 'action.lost' },
  { op: 'recoverMedia', label: 'action.recover' },
  { op: 'requestMediaReinstatement', label: 'action.reinstate' },
];
const SUMMARY: Record<MediaActionOp, string> = {
  blacklistMedia: 'blacklist.summary',
  reportMediaLost: 'lost.summary',
  recoverMedia: 'recover.summary',
  requestMediaReinstatement: 'reinstate.summary',
};

/**
 * Quatre actions, masquées selon `x-roles` et selon le statut du bracelet (`action-statuses.ts`, d'après les passages
 * que la base autorise ; confort : l'API juge, `409` et la fiche se recharge).
 */
export function MediaActions({ mediaId, status }: { mediaId: string; status?: string }) {
  const t = useT(MEDIA_MESSAGES);
  const locale = useLocale();
  const { roles } = useStaff();
  const { run, refresh } = useMediaAction(mediaId);
  const [open, setOpen] = useState<MediaActionOp | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const allowed = ACTIONS.filter((a) => canCall(roles, a.op) && mediaActionApplies(a.op, status));
  if (allowed.length === 0) return null;
  const current = ACTIONS.find((a) => a.op === open);

  return (
    <section className="mt-6">
      <div className="flex flex-wrap gap-2">
        {allowed.map((a) => (
          <Button
            key={a.op}
            variant={a.destructive ? 'destructive' : 'secondary'}
            onClick={() => setOpen(a.op)}
          >
            {t(a.label)}
          </Button>
        ))}
      </div>
      {requestId ? (
        <Banner tone="info" className="mt-3">
          {t('reinstate.created')}{' '}
          <Link
            className="font-semibold underline"
            href={`/${locale}/approvals/${encodeURIComponent(requestId)}`}
          >
            {t('reinstate.link')}
          </Link>
        </Banner>
      ) : null}
      {open && current ? (
        <WriteDialog<unknown>
          title={t(current.label)}
          destructive={current.destructive}
          summary={
            <>
              <p>{t(SUMMARY[open])}</p>
              {open === 'recoverMedia' ? (
                <p className="mt-2 text-xs text-ink2">{t('recover.policy')}</p>
              ) : null}
            </>
          }
          reason={
            open === 'recoverMedia'
              ? undefined
              : { label: t('reason.label'), required: true, maxLength: 500 }
          }
          run={run(open)}
          onDone={(result) => {
            if (open === 'requestMediaReinstatement') {
              // 202 : demande créée, le bracelet ne change pas à l'écran.
              const id = (result as { approval_request_id?: unknown } | null)?.approval_request_id;
              setRequestId(typeof id === 'string' ? id : null);
            } else {
              refresh();
            }
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </section>
  );
}
