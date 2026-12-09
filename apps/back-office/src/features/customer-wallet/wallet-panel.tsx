'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { ObjectLabel } from '@/components/object-label';
import { Uv } from '@/components/uv';
import { WriteDialog } from '@/components/write-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { KeyValueList } from '@/components/ui/key-value';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { OperationId } from '@/generated/operation-roles';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { mediaActionApplies } from '@/features/media/action-statuses';
import { MEDIA_MESSAGES } from '@/features/media/messages';
import { useMediaAction, type MediaActionOp } from '@/features/media/use-media-action';
import { CUSTOMER_WALLET_MESSAGES, enumLabel } from './messages';

type Op = Extract<MediaActionOp, 'reportMediaLost' | 'blacklistMedia' | 'recoverMedia'>;
// Perdu, bloqué (liste noire), récupéré ; libellés et résumés : ceux du lot des bracelets.
const ACTIONS: ReadonlyArray<{ op: Op; label: string; summary: string; destructive?: boolean }> = [
  { op: 'reportMediaLost', label: 'action.lost', summary: 'lost.summary' },
  {
    op: 'blacklistMedia',
    label: 'action.blacklist',
    summary: 'blacklist.summary',
    destructive: true,
  },
  { op: 'recoverMedia', label: 'action.recover', summary: 'recover.summary' },
];

/** Portefeuille d'après l'API (`getWalletOverview`), bracelets et actions selon `x-roles` (confort : l'API juge). */
export function WalletPanel({ walletId }: { walletId: string }) {
  const t = useT(CUSTOMER_WALLET_MESSAGES);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['getWalletOverview', walletId],
    queryFn: () => bffGet<Ok<'getWalletOverview'>>('getWalletOverview', { wallet_id: walletId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const w = q.data;
  return (
    <Card>
      <CardContent className="pt-6">
        <h3 className="mb-3 text-sm font-semibold">{t('selected')}</h3>
        <KeyFigures
          items={[
            { label: t('paid'), value: <Uv minor={w.paid_balance} /> },
            { label: t('promo'), value: <Uv minor={w.promo_balance} /> },
            { label: t('deposit'), value: <Uv minor={w.deposit} /> },
          ]}
        />
        <div className="mt-4">
          <KeyValueList
            variant="rows"
            items={[
              {
                label: t('status'),
                value: <Badge>{enumLabel(t, 'walletStatus', w.status)}</Badge>,
              },
              { label: t('event'), value: <ObjectLabel type="event" id={w.event_id} /> },
            ]}
          />
        </div>
        <h3 className="mt-4 text-sm font-semibold">{t('bracelets')}</h3>
        {w.media.length === 0 ? (
          <p className="text-sm text-ink2">{t('noBracelets')}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line rounded-r2 border border-line text-sm">
            {w.media.map((m) => (
              <li
                key={m.media_id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="flex items-center gap-2">
                  <span>{m.printed_number ?? m.media_id}</span>
                  <Badge>{enumLabel(t, 'mediaStatus', m.status)}</Badge>
                </span>
                <BraceletActions mediaId={m.media_id} walletId={walletId} status={m.status} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function BraceletActions({
  mediaId,
  walletId,
  status,
}: {
  mediaId: string;
  walletId: string;
  status: string;
}) {
  const t = useT(CUSTOMER_WALLET_MESSAGES);
  const tm = useT(MEDIA_MESSAGES);
  const tg = useT(COHERENCE_MESSAGES);
  const { can } = useStaff();
  const qc = useQueryClient();
  const { run } = useMediaAction(mediaId);
  const [open, setOpen] = useState<Op | null>(null);
  const reload = () => void qc.invalidateQueries({ queryKey: ['getWalletOverview', walletId] });
  const allowed = ACTIONS.filter(
    (a) => can(a.op as OperationId) && mediaActionApplies(a.op, status),
  );
  if (allowed.length === 0)
    return (
      <span className="text-xs text-ink3">
        {ACTIONS.some((a) => can(a.op as OperationId)) ? tg('media.noneForStatus') : t('noActions')}
      </span>
    );
  const current = ACTIONS.find((a) => a.op === open);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t('actions')}>
      {allowed.map((a) => (
        <Button
          key={a.op}
          type="button"
          variant={a.destructive ? 'destructive' : 'secondary'}
          onClick={() => setOpen(a.op)}
        >
          {tm(a.label)}
        </Button>
      ))}
      {open && current ? (
        <WriteDialog<unknown>
          key={open}
          title={tm(current.label)}
          destructive={current.destructive}
          summary={<p>{tm(current.summary)}</p>}
          reason={
            open === 'recoverMedia'
              ? undefined
              : { label: tm('reason.label'), required: true, maxLength: 500 }
          }
          run={async (key, reason) => {
            try {
              return await run(open)(key, reason);
            } catch (err) {
              // Statut de départ périmé : le portefeuille affiché l'est aussi, on le relit.
              if (err instanceof ApiFailure && err.status === 409) reload();
              throw err;
            }
          }}
          onDone={() => {
            reload();
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}
