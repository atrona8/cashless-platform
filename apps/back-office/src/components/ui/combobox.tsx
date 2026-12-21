'use client';
// Liste de choix cherchable (ARIA 1.2 : combobox avec listbox). La valeur est toujours une option de la liste :
// le texte tapé ne sert qu'à filtrer, jamais de valeur libre.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { useCommonT } from '@/lib/i18n';
import { Label } from './label';

export interface ComboboxOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

export interface ComboboxProps {
  id: string;
  label: string;
  options: readonly ComboboxOption[];
  value: string | null;
  onChange(value: string | null): void;
  loading?: boolean;
  error?: string | null;
  emptyText: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** Défaut : vrai au-delà de 8 options. Sinon le champ n'accepte aucune frappe. */
  searchable?: boolean;
  /** Recherche côté serveur (listes longues) : appelée 250 ms après la dernière frappe ; plus de filtre local. */
  onSearch?(query: string): void;
}

const SEARCH_DELAY_MS = 250;
const SEARCHABLE_ABOVE = 8;
const MAX_RENDERED = 100;

/** Deux options au même libellé (homonymes) : elles seules portent les 8 premiers caractères de leur identifiant. */
export function distinctLabels(options: readonly ComboboxOption[]): readonly ComboboxOption[] {
  const seen = new Map<string, number>();
  for (const o of options) seen.set(o.label, (seen.get(o.label) ?? 0) + 1);
  if (seen.size === options.length) return options;
  return options.map((o) =>
    o.value && (seen.get(o.label) ?? 0) > 1
      ? { ...o, label: `${o.label} · ${o.value.slice(0, 8)}` }
      : o,
  );
}

const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function Combobox({
  id,
  label,
  options: given,
  value,
  onChange,
  loading = false,
  error = null,
  emptyText,
  placeholder,
  required = false,
  disabled = false,
  searchable,
  onSearch,
}: ComboboxProps) {
  const tc = useCommonT();
  const options = useMemo(() => distinctLabels(given), [given]);
  const canType = searchable ?? options.length > SEARCHABLE_ABOVE;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const blocked = disabled || Boolean(error);
  const listId = `${id}-list`;
  const errorId = `${id}-error`;
  const selected = options.find((o) => o.value === value) ?? null;

  const shown = useMemo(() => {
    if (onSearch || !canType || query.trim() === '') return options;
    const q = fold(query.trim());
    return options.filter((o) => fold(`${o.label} ${o.hint ?? ''}`).includes(q));
  }, [options, query, canType, onSearch]);

  // Recherche serveur : 250 ms après la dernière frappe.
  const searchRef = useRef(onSearch);
  searchRef.current = onSearch;
  useEffect(() => {
    if (!open || !searchRef.current) return;
    const timer = setTimeout(() => searchRef.current?.(query), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query, open]);

  const rendered = shown.slice(0, MAX_RENDERED);
  const hiddenCount = shown.length - rendered.length;

  const firstEnabled = (from: number, step: 1 | -1): number => {
    for (let i = from; i >= 0 && i < rendered.length; i += step)
      if (!rendered[i]?.disabled) return i;
    return -1;
  };

  const openList = (): void => {
    if (blocked || open) return;
    setOpen(true);
    const at = shown.findIndex((o) => o.value === value && !o.disabled);
    setActive(at >= 0 ? at : firstEnabled(0, 1));
  };
  const close = (): void => {
    setOpen(false);
    setQuery('');
    setActive(-1);
  };
  const choose = (opt: ComboboxOption): void => {
    if (opt.disabled) return;
    onChange(opt.value);
    close();
  };

  const move = (step: 1 | -1): void => {
    if (!open) {
      openList();
      return;
    }
    const next = firstEnabled(
      active < 0 ? (step === 1 ? 0 : rendered.length - 1) : active + step,
      step,
    );
    if (next >= 0) setActive(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (blocked) return;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        move(-1);
        break;
      case 'Enter': {
        if (!open) break;
        e.preventDefault(); // la liste ouverte ne soumet pas le formulaire
        const opt = rendered[active];
        if (opt) choose(opt);
        break;
      }
      case 'Escape':
        if (open) {
          e.preventDefault();
          e.stopPropagation(); // ferme la liste seule, pas le dialogue qui la contient
          close();
        }
        break;
      case 'Tab':
        close(); // le focus quitte le champ : la valeur ne change pas
        break;
      default:
    }
  };

  const inputText = open && canType ? query : (selected?.label ?? '');
  const showLoading = loading && !error;
  const showEmpty = open && !loading && !error && shown.length === 0;
  const activeId = open && active >= 0 && rendered[active] ? `${id}-opt-${active}` : undefined;

  return (
    <div className="relative flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </Label>
      <input
        id={id}
        role="combobox"
        type="text"
        autoComplete="off"
        aria-autocomplete={canType ? 'list' : 'none'}
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={activeId}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        readOnly={!canType}
        disabled={disabled}
        placeholder={placeholder}
        value={inputText}
        onChange={(e) => {
          if (!canType || blocked) return;
          setQuery(e.target.value);
          if (!open) {
            setOpen(true);
          }
          setActive(0);
        }}
        onClick={() => (open ? undefined : openList())}
        onKeyDown={onKeyDown}
        onBlur={close}
        className={cn(
          'flex h-9 w-full rounded-r border border-line2 bg-surface px-3 py-1 text-sm text-ink',
          'placeholder:text-ink3 focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-ink',
          'disabled:cursor-not-allowed disabled:opacity-45',
          !canType && 'cursor-pointer',
          error && 'border-red',
        )}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!open || blocked || loading || shown.length === 0}
        className="absolute left-0 right-0 top-full z-40 mt-1 max-h-60 overflow-auto rounded-r border border-line2 bg-surface py-1 text-sm shadow-lg"
      >
        {(open ? rendered : []).map((o, i) => (
          <li
            key={o.value}
            id={`${id}-opt-${i}`}
            role="option"
            aria-selected={o.value === value}
            aria-disabled={o.disabled || undefined}
            // Souris : `mousedown` ne doit pas retirer le focus du champ avant le choix.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(o)}
            onMouseEnter={() => (o.disabled ? undefined : setActive(i))}
            className={cn(
              'flex cursor-pointer items-baseline justify-between gap-3 px-3 py-1.5',
              i === active && 'bg-line',
              o.value === value && 'font-medium',
              o.disabled && 'cursor-not-allowed opacity-45',
            )}
          >
            <span>{o.label}</span>
            {o.hint ? <span className="text-xs text-ink3">{o.hint}</span> : null}
          </li>
        ))}
        {open && hiddenCount > 0 ? (
          <li role="presentation" className="px-3 py-1.5 text-xs text-ink3">
            {tc('combobox.refine', { count: hiddenCount })}
          </li>
        ) : null}
      </ul>
      <div
        aria-live="polite"
        className={cn(showLoading || showEmpty ? 'text-xs text-ink3' : 'sr-only')}
      >
        {showLoading ? tc('loading') : showEmpty ? emptyText : ''}
      </div>
      {error ? (
        <div id={errorId} role="alert" className="text-xs text-red">
          {error}
        </div>
      ) : null}
    </div>
  );
}
