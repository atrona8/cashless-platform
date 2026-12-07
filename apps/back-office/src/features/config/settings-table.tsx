'use client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import type { ConfigViolation } from '@/lib/api/bff-client';
import { useT } from '@/lib/i18n';
import { CONFIG_MESSAGES } from './messages';
import { newRow, type Row, type RowError, type ValueType } from './rows';

const TYPES: ValueType[] = ['number', 'string', 'boolean', 'json'];

/**
 * Table clé / type / valeur. `violations` : refus du serveur rangés par clé (message sous la ligne).
 * Aucune clé n'est proposée d'office : le contrat n'expose pas le catalogue des réglages.
 */
export function SettingsTable({
  rows,
  onChange,
  readOnly,
  errors,
  violations,
}: {
  rows: Row[];
  onChange: (rows: Row[]) => void;
  readOnly: boolean;
  errors: Map<number, RowError>;
  violations: ConfigViolation[];
}) {
  const t = useT(CONFIG_MESSAGES);
  const patch = (id: number, p: Partial<Row>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const setType = (r: Row, type: ValueType) =>
    patch(r.id, { type, text: type === 'boolean' ? 'true' : r.type === 'boolean' ? '' : r.text });

  return (
    <div>
      <Table>
        <THead>
          <TR>
            <TH>{t('col.key')}</TH>
            <TH>{t('col.type')}</TH>
            <TH>{t('col.value')}</TH>
            {readOnly ? null : <TH>{t('col.actions')}</TH>}
          </TR>
        </THead>
        <TBody>
          {rows.length === 0 ? (
            <TR>
              <TD colSpan={4} className="text-slate-600">
                {t('table.empty')}
              </TD>
            </TR>
          ) : null}
          {rows.map((r) => {
            const err = errors.get(r.id);
            const mine = r.removed ? [] : violations.filter((v) => v.field === r.key);
            const invalid = err !== undefined || mine.length > 0;
            const lock = readOnly || r.removed;
            return (
              <TR key={r.id} className={r.removed ? 'line-through opacity-60' : undefined}>
                <TD>
                  <Input
                    aria-label={t('col.key')}
                    value={r.key}
                    disabled={lock || !r.isNew}
                    aria-invalid={err === 'keyEmpty' || err === 'keyDuplicate'}
                    onChange={(e) => patch(r.id, { key: e.target.value })}
                  />
                </TD>
                <TD>
                  <select
                    aria-label={t('col.type')}
                    className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
                    value={r.type}
                    disabled={lock}
                    onChange={(e) => setType(r, e.target.value as ValueType)}
                  >
                    {TYPES.map((ty) => (
                      <option key={ty} value={ty}>
                        {t(`type.${ty}`)}
                      </option>
                    ))}
                  </select>
                </TD>
                <TD>
                  {r.type === 'boolean' ? (
                    <select
                      aria-label={t('col.value')}
                      className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
                      value={r.text}
                      disabled={lock}
                      aria-invalid={invalid}
                      onChange={(e) => patch(r.id, { text: e.target.value })}
                    >
                      <option value="true">{t('bool.true')}</option>
                      <option value="false">{t('bool.false')}</option>
                    </select>
                  ) : (
                    <Input
                      aria-label={t('col.value')}
                      value={r.text}
                      disabled={lock}
                      aria-invalid={invalid}
                      onChange={(e) => patch(r.id, { text: e.target.value })}
                    />
                  )}
                  {err ? (
                    <p role="alert" className="mt-1 text-xs text-red-700">
                      {t(`error.${err}`)}
                    </p>
                  ) : null}
                  {mine.map((v, i) => (
                    <p key={i} role="alert" className="mt-1 text-xs text-red-700">
                      {t('violation', {
                        rule: v.rule,
                        requested: JSON.stringify(v.requested) ?? '—',
                        limit: JSON.stringify(v.limit) ?? '—',
                        source: v.source,
                      })}
                    </p>
                  ))}
                </TD>
                {readOnly ? null : (
                  <TD>
                    {r.removed ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => patch(r.id, { removed: false })}
                      >
                        {t('action.undo')}
                      </Button>
                    ) : r.isNew ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onChange(rows.filter((x) => x.id !== r.id))}
                      >
                        {t('action.discard')}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => patch(r.id, { removed: true })}
                      >
                        {t('action.remove')}
                      </Button>
                    )}
                  </TD>
                )}
              </TR>
            );
          })}
        </TBody>
      </Table>
      {readOnly ? null : (
        <Button
          className="mt-3"
          variant="secondary"
          size="sm"
          onClick={() => onChange([...rows, newRow()])}
        >
          {t('action.add')}
        </Button>
      )}
    </div>
  );
}
