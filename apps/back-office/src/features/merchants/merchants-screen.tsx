'use client';
// ORG-06 : commerçants (participations) d'un événement. Le `202` d'une participation est une demande à deux :
// bandeau or avec lien, aucune ligne présentée comme acquise.
import { useBackToEvent } from '@/components/back-to-event';
import Link from 'next/link';
import { useState } from 'react';
import { AccessDenied } from '@/components/access-denied';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { useEvent } from '@/features/events/use-event';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { AddMerchantDialog, type AddOutcome } from './add-merchant-dialog';
import { MERCHANT_MESSAGES } from './messages';

type Participation = components['schemas']['Participation'];

export function MerchantsScreen({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="listParticipations">
      <OperatorOnly eventId={eventId} />
    </RequireOperation>
  );
}

/** Plateforme (`operatorId` vide) : l'API refuse ; aucune requête n'part sans prestataire. */
function OperatorOnly({ eventId }: { eventId: string }) {
  const { operatorId } = useStaff();
  return operatorId ? <Screen eventId={eventId} operatorId={operatorId} /> : <AccessDenied />;
}

function Screen({ eventId, operatorId }: { eventId: string; operatorId: string }) {
  const back = useBackToEvent(eventId);
  const t = useT(MERCHANT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const event = useEvent(eventId);
  const currency = event.data?.currency;
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const list = useCursorList<Participation>('listParticipations', {
    operator_id: operatorId,
    event_id: eventId,
  });
  return (
    <>
      <PageHeader
        title={t('list.title')}
        back={back}
        subtitle={t('list.subtitle')}
        actions={
          can('createParticipation') ? (
            <Button
              type="button"
              onClick={() => {
                setPending(null);
                setAdding(true);
              }}
            >
              {t('list.add')}
            </Button>
          ) : undefined
        }
      />
      {pending ? (
        <Banner tone="gold" className="mb-4">
          {t('pending.text')}{' '}
          <Link className="underline" href={`/${locale}/approvals/${pending}`}>
            {t('pending.link')}
          </Link>
        </Banner>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Participation>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(p) => p.participation_id}
          columns={[
            {
              key: 'merchant',
              header: t('col.merchant'),
              cell: (p) => <ObjectLabel type="merchant" id={p.merchant_id} />,
            },
            { key: 'link', header: t('col.link'), cell: (p) => t(`link.${p.link_type}`) },
            { key: 'mode', header: t('col.mode'), cell: (p) => t(`mode.${p.pitch_fee_mode}`) },
            {
              key: 'fee',
              header: t('col.fee'),
              cell: (p) =>
                currency ? <Money minor={p.pitch_fee} currency={currency} /> : p.pitch_fee,
            },
            {
              key: 'pos',
              header: t('col.pos'),
              cell: (p) => (
                <Link
                  className="text-ink underline"
                  href={`/${locale}/events/${eventId}/merchants/${p.participation_id}`}
                >
                  {t('col.pos.open')}
                </Link>
              ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {adding ? (
        <AddMerchantDialog
          operatorId={operatorId}
          eventId={eventId}
          onDone={(o: AddOutcome) => {
            setAdding(false);
            if (o.kind === 'pending') setPending(o.approvalRequestId);
          }}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
