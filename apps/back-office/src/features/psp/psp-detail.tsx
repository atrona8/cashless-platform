'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ChangeRequestDialog, type ChangeKind, type ChangeResult } from './change-request-dialog';
import { PSP_MESSAGES, enumLabel } from './messages';
import { HolderLabel, PSP_TONES } from './psp-list';

/** Boutons selon le statut lu (confort d'affichage : l'API juge). */
const CHANGES: Record<string, ChangeKind> = {
  DRAFT: 'activate',
  SUSPENDED: 'reactivate',
  ACTIVE: 'suspend',
};

/** Nom de la référence : dernier segment de `psp/<uuid>/<nom>` (le chemin complet n'est pas affiché). */
export function secretName(ref: string): string {
  return ref.slice(ref.lastIndexOf('/') + 1);
}

const replaceQuery = (d: { method: string; provider: string; holder_party_id: string }): string =>
  new URLSearchParams({
    method: d.method,
    provider: d.provider,
    holder: d.holder_party_id,
  }).toString();

export function PspDetail({ pspConfigId }: { pspConfigId: string }) {
  return (
    <RequireOperation op="getPspConfiguration">
      <Detail pspConfigId={pspConfigId} />
    </RequireOperation>
  );
}

function Detail({ pspConfigId }: { pspConfigId: string }) {
  const t = useT(PSP_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const [change, setChange] = useState<ChangeKind | null>(null);
  const [outcome, setOutcome] = useState<ChangeResult | null>(null);
  const q = useQuery({
    queryKey: ['getPspConfiguration', pspConfigId],
    queryFn: () =>
      bffGet<Ok<'getPspConfiguration'>>('getPspConfiguration', { psp_config_id: pspConfigId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const none = t('none');
  const when = (iso: string | null | undefined) => (iso ? <DateTime iso={iso} /> : none);
  const kind = CHANGES[d.status];
  const canChange = kind !== undefined && can('requestPspConfigurationChange');
  return (
    <>
      <PageHeader
        title={`${t('detail.title')} ${enumLabel(t, 'method', d.method)}`}
        subtitle={
          <PaymentMethodBadge kind={d.provider} label={enumLabel(t, 'provider', d.provider)} />
        }
        back={{ href: `/${locale}/psp/${d.organizer_id}`, label: t('back') }}
      />
      {outcome?.kind === 'created' ? (
        <Banner tone="info" className="mb-4">
          {t('change.created')}{' '}
          <Link className="underline" href={`/${locale}/approvals/${outcome.approvalRequestId}`}>
            {t('change.created.link')}
          </Link>
        </Banner>
      ) : null}
      {outcome?.kind === 'conflict' ? (
        <Banner tone="warn" className="mb-4">
          {t('change.conflict')}
        </Banner>
      ) : null}
      {canChange ? (
        <div className="mb-4">
          <Button
            type="button"
            variant={kind === 'suspend' ? 'destructive' : 'default'}
            onClick={() => {
              setOutcome(null);
              setChange(kind);
            }}
          >
            {t(`change.${kind}`)}
          </Button>
        </div>
      ) : null}
      {/* `key` : une clé d'idempotence par action ; fermé si le statut relu ne permet plus la demande. */}
      {change && change === kind ? (
        <ChangeRequestDialog
          key={change}
          pspConfigId={pspConfigId}
          change={change}
          onDone={(r) => {
            setOutcome(r);
            setChange(null);
          }}
          onClose={() => setChange(null)}
        />
      ) : null}
      <Card className="mb-4">
        <CardContent className="pt-6">
          <h2 className="mb-2 text-base font-semibold">{t('replace.title')}</h2>
          <p className="text-sm text-ink2">{t('replace.intro')}</p>
          <ol className="mt-2 list-decimal pl-5 text-sm text-ink2">
            <li>{t('replace.step1')}</li>
            <li>{t('replace.step2')}</li>
            <li>{t('replace.step3')}</li>
          </ol>
          <p className="mt-2 text-xs text-ink3">{t('replace.noInPlace')}</p>
          {can('createPspConfiguration') ? (
            <Link
              className="mt-3 inline-block text-sm underline"
              href={`/${locale}/psp/${d.organizer_id}?${replaceQuery(d)}`}
            >
              {t('replace.open')}
            </Link>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-6">
          <KeyValueList
            items={[
              {
                label: t('col.status'),
                value: (
                  <Badge tone={PSP_TONES[d.status] ?? 'neutral'}>
                    {enumLabel(t, 'status', d.status)}
                  </Badge>
                ),
              },
              { label: t('col.default'), value: d.is_default ? t('yes') : t('no') },
              {
                label: t('f.holder'),
                value: <HolderLabel organizerId={d.organizer_id} holderId={d.holder_party_id} />,
              },
              // Référence rendue par l'API au seul OPERATOR_ADMIN : affichée telle quelle si présente,
              // sinon rien (aucune déduction, aucun message).
              ...(d.secret_ref
                ? [
                    {
                      label: t('f.secretRef'),
                      value: (
                        <>
                          <code>{secretName(d.secret_ref)}</code>
                          <span className="block text-[12.5px] text-ink3">
                            {t('f.secretRef.hint')}
                          </span>
                        </>
                      ),
                    },
                  ]
                : []),
              { label: t('f.complianceRef'), value: d.compliance_ref ?? none },
              { label: t('col.version'), value: d.version },
              { label: t('col.validFrom'), value: when(d.valid_from) },
              { label: t('f.validUntil'), value: when(d.valid_until) },
              { label: t('f.createdBy'), value: <ObjectLabel type="user" id={d.created_by} /> },
              { label: t('f.createdAt'), value: when(d.created_at) },
              {
                label: t('f.approvedBy'),
                value: d.approved_by ? <ObjectLabel type="user" id={d.approved_by} /> : none,
              },
            ]}
          />
        </CardContent>
      </Card>
    </>
  );
}
