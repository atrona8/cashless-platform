'use client';
// Panneau de détail d'une ligne du journal : champ / avant / après, champs modifiés mis en évidence.
// Tout est du texte (React échappe) ; aucune balise n'est réinterprétée.
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ObjectLabel } from '@/components/object-label';
import { SidePanel } from '@/components/ui/side-panel';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { DateTime } from '@/components/date-time';
import { cn } from '@/lib/cn';
import { useT, useCommonT } from '@/lib/i18n';
import { auditMessages } from './messages';
import { codeLabel, diffRows, showValue } from './audit-labels';
import type { AuditRow } from './audit-row';

function Cell({ present, value }: { present: boolean; value: unknown }) {
  const t = useT(auditMessages);
  if (!present || value === undefined || value === null) {
    return <span className="text-ink3">{t('detail.none')}</span>;
  }
  return (
    <pre className="whitespace-pre-wrap break-words font-mono text-xs">{showValue(value)}</pre>
  );
}

export function AuditDetail({ row, onClose }: { row: AuditRow | null; onClose(): void }) {
  const t = useT(auditMessages);
  const tc = useCommonT();
  const rows = row ? diffRows(row.before, row.after) : [];
  const roleKey = row?.actor_role ? `roles.${row.actor_role}` : '';
  const role = roleKey && tc(roleKey) !== roleKey ? tc(roleKey) : (row?.actor_role ?? '');
  return (
    <SidePanel title={t('detail.title')} open={row !== null} onClose={onClose} width="lg">
      {row ? (
        <div className="space-y-5">
          <p className="text-sm">
            <strong>{codeLabel(t, 'action', row.action)}</strong>
            <span className="text-ink3">
              {' · '}
              {codeLabel(t, 'objectType', row.object_type)}
            </span>
          </p>
          <Table>
            <THead>
              <TR>
                <TH>{t('detail.field')}</TH>
                <TH>{t('detail.before')}</TH>
                <TH>{t('detail.after')}</TH>
              </TR>
            </THead>
            <TBody>
              {rows.length === 0 ? (
                <TR>
                  <TD colSpan={3}>{t('detail.noValues')}</TD>
                </TR>
              ) : (
                rows.map((r) => (
                  <TR key={r.field || '_value'} className={cn(r.changed && 'bg-sunk')}>
                    <TD className="font-mono text-xs">
                      {r.field || t('detail.value')}
                      {r.changed ? (
                        <Badge tone="warn" className="ml-2">
                          {t('detail.changed')}
                        </Badge>
                      ) : null}
                    </TD>
                    <TD>
                      <Cell present={r.hasBefore} value={r.before} />
                    </TD>
                    <TD>
                      <Cell present={r.hasAfter} value={r.after} />
                    </TD>
                  </TR>
                ))
              )}
            </TBody>
          </Table>
          <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="font-semibold">{t('col.date')}</dt>
            <dd>
              <DateTime iso={row.occurred_at} />
            </dd>
            <dt className="font-semibold">{t('col.actor')}</dt>
            <dd>
              {row.actor_id ? <ObjectLabel type="user" id={row.actor_id} /> : t('actor.operations')}
              {role ? <span className="text-ink3">{` · ${role}`}</span> : null}
            </dd>
            <dt className="font-semibold">{t('detail.approver')}</dt>
            <dd>
              {row.approver_id ? (
                <ObjectLabel type="user" id={row.approver_id} />
              ) : (
                t('detail.none')
              )}
            </dd>
            <dt className="font-semibold">{t('col.origin')}</dt>
            <dd>{row.origin ?? t('detail.none')}</dd>
            <dt className="font-semibold">{t('detail.requestId')}</dt>
            <dd className="break-all font-mono text-xs">{row.request_id ?? t('detail.none')}</dd>
            <dt className="font-semibold">{t('detail.auditId')}</dt>
            <dd className="break-all font-mono text-xs">{row.audit_id}</dd>
          </dl>
          <div className="flex justify-end">
            <Button type="button" variant="secondary" onClick={onClose}>
              {t('detail.close')}
            </Button>
          </div>
        </div>
      ) : null}
    </SidePanel>
  );
}
