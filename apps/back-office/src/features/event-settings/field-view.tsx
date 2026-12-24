'use client';
// Un champ de réglage : saisie si la clé est à l'organisateur et modifiable, sinon valeur en lecture seule.
import { Combobox } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useT } from '@/lib/i18n';
import type { FieldDef } from './fields';
import { EVENT_SETTINGS_MESSAGES as M } from './messages';

function show(v: unknown, empty: string): string {
  if (v === null || v === undefined || v === '') return empty;
  if (Array.isArray(v)) return v.join(', ');
  return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
    ? String(v)
    : JSON.stringify(v);
}

export function FieldView({
  def,
  editable,
  value,
  error,
  disabled,
  hint,
  showReadonly,
  choices,
  onChange,
}: {
  def: FieldDef;
  editable: boolean;
  value: unknown;
  error: string | undefined;
  disabled: boolean;
  hint?: string;
  /** Étiquette « lecture seule » : par défaut pour les clés qui ne sont pas à l'organisateur. */
  showReadonly?: boolean;
  /** Valeurs nommées d'un champ de référence (législation, contrat) : liste de choix au lieu d'un identifiant. */
  choices?: readonly { value: string; label: string }[];
  onChange: (v: unknown) => void;
}) {
  const t = useT(M);
  const id = `es-${def.key}`;
  const label = t(`field.${def.key}`);
  const err = (
    <div role={error ? 'alert' : undefined} className="mt-1 text-xs text-red">
      {error ?? ''}
    </div>
  );

  if (!editable) {
    return (
      <div className="grid gap-1 sm:grid-cols-3">
        <span className="text-[13px] font-medium text-ink2">{label}</span>
        <span
          className="font-medium break-all text-ink sm:col-span-2"
          data-testid={`ro-${def.key}`}
        >
          {choices?.find((c) => c.value === value)?.label ?? show(value, t('empty'))}
          {(showReadonly ?? !def.organizer) ? (
            <span className="ml-2 text-xs font-normal text-ink3">{t('readonly')}</span>
          ) : null}
        </span>
        {hint ? <span className="text-xs text-ink3 sm:col-span-3">{hint}</span> : null}
      </div>
    );
  }

  if (choices && choices.length > 0) {
    const current = value === null || value === undefined ? '' : String(value);
    return (
      <div>
        <Combobox
          id={id}
          label={label}
          options={[...(def.nullable ? [{ value: '', label: t('choice.none') }] : []), ...choices]}
          value={current}
          onChange={(v) => onChange(v ? v : def.nullable ? null : '')}
          placeholder={t('empty')}
          emptyText={t('combo.empty')}
          disabled={disabled}
        />
        {err}
      </div>
    );
  }

  if (def.kind === 'modes') {
    const set = new Set(Array.isArray(value) ? value.map(String) : []);
    return (
      <fieldset>
        <legend className="mb-1 text-[13px] font-medium text-ink2">{label}</legend>
        <div className="flex flex-wrap gap-4">
          {(def.options ?? []).map((o) => (
            <label key={o} className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={set.has(o)}
                disabled={disabled}
                onChange={(e) => {
                  const next = new Set(set);
                  if (e.target.checked) next.add(o);
                  else next.delete(o);
                  onChange((def.options ?? []).filter((x) => next.has(x)));
                }}
              />
              {t(`opt.${o}`)}
            </label>
          ))}
        </div>
        {err}
      </fieldset>
    );
  }

  if (def.kind === 'select' && (def.options ?? []).length > 8) {
    const current = value === null || value === undefined || value === '' ? null : String(value);
    return (
      <div>
        <Combobox
          id={id}
          label={label}
          options={(def.options ?? []).map((o) => ({ value: o, label: t(`opt.${o}`) }))}
          value={current}
          onChange={(v) => onChange(v ?? '')}
          placeholder={t('empty')}
          emptyText={t('combo.empty')}
          disabled={disabled}
        />
        {err}
      </div>
    );
  }

  if (def.kind === 'select') {
    return (
      <div>
        <Label htmlFor={id}>{label}</Label>
        <select
          id={id}
          value={String(value ?? '')}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 flex h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm"
        >
          {value === null || value === undefined || value === '' ? (
            <option value="">{t('empty')}</option>
          ) : null}
          {(def.options ?? []).map((o) => (
            <option key={o} value={o}>
              {t(`opt.${o}`)}
            </option>
          ))}
        </select>
        {err}
      </div>
    );
  }

  if (def.kind === 'datetime') {
    return (
      <div>
        <DateField
          id={id}
          kind="datetime"
          label={`${label} ${t('utc')}`}
          value={typeof value === 'string' && value !== '' ? value.slice(0, 16) : null}
          onChange={(v) => onChange(v === null ? null : `${v}:00Z`)}
          disabled={disabled}
          error={error ?? null}
        />
      </div>
    );
  }

  const text = value === null || value === undefined ? '' : String(value);
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className="mt-1"
        type="text"
        inputMode={def.kind === 'int' ? 'numeric' : undefined}
        value={text}
        disabled={disabled}
        autoComplete="off"
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => {
          const v = e.target.value;
          if (def.kind === 'int') onChange(/^\d+$/.test(v) ? Number(v) : v);
          else onChange(v === '' && def.nullable ? null : v);
        }}
      />
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-ink3">
          {hint}
        </p>
      ) : null}
      {err}
    </div>
  );
}
