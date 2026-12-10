'use client';
// Choix d'un événement du prestataire de la personne : liste cherchable, jamais de saisie libre.
import { useEffect, useMemo } from 'react';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import { messageForFailure } from '@/lib/errors';
import { ApiFailure } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT } from '@/lib/i18n';

export type PickerEvent = Ok<'getEvent'>;

const toOption = (e: PickerEvent): ComboboxOption => ({
  value: e.event_id,
  label: `${e.name} · ${e.event_id.slice(0, 8)}`,
});

export function EventPicker({
  id,
  label,
  emptyText,
  operatorId,
  value,
  onChange,
  onItems,
}: {
  id: string;
  label: string;
  emptyText: string;
  operatorId: string;
  value: string | null;
  onChange(eventId: string | null): void;
  /** Événements lus, pour retrouver le grand livre ou la devise de celui qui est choisi. */
  onItems?(items: readonly PickerEvent[]): void;
}) {
  const tc = useCommonT();
  const list = useCursorList<PickerEvent>(
    'listEvents',
    { operator_id: operatorId },
    { limit: 100 },
  );
  // La liste complète est nécessaire au choix : on lit les pages suivantes sans attendre une action.
  useEffect(() => {
    if (list.hasMore && !list.loading) list.loadMore();
  }, [list]);
  // `list.items` change d'identité à chaque rendu : on ne signale qu'un changement de contenu.
  const signature = list.items.map((e) => e.event_id).join(',');
  const stable = useMemo(() => list.items, [signature]); // eslint-disable-line react-hooks/exhaustive-deps
  const options = useOptionsFrom(stable, toOption);
  useEffect(() => {
    onItems?.(stable);
  }, [stable, onItems]);
  const error =
    list.error instanceof ApiFailure
      ? messageForFailure(list.error, tc)
      : list.error
        ? tc('errors.generic', { code: 'UNKNOWN' })
        : null;
  return (
    <Combobox
      id={id}
      label={label}
      options={options}
      value={value}
      onChange={onChange}
      loading={list.loading}
      error={error}
      emptyText={emptyText}
    />
  );
}
