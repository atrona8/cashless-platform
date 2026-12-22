'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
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
import { JURISDICTION_MESSAGES, enumLabel } from './messages';
import { ProfileForm } from './profile-form';
import { LIMIT_FIELDS, type LimitField } from './profile-write';

const LABELS: Record<LimitField, string> = {
  max_wallet_balance: 'field.maxWalletBalance',
  kyc_threshold: 'field.kycThreshold',
  unidentified_max_balance: 'field.unidentifiedMaxBalance',
  unidentified_monthly_limit: 'field.unidentifiedMonthlyLimit',
  identified_monthly_limit: 'field.identifiedMonthlyLimit',
};

/** Champs connus de `provisional_fields` (§6.3, valeurs provisoires du serveur) : clé technique → message. */
const PROVISIONAL_LABELS: Record<string, string> = {
  ...LABELS,
  breakage_destination: 'field.breakage',
  'rules.taxes': 'prov.rules.taxes',
  default_payout_delay: 'field.defaultPayoutDelay',
  default_payout_day_type: 'field.defaultPayoutDayType',
  payout_delay_max: 'field.payoutDelayMax',
};

export function ProfileDetail({ profileId }: { profileId: string }) {
  return (
    <RequireOperation op="getJurisdictionProfile">
      <Detail profileId={profileId} />
    </RequireOperation>
  );
}

function Detail({ profileId }: { profileId: string }) {
  const t = useT(JURISDICTION_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useStaff();
  const [editing, setEditing] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['getJurisdictionProfile', profileId],
    queryFn: () =>
      bffGet<Ok<'getJurisdictionProfile'>>('getJurisdictionProfile', { profile_id: profileId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const unit = t('unit.minor');
  const amount = (v: number | null | undefined) => (v == null ? t('none') : `${v} ${unit}`);
  return (
    <>
      <PageHeader
        back={{ href: `/${locale}/jurisdictions`, label: t('detail.back') }}
        title={`${t('detail.title')} ${d.country_code}`}
        subtitle={`${t('field.version')} ${d.version}`}
        actions={
          can('createJurisdictionProfileVersion') ? (
            <Button type="button" onClick={() => setEditing(true)}>
              {t('version.open')}
            </Button>
          ) : undefined
        }
      />
      {pendingId ? (
        <Banner tone="gold" className="mb-4">
          {t('pending.title')}{' '}
          <Link className="underline" href={`/${locale}/approvals/${pendingId}`}>
            {t('pending.link')}
          </Link>
        </Banner>
      ) : null}
      <div className="space-y-4">
        <Card>
          <CardContent>
            <KeyValueList
              items={[
                { label: t('field.country'), value: d.country_code },
                { label: t('field.version'), value: d.version },
                { label: t('col.validFrom'), value: <DateTime iso={d.valid_from} /> },
                {
                  label: t('field.breakage'),
                  value: enumLabel(t, 'breakage', d.breakage_destination),
                },
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <h2 className="mb-3 text-sm font-semibold">{t('detail.limits')}</h2>
            <KeyValueList
              items={LIMIT_FIELDS.map((f) => ({ label: t(LABELS[f]), value: amount(d[f]) }))}
            />
          </CardContent>
        </Card>
        {d.default_payout_delay === undefined ? null : (
          <Card>
            <CardContent>
              <h2 className="mb-3 text-sm font-semibold">{t('detail.payout')}</h2>
              <KeyValueList
                items={[
                  {
                    label: t('field.defaultPayoutDelay'),
                    value: d.default_payout_delay ?? t('none'),
                  },
                  {
                    label: t('field.defaultPayoutDayType'),
                    value: d.default_payout_day_type
                      ? t(`dayType.${d.default_payout_day_type}`)
                      : t('none'),
                  },
                  { label: t('field.payoutDelayMax'), value: d.payout_delay_max ?? t('none') },
                ]}
              />
            </CardContent>
          </Card>
        )}
        {d.provisional_fields.length > 0 ? (
          <Card>
            <CardContent>
              <h2 className="mb-3 text-sm font-semibold">{t('detail.provisional')}</h2>
              <ul className="space-y-1 text-sm">
                {d.provisional_fields.map((p) => (
                  <li key={p.field}>
                    {PROVISIONAL_LABELS[p.field] ? (
                      <Badge tone="warn">{t(PROVISIONAL_LABELS[p.field]!)}</Badge>
                    ) : (
                      <>
                        <Badge tone="warn">{t('prov.unknown')}</Badge>{' '}
                        <code className="text-xs text-ink3">{p.field}</code>
                      </>
                    )}{' '}
                    {t('detail.provisional.by', { who: p.confirm_by })}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
        <Card>
          <CardContent>
            <h2 className="mb-1 text-sm font-semibold">{t('detail.rules')}</h2>
            <p className="mb-3 text-xs text-ink3">{t('detail.rules.help')}</p>
            <pre
              aria-label={t('detail.rules')}
              className="overflow-x-auto rounded-r bg-sunk p-3 text-xs text-ink"
            >
              {JSON.stringify(d.rules, null, 2)}
            </pre>
          </CardContent>
        </Card>
      </div>
      {editing ? (
        <ProfileForm
          mode="version"
          current={d}
          onClose={() => setEditing(false)}
          onConflict={() => {
            void qc.invalidateQueries({ queryKey: ['getJurisdictionProfile', profileId] });
            void qc.invalidateQueries({ queryKey: ['listJurisdictionProfiles'] });
          }}
          onDone={(r) => {
            setEditing(false);
            void qc.invalidateQueries({ queryKey: ['listJurisdictionProfiles'] });
            void qc.invalidateQueries({ queryKey: ['listApprovalRequests'] });
            if (r.kind === 'pending') {
              setPendingId(r.approvalRequestId);
            } else {
              void qc.invalidateQueries({ queryKey: ['getJurisdictionProfile', profileId] });
              router.push(`/${locale}/jurisdictions/${r.profile.profile_id}`);
            }
          }}
        />
      ) : null}
    </>
  );
}
