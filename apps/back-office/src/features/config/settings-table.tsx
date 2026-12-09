'use client';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ConfigViolation } from '@/lib/api/bff-client';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { useT, type TFunction } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CONFIG_MESSAGES } from './messages';
import { newRowFor, type Row, type RowError } from './rows';
import {
  catalogEntry,
  entriesForLevel,
  notAllowedInProduction,
  PRODUCTION_VALUES,
  regulatingRole,
  type CatalogEntry,
  type ConfigLevelName,
} from './settings-catalog';

/** Valeur lue chez un niveau supérieur (version en vigueur) : la plus proche du niveau affiché l'emporte. */
export type Inherited = ReadonlyMap<string, { value: unknown; level: ConfigLevelName }>;

const asText = (v: unknown): string => JSON.stringify(v) ?? '—';

function useDisplay(t: TFunction) {
  return (entry: CatalogEntry, value: unknown): string => {
    const label = (v: unknown) => t(`enum.${entry.key}.${String(v)}`);
    switch (entry.type.kind) {
      case 'enum':
        return label(value);
      case 'enumSet':
        return Array.isArray(value) ? value.map(label).join(', ') || '—' : asText(value);
      case 'boolean':
        return value === true ? t('bool.true') : t('bool.false');
      case 'amount':
        return String(value);
      default:
        return String(value);
    }
  };
}

/**
 * Réglages du niveau, guidés par le catalogue : on n'ajoute que les clés admises à ce niveau, la saisie suit la
 * nature de la clé (liste, cases, nombre borné, montant, interrupteur). `violations` : refus du serveur par clé.
 */
export function SettingsTable({
  level,
  rows,
  onChange,
  readOnly,
  errors,
  violations,
  inherited,
  inheritedUnknown,
}: {
  level: ConfigLevelName;
  rows: Row[];
  onChange: (rows: Row[]) => void;
  readOnly: boolean;
  errors: Map<number, RowError>;
  violations: ConfigViolation[];
  inherited: Inherited;
  inheritedUnknown: boolean;
}) {
  const t = useT(CONFIG_MESSAGES);
  const { roles } = useStaff();
  const patch = (id: number, p: Partial<Row>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const present = new Set(rows.map((r) => r.key));
  const addable: ComboboxOption[] = entriesForLevel(level)
    .filter((e) => !present.has(e.key) && roles.has(regulatingRole(e, level)))
    .map((e) => ({
      value: e.key,
      label: t(`setting.${e.key}.label`),
      hint: t(`setting.${e.key}.help`),
    }));

  return (
    <div>
      {rows.length === 0 ? <p className="text-sm text-ink2">{t('table.empty')}</p> : null}
      <ul className="space-y-3">
        {rows.map((r) => (
          <SettingRow
            key={r.id}
            row={r}
            level={level}
            readOnly={readOnly}
            error={errors.get(r.id)}
            violations={r.removed ? [] : violations.filter((v) => v.field === r.key)}
            inherited={inherited}
            inheritedUnknown={inheritedUnknown}
            onPatch={(p) => patch(r.id, p)}
            onDiscard={() => onChange(rows.filter((x) => x.id !== r.id))}
          />
        ))}
      </ul>
      {readOnly ? null : (
        <div className="mt-4 max-w-md">
          <Combobox
            id="add-setting"
            label={t('action.add')}
            options={addable}
            value={null}
            emptyText={t('add.none')}
            placeholder={t('add.placeholder')}
            onChange={(key) => {
              const e = key ? catalogEntry(key) : undefined;
              if (e) onChange([...rows, newRowFor(e)]);
            }}
          />
        </div>
      )}
    </div>
  );
}

function SettingRow({
  row: r,
  level,
  readOnly,
  error,
  violations,
  inherited,
  inheritedUnknown,
  onPatch,
  onDiscard,
}: {
  row: Row;
  level: ConfigLevelName;
  readOnly: boolean;
  error: RowError | undefined;
  violations: ConfigViolation[];
  inherited: Inherited;
  inheritedUnknown: boolean;
  onPatch: (p: Partial<Row>) => void;
  onDiscard: () => void;
}) {
  const t = useT(CONFIG_MESSAGES);
  const show = useDisplay(t);
  const tg = useT(COHERENCE_MESSAGES);
  const { roles } = useStaff();
  const entry = catalogEntry(r.key);
  // Clé réglée par un rôle que la personne ne tient pas : l'API répondrait 403 (« qui règle quoi »).
  const setter = entry ? regulatingRole(entry, level) : undefined;
  const notYours = setter !== undefined && !roles.has(setter);
  const lock = readOnly || r.removed || notYours;
  const invalid = error !== undefined || violations.length > 0;
  const id = `setting-${r.id}`;
  const inh = inherited.get(r.key);
  const cap = entry?.cappedBy ? inherited.get(entry.cappedBy) : undefined;
  const capEntry = entry?.cappedBy ? catalogEntry(entry.cappedBy) : undefined;
  const prodWarn = !r.removed && entry && notAllowedInProduction(r.key, r.value);

  return (
    <li
      className={`rounded-r border border-line2 p-3 ${r.removed ? 'line-through opacity-60' : ''}`}
    >
      {entry ? (
        <>
          <div className="max-w-md">
            <Control
              id={id}
              entry={entry}
              row={r}
              lock={lock}
              invalid={invalid}
              onPatch={onPatch}
              t={t}
              label={t(`setting.${r.key}.label`)}
            />
          </div>
          <p className="mt-1 text-xs text-ink2">{t(`setting.${r.key}.help`)}</p>
          {notYours && !readOnly ? (
            <p className="mt-1 text-xs text-ink3">{tg(`config.setBy.${setter}`)}</p>
          ) : null}
          {entry.type.kind === 'amount' ? (
            <p className="mt-1 text-xs text-ink2">{t('amount.help')}</p>
          ) : null}
          <p className="mt-1 text-xs text-ink2">
            {t('ref.default')} :{' '}
            {entry.default === undefined ? t('ref.none') : show(entry, entry.default)}
            {inh ? (
              <>
                {' · '}
                {t('ref.inherited', {
                  level: t(`level.${inh.level}`),
                  value: show(entry, inh.value),
                })}
              </>
            ) : null}
            {inheritedUnknown && !inh ? (
              <>
                {' · '}
                {t('ref.inherited.unknown')}
              </>
            ) : null}
            {entry.type.kind === 'int' ? (
              <>
                {' '}
                {' · '}
                {t('ref.range', { min: entry.type.min, max: entry.type.max })}
              </>
            ) : null}
            {entry.cappedBy && capEntry ? (
              <>
                {' · '}
                {cap
                  ? t('ref.cap', {
                      value: show(capEntry, cap.value),
                      level: t(`level.${cap.level}`),
                    })
                  : t('ref.cap.none', { key: t(`setting.${entry.cappedBy}.label`) })}
              </>
            ) : null}
          </p>
        </>
      ) : (
        <div>
          <p className="text-sm font-medium">
            <code>{r.key}</code> <Badge tone="warn">{t('unknown.badge')}</Badge>
          </p>
          <p className="mt-1 text-xs text-ink2">{t('unknown.help')}</p>
          <p className="mt-1 text-xs">
            <code>{asText(r.value)}</code>
          </p>
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-1 text-xs text-red">
          {t(`error.${error}`)}
        </p>
      ) : null}
      {prodWarn ? (
        <Banner tone="warn" className="mt-2">
          {t('prod.warning', {
            allowed: (PRODUCTION_VALUES[r.key] ?? [])
              .map((v) => t(`enum.${r.key}.${v}`))
              .join(', '),
          })}
        </Banner>
      ) : null}
      {violations.map((v, i) => (
        <p key={i} role="alert" className="mt-1 text-xs text-red">
          {t('violation', {
            rule: v.rule,
            requested: asText(v.requested),
            limit: asText(v.limit),
            source: v.source,
          })}
        </p>
      ))}
      {readOnly || notYours ? null : (
        <div className="mt-2">
          {r.removed ? (
            <Button size="sm" variant="secondary" onClick={() => onPatch({ removed: false })}>
              {t('action.undo')}
            </Button>
          ) : r.isNew ? (
            <Button size="sm" variant="ghost" onClick={onDiscard}>
              {t('action.discard')}
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => onPatch({ removed: true })}>
              {t('action.remove')}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function Control({
  id,
  entry,
  row,
  lock,
  invalid,
  onPatch,
  t,
  label,
}: {
  id: string;
  entry: CatalogEntry;
  row: Row;
  lock: boolean;
  invalid: boolean;
  onPatch: (p: Partial<Row>) => void;
  t: TFunction;
  label: string;
}) {
  const type = entry.type;
  const set = (value: unknown) => onPatch({ value });
  switch (type.kind) {
    case 'enum':
      return (
        <Combobox
          id={id}
          label={label}
          options={type.values.map((v) => ({
            value: v,
            label: t(`enum.${entry.key}.${v}`),
            hint: notAllowedInProduction(entry.key, v) ? t('prod.hint') : undefined,
          }))}
          value={typeof row.value === 'string' ? row.value : null}
          emptyText={t('add.none')}
          disabled={lock}
          onChange={(v) => set(v)}
        />
      );
    case 'enumSet': {
      const chosen = Array.isArray(row.value) ? (row.value as string[]) : [];
      return (
        <fieldset disabled={lock} aria-invalid={invalid}>
          <legend className="text-[13px] font-medium text-ink2">{label}</legend>
          {type.values.map((v) => (
            <label key={v} className="mt-1 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={chosen.includes(v)}
                onChange={(e) =>
                  set(e.target.checked ? [...chosen, v] : chosen.filter((x) => x !== v))
                }
              />
              {t(`enum.${entry.key}.${v}`)}
            </label>
          ))}
        </fieldset>
      );
    }
    case 'boolean':
      return (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            id={id}
            type="checkbox"
            role="switch"
            checked={row.value === true}
            disabled={lock}
            onChange={(e) => set(e.target.checked)}
          />
          {label}
        </label>
      );
    case 'int':
    case 'amount':
      return (
        <div>
          <Label htmlFor={id}>
            {label}
            {type.kind === 'amount' ? ` (${t('amount.unit')})` : ''}
          </Label>
          <Input
            id={id}
            className="mt-1"
            {...(type.kind === 'int'
              ? { type: 'number', min: type.min, max: type.max, step: 1 }
              : { inputMode: 'numeric' as const })}
            value={typeof row.value === 'string' ? row.value : ''}
            disabled={lock}
            aria-invalid={invalid}
            onChange={(e) => set(e.target.value)}
          />
        </div>
      );
  }
}
