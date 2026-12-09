'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ObjectLabel } from '@/components/object-label';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { ReasonNote } from '@/features/coherence/reason-note';
import { TagKeyJobsTable } from './tag-key-jobs';
import { KeyActionDialog, RequestOutcome, type RequestResult } from './tag-key-requests';
import { KEY_TONES } from './tag-keys-list';
import { TAG_KEYS_MESSAGES, enumLabel, parseKeyIndex } from './messages';

export function TagKeyDetail({ keyIndex }: { keyIndex: string }) {
  return (
    <RequireOperation op="getTagKey">
      <Guarded raw={keyIndex} />
    </RequireOperation>
  );
}

// Aucune requête sans prestataire, ni avec un index de route invalide (« introuvable »).
function Guarded({ raw }: { raw: string }) {
  const t = useT(TAG_KEYS_MESSAGES);
  const { operatorId } = useStaff();
  const index = parseKeyIndex(raw);
  if (!operatorId) {
    return (
      <Banner tone="warn" className="mb-4">
        {t('noOperator')}
      </Banner>
    );
  }
  if (index === null) {
    return (
      <Banner tone="warn" className="mb-4">
        {t('notFound')}
      </Banner>
    );
  }
  return <Detail operatorId={operatorId} keyIndex={index} />;
}

type Action = 'rotate' | 'retire';

function Detail({ operatorId, keyIndex }: { operatorId: string; keyIndex: number }) {
  const t = useT(TAG_KEYS_MESSAGES);
  const tg = useT(COHERENCE_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const [action, setAction] = useState<Action | null>(null);
  const [outcome, setOutcome] = useState<RequestResult | null>(null);
  const q = useQuery({
    queryKey: ['getTagKey', operatorId, keyIndex],
    queryFn: () =>
      bffGet<Ok<'getTagKey'>>('getTagKey', {
        operator_id: operatorId,
        key_index: String(keyIndex),
      }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const none = t('none');
  // Confort d'affichage (l'API juge) : clé retirée, aucune action ; rotation seulement sur une clé active.
  const allowed: Action[] =
    d.status === 'ACTIVE' ? ['rotate', 'retire'] : d.status === 'DECRYPT_ONLY' ? ['retire'] : [];
  const shown = allowed.filter((a) =>
    can(a === 'rotate' ? 'requestDekRotation' : 'requestTagKeyRetirement'),
  );
  // Refus certains de l'API (409) : clé partagée (seule une clé dédiée se retire), rotation déjà en cours.
  const rotationOpen = d.jobs.some(
    (j) => (j.kind === 'ROTATE_DEK' || j.kind === 'REENCRYPT') && j.status !== 'DONE',
  );
  const blocked = (a: Action): string | null =>
    a === 'retire' && d.scope !== 'DEDICATED'
      ? tg('tagKey.retire.shared')
      : a === 'rotate' && rotationOpen
        ? tg('tagKey.rotate.running')
        : null;
  return (
    <>
      <PageHeader
        title={`${t('detail.title')} ${d.key_index}`}
        back={{ href: `/${locale}/tag-keys`, label: t('back') }}
      />
      <RequestOutcome outcome={outcome} />
      {shown.length > 0 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          {shown.map((a) => (
            <div key={a}>
              <Button
                type="button"
                variant={a === 'retire' ? 'destructive' : 'default'}
                disabled={blocked(a) !== null}
                aria-describedby={blocked(a) ? `tag-key-reason-${a}` : undefined}
                onClick={() => {
                  setOutcome(null);
                  setAction(a);
                }}
              >
                {t(`action.${a}`)}
              </Button>
              {blocked(a) ? (
                <ReasonNote id={`tag-key-reason-${a}`}>{blocked(a) ?? ''}</ReasonNote>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      {/* `key` : une clé d'idempotence par action ; fermé si l'état relu ne permet plus l'action. */}
      {action && shown.includes(action) && blocked(action) === null ? (
        <KeyActionDialog
          key={action}
          operatorId={operatorId}
          keyIndex={keyIndex}
          action={action}
          onDone={(r) => {
            setOutcome(r);
            setAction(null);
          }}
          onClose={() => setAction(null)}
        />
      ) : null}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <KeyValueList
            items={[
              { label: t('col.index'), value: d.key_index },
              {
                label: t('col.status'),
                value: (
                  <Badge tone={KEY_TONES[d.status] ?? 'neutral'}>
                    {enumLabel(t, 'status', d.status)}
                  </Badge>
                ),
              },
              { label: t('col.scope'), value: enumLabel(t, 'scope', d.scope) },
              {
                label: t('col.event'),
                value: d.dedicated_event_id ? (
                  <ObjectLabel type="event" id={d.dedicated_event_id} />
                ) : (
                  none
                ),
              },
              { label: t('col.ref'), value: <code>{d.kms_key_ref_suffix}</code> },
              {
                label: t('f.disabledAt'),
                value: d.kms_disabled_at ? <DateTime iso={d.kms_disabled_at} /> : none,
              },
              { label: t('col.created'), value: <DateTime iso={d.created_at} /> },
            ]}
          />
        </CardContent>
      </Card>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{t('versions.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            emptyText={t('versions.empty')}
            rows={d.data_key_versions}
            rowKey={(v) => String(v.version)}
            columns={[
              { key: 'version', header: t('col.version'), cell: (v) => v.version },
              {
                key: 'status',
                header: t('col.status'),
                cell: (v) => (
                  <Badge tone={KEY_TONES[v.status] ?? 'neutral'}>
                    {enumLabel(t, 'status', v.status)}
                  </Badge>
                ),
              },
              {
                key: 'created',
                header: t('col.created'),
                cell: (v) => <DateTime iso={v.created_at} />,
              },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('jobs.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <TagKeyJobsTable jobs={d.jobs} />
        </CardContent>
      </Card>
    </>
  );
}
