'use client';
// Ajout d'un commerçant à l'événement (ORG-07), en deux temps : le commerçant (existant ou créé), puis sa
// participation. Un commerçant créé reste retenu si la participation est refusée : la reprise ne le recrée pas.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LoadMore } from '@/components/load-more';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import { countryOptions } from '@/features/jurisdictions/reference-options';
import { bffPost } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { FieldsDialog, Overlay, type Field } from './fields-dialog';
import { MERCHANT_MESSAGES } from './messages';

type Merchant = components['schemas']['Merchant'];
type Created = Ok<'createParticipation'> | { approval_request_id: string };
const merchantOption = (m: Merchant) => ({
  value: m.merchant_id,
  label: `${m.legal_name} · ${m.merchant_id.slice(0, 8)}`,
});

export type AddOutcome = { kind: 'created' } | { kind: 'pending'; approvalRequestId: string };

type Step =
  | { kind: 'choose' }
  | { kind: 'new' }
  | { kind: 'participation'; merchantId: string; justCreated: boolean };

export function AddMerchantDialog({
  operatorId,
  eventId,
  onDone,
  onClose,
}: {
  operatorId: string;
  eventId: string;
  onDone: (outcome: AddOutcome) => void;
  onClose: () => void;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const locale = useLocale();
  const qc = useQueryClient();
  const [step, setStep] = useState<Step>({ kind: 'choose' });

  if (step.kind === 'choose') {
    return (
      <ChooseStep
        operatorId={operatorId}
        onPick={(merchantId) => setStep({ kind: 'participation', merchantId, justCreated: false })}
        onNew={() => setStep({ kind: 'new' })}
        onClose={onClose}
      />
    );
  }
  if (step.kind === 'new') {
    const fields: Field[] = [
      {
        name: 'legal_name',
        label: t('merchant.legalName'),
        kind: 'text',
        required: true,
        maxLength: 200,
      },
      {
        name: 'country_code',
        label: t('merchant.country'),
        kind: 'select',
        options: countryOptions(locale),
      },
      { name: 'tax_id', label: t('merchant.taxId'), kind: 'text', maxLength: 64 },
    ];
    return (
      <FieldsDialog<Ok<'createMerchant'>>
        title={t('merchant.title')}
        fields={fields}
        confirmLabel={t('merchant.confirm')}
        call={(body, idempotencyKey) =>
          bffPost<Ok<'createMerchant'>>('createMerchant', { operator_id: operatorId }, body, {
            idempotencyKey,
          })
        }
        onDone={(m) => {
          void qc.invalidateQueries({ queryKey: ['listMerchants'] });
          setStep({ kind: 'participation', merchantId: m.merchant_id, justCreated: true });
        }}
        onClose={onClose}
      />
    );
  }
  const options = [
    { value: 'INTERNAL', label: t('link.INTERNAL') },
    { value: 'EXTERNAL', label: t('link.EXTERNAL') },
  ];
  const modes = ['DEDUCT_OR_DEBT', 'PREPAID', 'DEDUCT_CAPPED'].map((m) => ({
    value: m,
    label: t(`mode.${m}`),
  }));
  const fields: Field[] = [
    { name: 'link_type', label: t('part.linkType'), kind: 'select', required: true, options },
    { name: 'pitch_fee_mode', label: t('part.mode'), kind: 'select', options: modes },
    {
      name: 'pitch_fee',
      label: t('part.fee'),
      kind: 'int',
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
    <FieldsDialog<Created>
      key={step.merchantId}
      title={t('part.title')}
      fields={fields}
      confirmLabel={t('part.confirm')}
      notice={
        step.justCreated ? (
          <Banner tone="success" className="mb-3">
            {t('part.merchantCreated')}
          </Banner>
        ) : undefined
      }
      call={(body, idempotencyKey) =>
        bffPost<Created>(
          'createParticipation',
          { operator_id: operatorId, event_id: eventId },
          { merchant_id: step.merchantId, ...body },
          { idempotencyKey },
        )
      }
      onDone={(r) => {
        // 202 : demande à deux, rien n'est appliqué ; la liste n'est pas rechargée comme acquise.
        if ('approval_request_id' in r && typeof r.approval_request_id === 'string') {
          void qc.invalidateQueries({ queryKey: ['listApprovalRequests'] });
          onDone({ kind: 'pending', approvalRequestId: r.approval_request_id });
          return;
        }
        void qc.invalidateQueries({ queryKey: ['listParticipations'] });
        onDone({ kind: 'created' });
      }}
      onClose={onClose}
    />
  );
}

function ChooseStep({
  operatorId,
  onPick,
  onNew,
  onClose,
}: {
  operatorId: string;
  onPick: (merchantId: string) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const tc = useCommonT();
  const { can } = useStaff();
  const [picked, setPicked] = useState('');
  const canList = can('listMerchants');
  const list = useCursorList<Merchant>(
    'listMerchants',
    { operator_id: canList ? operatorId : undefined },
    { limit: 100 },
  );
  const merchantOptions = useOptionsFrom(list.items, merchantOption);
  return (
    <Overlay title={t('choose.title')} busy={false} onClose={onClose}>
      {canList ? (
        <div className="mb-4">
          <Combobox
            id="merchant-existing"
            label={t('choose.existing')}
            options={merchantOptions}
            value={picked || null}
            onChange={(v) => setPicked(v ?? '')}
            loading={list.loading}
            error={list.error ? t('combo.error') : null}
            emptyText={t('combo.empty')}
          />
          <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
        </div>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          {tc('write.cancel')}
        </Button>
        {can('createMerchant') ? (
          <Button type="button" variant="secondary" onClick={onNew}>
            {t('choose.new')}
          </Button>
        ) : null}
        {canList ? (
          <Button type="button" disabled={picked === ''} onClick={() => onPick(picked)}>
            {t('choose.continue')}
          </Button>
        ) : null}
      </div>
    </Overlay>
  );
}
