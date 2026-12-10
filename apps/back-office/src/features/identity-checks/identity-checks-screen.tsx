'use client';
// OPE-15 (prestataire) et ORG-21 (organisateur, événement obligatoire) : identifications des clients de sa portée.
// Seuls les 4 derniers caractères de la pièce sont rendus par l'API et affichés. Révocation : demande à deux
// personnes, rien n'est révoqué avant l'approbation d'une autre personne. À faire relire (données personnelles).
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { EmptyState } from '@/components/empty-state';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure } from '@/lib/api/bff-client';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { revokeKyc, type KycRevocationRequest } from '@/features/kyc/use-kyc-write';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { EventPicker } from './event-picker';
import { IDENTITY_CHECKS_MESSAGES } from './messages';
import { useKycList, type KycRow } from './use-kyc-list';

const REASON_MIN = 10;
const REASON_MAX = 500;
const STATUSES = ['VERIFIED', 'REVOKED'] as const;
const ID_TYPES = ['NATIONAL_ID', 'PASSPORT', 'RESIDENCE_PERMIT', 'DRIVING_LICENCE', 'OTHER'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SELECT =
  'h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2';

export function IdentityChecksScreen() {
  return (
    <RequireOperation op="listKycVerifications">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(IDENTITY_CHECKS_MESSAGES);
  const { roles, operatorId } = useStaff();
  const operatorMode = roles.has('OPERATOR_ADMIN');
  const fromUrl = useSearchParams()?.get('event') ?? '';
  const [event, setEvent] = useState<string | null>(UUID.test(fromUrl) ? fromUrl : null);
  const [status, setStatus] = useState('');
  const needsEvent = !operatorMode;
  const params = needsEvent
    ? event
      ? { event_id: event, status: status || undefined }
      : null
    : { status: status || undefined };

  return (
    <>
      <PageHeader title={t('title')} />
      <div className="mb-4 flex flex-wrap items-end gap-4">
        {needsEvent ? (
          operatorId === '' ? (
            <Banner tone="info">{t('event.noOperator')}</Banner>
          ) : (
            <div className="min-w-72">
              <EventPicker
                id="kyc-event"
                label={t('event.label')}
                emptyText={t('event.empty')}
                operatorId={operatorId}
                value={event}
                onChange={setEvent}
              />
            </div>
          )
        ) : null}
        <div>
          <Label htmlFor="kyc-status">{t('filter.status')}</Label>
          <select
            id="kyc-status"
            className={SELECT}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{t('filter.all')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {params ? <Checks params={params} /> : <EmptyState text={t('event.required')} />}
    </>
  );
}

function Checks({ params }: { params: { event_id?: string; status?: string } }) {
  const t = useT(IDENTITY_CHECKS_MESSAGES);
  const tg = useT(COHERENCE_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const list = useKycList(params);
  const [revoking, setRevoking] = useState<KycRow | null>(null);
  const [request, setRequest] = useState<KycRevocationRequest | null>(null);
  // Une seule demande ouverte par identification (409 sinon) : celles lancées ici sont marquées en cours.
  const [requested, setRequested] = useState<ReadonlySet<string>>(new Set());
  const canRevoke = can('revokeKycVerification');

  async function runRevoke(id: string, key: string, reason: string) {
    if (reason.length < REASON_MIN) {
      throw new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/reason', message: t('revoke.reasonShort') }],
      });
    }
    return revokeKyc(id, reason, key);
  }

  return (
    <>
      {request ? (
        <Banner tone="info" role="status" className="mb-4">
          <p className="font-medium">{t('revoke.created')}</p>
          <p className="text-sm">{t('revoke.createdText')}</p>
          <Link
            className="text-sm underline"
            href={`/${locale}/approvals/${request.approval_request_id}`}
          >
            {t('revoke.link')}
          </Link>
        </Banner>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {!list.error ? (
        <DataTable<KycRow>
          emptyText={list.loading ? t('loading') : t('empty')}
          rows={list.items}
          rowKey={(r) => r.kyc_verification_id}
          columns={[
            {
              key: 'idType',
              header: t('col.idType'),
              cell: (r) => (ID_TYPES.includes(r.id_type) ? t(`idType.${r.id_type}`) : r.id_type),
            },
            { key: 'country', header: t('col.country'), cell: (r) => r.id_country },
            {
              key: 'last4',
              header: t('col.last4'),
              cell: (r) => <span className="tabular-nums">{`•••• ${r.id_last4}`}</span>,
            },
            {
              key: 'expires',
              header: t('col.expires'),
              cell: (r) => <DateTime iso={r.id_expires_on} long />,
            },
            {
              key: 'status',
              header: t('col.status'),
              cell: (r) => (
                <Badge tone={r.status === 'VERIFIED' ? 'ok' : 'danger'}>
                  {(STATUSES as readonly string[]).includes(r.status)
                    ? t(`status.${r.status}`)
                    : r.status}
                </Badge>
              ),
            },
            {
              key: 'date',
              header: t('col.date'),
              cell: (r) => <DateTime iso={r.verified_at} />,
            },
            {
              key: 'agent',
              header: t('col.agent'),
              cell: (r) => <ObjectLabel type="user" id={r.agent_id} />,
            },
            ...(canRevoke
              ? [
                  {
                    key: 'actions',
                    header: t('col.actions'),
                    cell: (r: KycRow) =>
                      r.status === 'VERIFIED' ? (
                        requested.has(r.kyc_verification_id) ? (
                          <span className="text-xs text-ink3">{tg('kyc.revocationOpen')}</span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setRevoking(r)}
                          >
                            {t('revoke.action')}
                          </Button>
                        )
                      ) : null,
                  },
                ]
              : []),
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {revoking ? (
        <WriteDialog
          key={revoking.kyc_verification_id}
          title={t('revoke.title')}
          summary={t('revoke.summary')}
          reason={{
            label: t('revoke.reason'),
            required: true,
            maxLength: REASON_MAX,
            pointer: '/reason',
          }}
          destructive
          confirmLabel={t('revoke.confirm')}
          run={(key, reason) => runRevoke(revoking.kyc_verification_id, key, reason)}
          onDone={(r) => {
            setRequest(r);
            setRequested((set) => new Set(set).add(revoking.kyc_verification_id));
            setRevoking(null);
          }}
          onClose={() => setRevoking(null)}
        />
      ) : null}
    </>
  );
}
