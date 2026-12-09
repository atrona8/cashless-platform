'use client';
// Liste de choix d'un objet lu : mémoïsée, triée par libellé selon la langue de l'interface.
import { useMemo } from 'react';
import { useLocale } from '@/lib/i18n';
import type { ComboboxOption } from './combobox';

export function useOptionsFrom<T>(
  items: readonly T[] | undefined,
  toOption: (t: T) => ComboboxOption,
): ComboboxOption[] {
  const locale = useLocale();
  // `toOption` est attendue stable (fonction de module ou useCallback) : sinon la liste est recalculée à chaque rendu.
  return useMemo(() => {
    const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
    return (items ?? [])
      .map(toOption)
      .sort((a, b) => collator.compare(a.label, b.label) || a.value.localeCompare(b.value));
  }, [items, toOption, locale]);
}
