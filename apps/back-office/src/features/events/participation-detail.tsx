'use client';
// ORG-06 (détail) : une participation, modifiable par l'`ORGANIZER_ADMIN` (`updateParticipation`). Sur un événement
// `LIVE`, l'API répond `202` : la demande attend une seconde personne, rien n'est présenté comme appliqué.
import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { useEvent } from '@/features/events/use-event';
import { FieldsDialog, type Field } from '@/features/merchants/fields-dialog';
import { MERCHANT_MESSAGES } from '@/features/merchants/messages';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';

type Participation = Ok<'getParticipation'>;
type Outcome = { approval_request_id: string } | Participation;
type Patch = Record<string, string | number | null>;

/** Les seuls champs modifiés ; la référence ne compte que pour le mode `PREPAID`. */
export function participationPatch(p: Participation, body: Record<string, string | number>): Patch {
  const out: Patch = {};
  if (body.pitch_fee_mode !== undefined && body.pitch_fee_mode !== p.pitch_fee_mode) {
    out.pitch_fee_mode = body.pitch_fee_mode;
  }
  if (body.pitch_fee !== undefined && body.pitch_fee !== p.pitch_fee)
    out.pitch_fee = body.pitch_fee;
  if (body.pitch_fee_mode === 'PREPAID') {
    const next = body.pitch_fee_reference === undefined ? null : String(body.pitch_fee_reference);
    if (next !== (p.pitch_fee_reference ?? null)) out.pitch_fee_reference = next;
  }
  return out;
}

export function useParticipation(operatorId: string, participationId: string) {
  return useQuery({
    queryKey: ['getParticipation', operatorId, participationId],
    queryFn: () =>
      bffGet<Participation>('getParticipation', {
        operator_id: operatorId,
        participation_id: participationId,
      }),
  });
}

export function ParticipationDetail({
  operatorId,
  eventId,
  participationId,
}: {
  operatorId: string;
  eventId: string;
  participationId: string;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const qc = useQueryClient();
  const { can } = useStaff();
  const event = useEvent(eventId);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const q = useParticipation(operatorId, participationId);
  const reload = (): void => void qc.invalidateQueries({ queryKey: ['getParticipation'] });
  if (q.isPending) return <p className="mb-6 text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const p = q.data;
  const currency = event.data?.currency;
  const modes = ['DEDUCT_OR_DEBT', 'PREPAID', 'DEDUCT_CAPPED'].map((m) => ({
    value: m,
    label: t(`mode.${m}`),
  }));
  const fields: Field[] = [
    {
      name: 'pitch_fee_mode',
      label: t('part.mode'),
      kind: 'select',
      required: true,
      options: modes,
    },
    {
      name: 'pitch_fee',
      label: t('part.fee'),
      kind: 'int',
      required: true,
      min: 0,
      hint: t('part.fee.hint'),
    },
    {
      name: 'pitch_fee_reference',
      label: t('part.reference'),
      kind: 'text',
      maxLength: 200,
      showWhen: (v) => v.pitch_fee_mode === 'PREPAID',
    },
  ];
  return (
    <>
      {pending ? (
        <Banner tone="gold" className="mb-4">
          {t('pending.text')}{' '}
          <Link className="underline" href={`/${locale}/approvals/${pending}`}>
            {t('pending.link')}
          </Link>
        </Banner>
      ) : null}
      <Card className="mb-6">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>{t('pd.title')}</CardTitle>
          {can('updateParticipation') ? (
            <Button type="button" variant="secondary" onClick={() => setEditing(true)}>
              {t('pd.edit.open')}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          <KeyValueList
            items={[
              {
                label: t('col.merchant'),
                value: <ObjectLabel type="merchant" id={p.merchant_id} />,
              },
              { label: t('col.link'), value: t(`link.${p.link_type}`) },
              { label: t('col.mode'), value: t(`mode.${p.pitch_fee_mode}`) },
              {
                label: t('col.fee'),
                value: currency ? <Money minor={p.pitch_fee} currency={currency} /> : p.pitch_fee,
              },
              { label: t('pd.f.reference'), value: p.pitch_fee_reference ?? t('none') },
            ]}
          />
        </CardContent>
      </Card>
      {editing ? (
        <FieldsDialog<Outcome | null>
          title={t('pd.edit.title')}
          fields={fields}
          initial={{
            pitch_fee_mode: p.pitch_fee_mode,
            pitch_fee: String(p.pitch_fee),
            pitch_fee_reference: p.pitch_fee_reference ?? '',
          }}
          confirmLabel={t('edit.confirm')}
          conflictMessage={t('edit.conflict')}
          call={async (body, idempotencyKey) => {
            const patch = participationPatch(p, body);
            if (Object.keys(patch).length === 0) return null;
            try {
              return await bffPost<Outcome>(
                'updateParticipation',
                { operator_id: operatorId, participation_id: participationId },
                patch,
                { idempotencyKey },
              );
            } catch (e) {
              if (e instanceof ApiFailure && e.status === 409) reload();
              throw e;
            }
          }}
          onDone={(r) => {
            setEditing(false);
            if (r === null) return;
            // 202 : demande à deux, rien n'est appliqué ; la fiche n'est pas présentée comme modifiée.
            if ('approval_request_id' in r && typeof r.approval_request_id === 'string') {
              void qc.invalidateQueries({ queryKey: ['listApprovalRequests'] });
              setPending(r.approval_request_id);
              return;
            }
            reload();
            void qc.invalidateQueries({ queryKey: ['listParticipations'] });
          }}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </>
  );
}
