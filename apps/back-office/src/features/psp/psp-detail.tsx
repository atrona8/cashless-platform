'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ChangeRequestDialog, type ChangeKind, type ChangeResult } from './change-request-dialog';
import { PSP_MESSAGES, enumLabel } from './messages';
import { PSP_TONES } from './psp-list';

/** Boutons selon le statut lu (confort d'affichage : l'API juge). */
const CHANGES: Record<string, ChangeKind> = {
  DRAFT: 'activate',
  SUSPENDED: 'reactivate',
  ACTIVE: 'suspend',
};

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
  if (q.isPending) return <p className="text-sm text-slate-600">{tc('loading')}</p>;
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
        subtitle={enumLabel(t, 'provider', d.provider)}
        actions={
          <Link
            className="text-sm text-blue-700 underline"
            href={`/${locale}/psp/${d.organizer_id}`}
          >
            {t('back')}
          </Link>
        }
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
      <Card>
        <CardContent className="pt-6">
          <dl className="grid gap-3 sm:grid-cols-2">
            <F label={t('col.status')}>
              <Badge tone={PSP_TONES[d.status] ?? 'neutral'}>
                {enumLabel(t, 'status', d.status)}
              </Badge>
            </F>
            <F label={t('col.default')}>{d.is_default ? t('yes') : t('no')}</F>
            <F label={t('f.holder')}>{d.holder_party_id}</F>
            {/* Référence rendue par l'API au seul OPERATOR_ADMIN : affichée telle quelle si présente, sinon
                rien (aucune déduction, aucun message). */}
            {d.secret_ref ? (
              <F label={t('f.secretRef')}>
                <code>{d.secret_ref}</code>
                <span className="block text-xs text-slate-500">{t('f.secretRef.hint')}</span>
              </F>
            ) : null}
            <F label={t('f.complianceRef')}>{d.compliance_ref ?? none}</F>
            <F label={t('col.version')}>{d.version}</F>
            <F label={t('col.validFrom')}>{when(d.valid_from)}</F>
            <F label={t('f.validUntil')}>{when(d.valid_until)}</F>
            <F label={t('f.createdBy')}>{d.created_by}</F>
            <F label={t('f.createdAt')}>{when(d.created_at)}</F>
            <F label={t('f.approvedBy')}>{d.approved_by ?? none}</F>
          </dl>
        </CardContent>
      </Card>
    </>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}
