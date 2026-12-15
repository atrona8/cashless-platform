'use client';
import { useQuery } from '@tanstack/react-query';
import { AccessDenied } from '@/components/access-denied';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Card, CardContent } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { EntityAdmins } from '@/features/staff/entity-admins';
import { ContractsPanel } from '@/features/contracts/contracts-panel';
import { ORGANIZER_MESSAGES } from './messages';

export function OrganizerDetail({ organizerId }: { organizerId: string }) {
  return (
    <RequireOperation op="getOrganizer">
      <OperatorOnly organizerId={organizerId} />
    </RequireOperation>
  );
}

function OperatorOnly({ organizerId }: { organizerId: string }) {
  const { operatorId } = useStaff();
  return operatorId ? (
    <Detail operatorId={operatorId} organizerId={organizerId} />
  ) : (
    <AccessDenied />
  );
}

function Detail({ operatorId, organizerId }: { operatorId: string; organizerId: string }) {
  const t = useT(ORGANIZER_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['getOrganizer', operatorId, organizerId],
    queryFn: () =>
      bffGet<Ok<'getOrganizer'>>('getOrganizer', {
        operator_id: operatorId,
        organizer_id: organizerId,
      }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const none = t('none');
  return (
    <>
      <PageHeader
        title={d.legal_name}
        subtitle={t('detail.title')}
        back={{ href: `/${locale}/organizers`, label: t('back') }}
      />
      <Card className="mb-6">
        <CardContent className="pt-6">
          <KeyValueList
            items={[
              { label: t('f.legalName'), value: d.legal_name },
              { label: t('f.country'), value: d.country_code ?? none },
              { label: t('f.taxId'), value: d.tax_id ?? none },
              { label: t('f.createdAt'), value: <DateTime iso={d.created_at} /> },
              { label: t('f.id'), value: d.organizer_id },
            ]}
          />
        </CardContent>
      </Card>
      <div className="mb-6">
        <EntityAdmins operatorId={operatorId} role="ORGANIZER_ADMIN" scopeId={organizerId} />
      </div>
      <ContractsPanel kind="organizer" operatorId={operatorId} organizerId={organizerId} />
    </>
  );
}
