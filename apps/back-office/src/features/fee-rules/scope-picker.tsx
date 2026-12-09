'use client';
// Choix de l'objet d'une portée par son nom (jamais par saisie d'un identifiant) : contrat (via l'organisateur),
// événement, participation (via l'événement, nommée par son commerçant), configuration de paiement (via l'organisateur).
import { useMemo, useState } from 'react';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { useBoundedItems } from '@/lib/api/bounded-count';
import type { BffOperationId } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { FEE_RULES_MESSAGES } from './messages';

type Rec = Record<string, unknown>;
const short = (id: string): string => id.slice(0, 8);
const str = (r: Rec, k: string): string => (typeof r[k] === 'string' ? (r[k] as string) : '');

function options(items: readonly Rec[] | undefined, idKey: string, label: (r: Rec) => string) {
  const out: ComboboxOption[] = [];
  for (const r of items ?? []) {
    const id = str(r, idKey);
    if (id) out.push({ value: id, label: `${label(r) || id} · ${short(id)}` });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

function useChoices(op: BffOperationId, params: Record<string, string>, enabled: boolean) {
  const q = useBoundedItems<Rec>(op, params, { enabled });
  return { items: q.data?.items, loading: enabled && q.isPending, failed: enabled && q.isError };
}

export function ScopePicker({
  scopeType,
  value,
  onChange,
  disabled,
  idPrefix,
}: {
  scopeType: string;
  value: string | null;
  onChange(v: string | null): void;
  disabled?: boolean;
  idPrefix: string;
}) {
  const t = useT(FEE_RULES_MESSAGES);
  const { operatorId } = useStaff();
  const op = { operator_id: operatorId };
  const [parent, setParent] = useState<string | null>(null);
  const needsOrganizer = scopeType === 'OPERATOR_CONTRACT' || scopeType === 'PSP_CONFIGURATION';
  const needsEvent = scopeType === 'PARTICIPATION';
  const isEvent = scopeType === 'EVENT';
  const organizers = useChoices('listOrganizers', op, needsOrganizer);
  const events = useChoices('listEvents', op, needsEvent || isEvent);
  const merchants = useChoices('listMerchants', op, needsEvent);
  const contracts = useChoices(
    'listOrganizerContracts',
    { ...op, organizer_id: parent ?? '' },
    scopeType === 'OPERATOR_CONTRACT' && Boolean(parent),
  );
  const psps = useChoices(
    'listPspConfigurations',
    { organizer_id: parent ?? '' },
    scopeType === 'PSP_CONFIGURATION' && Boolean(parent),
  );
  const participations = useChoices(
    'listParticipations',
    { ...op, event_id: parent ?? '' },
    needsEvent && Boolean(parent),
  );

  const organizerOpts = useMemo(
    () => options(organizers.items, 'organizer_id', (r) => str(r, 'legal_name')),
    [organizers.items],
  );
  const eventOpts = useMemo(
    () => options(events.items, 'event_id', (r) => str(r, 'name')),
    [events.items],
  );
  const merchantNames = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of merchants.items ?? []) m.set(str(r, 'merchant_id'), str(r, 'legal_name'));
    return m;
  }, [merchants.items]);
  const leaf = useMemo(() => {
    if (isEvent) return eventOpts;
    if (scopeType === 'OPERATOR_CONTRACT')
      return options(
        contracts.items,
        'contract_id',
        (r) => `${t('picker.contract')} v${r.version}`,
      );
    if (scopeType === 'PSP_CONFIGURATION')
      return options(
        psps.items,
        'psp_config_id',
        (r) => `${str(r, 'method')} ${str(r, 'provider')}`,
      );
    return options(
      participations.items,
      'participation_id',
      (r) => merchantNames.get(str(r, 'merchant_id')) ?? '',
    );
  }, [
    isEvent,
    scopeType,
    eventOpts,
    contracts.items,
    psps.items,
    participations.items,
    merchantNames,
    t,
  ]);

  const parentOpts = needsOrganizer ? organizerOpts : eventOpts;
  const parentSrc = needsOrganizer ? organizers : events;
  const leafSrc = isEvent
    ? events
    : scopeType === 'OPERATOR_CONTRACT'
      ? contracts
      : scopeType === 'PSP_CONFIGURATION'
        ? psps
        : participations;
  const failed = (s: { failed: boolean }): string | null => (s.failed ? t('picker.error') : null);
  return (
    <>
      {needsOrganizer || needsEvent ? (
        <Combobox
          id={`${idPrefix}-parent`}
          label={t(needsOrganizer ? 'picker.organizer' : 'picker.event')}
          options={parentOpts}
          value={parent}
          onChange={(v) => {
            setParent(v);
            onChange(null);
          }}
          loading={parentSrc.loading}
          error={failed(parentSrc)}
          emptyText={t('picker.empty')}
          placeholder={t('picker.placeholder')}
          disabled={disabled}
          required
        />
      ) : null}
      {isEvent || parent ? (
        <Combobox
          id={`${idPrefix}-object`}
          label={t(`picker.object.${scopeType}`)}
          options={leaf}
          value={value}
          onChange={onChange}
          loading={leafSrc.loading}
          error={failed(leafSrc)}
          emptyText={t('picker.empty')}
          placeholder={t('picker.placeholder')}
          disabled={disabled}
          required
        />
      ) : null}
    </>
  );
}
