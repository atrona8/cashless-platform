'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DataTable } from '@/components/data-table';
import { ObjectLabel } from '@/components/object-label';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CreatePspDialog, parsePrefill } from './create-psp-dialog';
import { PSP_MESSAGES, enumLabel } from './messages';

type Psp = components['schemas']['PspConfiguration'];
export const PSP_TONES: Record<string, BadgeTone> = {
  DRAFT: 'neutral',
  ACTIVE: 'ok',
  SUSPENDED: 'warn',
};

export function PspList({ organizerId }: { organizerId: string }) {
  return (
    <RequireOperation op="listPspConfigurations">
      <List organizerId={organizerId} />
    </RequireOperation>
  );
}

/** Titulaire des fonds : l'organisateur lui-même, sinon le prestataire (nom résolu, 8 caractères, identifiant en title). */
export function HolderLabel({ organizerId, holderId }: { organizerId: string; holderId: string }) {
  return <ObjectLabel type={holderId === organizerId ? 'organizer' : 'operator'} id={holderId} />;
}

function List({ organizerId }: { organizerId: string }) {
  const t = useT(PSP_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const prefill = parsePrefill(useSearchParams());
  const [creating, setCreating] = useState(prefill !== null);
  const [created, setCreated] = useState<string | null>(null);
  const list = useCursorList<Psp>('listPspConfigurations', { organizer_id: organizerId });
  const none = t('none');
  return (
    <>
      <PageHeader
        title={t('list.title')}
        actions={
          can('createPspConfiguration') ? (
            <Button type="button" onClick={() => setCreating(true)}>
              {t('create.open')}
            </Button>
          ) : undefined
        }
      />
      <p className="mb-4 text-sm text-ink2">
        <ObjectLabel type="organizer" id={organizerId} />
      </p>
      {created ? (
        <Banner tone="info" className="mb-4">
          {t('create.done')}{' '}
          <Link className="underline" href={`/${locale}/psp/config/${created}`}>
            {t('create.done.link')}
          </Link>
        </Banner>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Psp>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(p) => p.psp_config_id}
          columns={[
            {
              key: 'method',
              header: t('col.method'),
              cell: (p) => (
                <Link
                  className="text-ink underline"
                  href={`/${locale}/psp/config/${p.psp_config_id}`}
                >
                  <PaymentMethodBadge kind={p.method} label={enumLabel(t, 'method', p.method)} />
                </Link>
              ),
            },
            {
              key: 'provider',
              header: t('col.provider'),
              cell: (p) => (
                <PaymentMethodBadge
                  kind={p.provider}
                  label={enumLabel(t, 'provider', p.provider)}
                />
              ),
            },
            {
              key: 'holder',
              header: t('col.holder'),
              cell: (p) => (
                <HolderLabel organizerId={p.organizer_id} holderId={p.holder_party_id} />
              ),
            },
            {
              key: 'status',
              header: t('col.status'),
              cell: (p) => (
                <Badge tone={PSP_TONES[p.status] ?? 'neutral'}>
                  {enumLabel(t, 'status', p.status)}
                </Badge>
              ),
            },
            {
              key: 'default',
              header: t('col.default'),
              cell: (p) => (p.is_default ? t('yes') : t('no')),
            },
            { key: 'version', header: t('col.version'), cell: (p) => p.version },
            {
              key: 'from',
              header: t('col.validFrom'),
              cell: (p) => (p.valid_from ? <DateTime iso={p.valid_from} /> : none),
            },
            {
              key: 'until',
              header: t('f.validUntil'),
              cell: (p) => (p.valid_until ? <DateTime iso={p.valid_until} /> : none),
            },
            {
              key: 'createdBy',
              header: t('f.createdBy'),
              cell: (p) => <ObjectLabel type="user" id={p.created_by} />,
            },
            {
              key: 'createdAt',
              header: t('f.createdAt'),
              cell: (p) => (p.created_at ? <DateTime iso={p.created_at} /> : none),
            },
            {
              key: 'shortId',
              header: t('col.shortId'),
              cell: (p) => <span title={p.psp_config_id}>{p.psp_config_id.slice(0, 8)}</span>,
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {creating ? (
        <CreatePspDialog
          organizerId={organizerId}
          initial={prefill ?? undefined}
          onDone={(c) => {
            setCreated(c.psp_config_id);
            setCreating(false);
          }}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </>
  );
}
