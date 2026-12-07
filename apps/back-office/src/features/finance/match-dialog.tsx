'use client';
import { useState } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import type { components } from '@cashless/contracts';
import { WriteDialog } from '@/components/write-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import type { CursorPage } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { isUuid } from './csv-check';
import { isConflict, localFailure } from './local-failure';
import { financeMessages } from './messages';

export type StatementLine = components['schemas']['StatementLine'];
type Anomaly = components['schemas']['Anomaly'];
type Target = 'transaction' | 'anomaly';

/** Types d'anomalie qu'un relevé peut expliquer (contrat : `StatementLineMatch.anomaly_id`). */
const ANOMALY_KINDS = ['PSP_TOPUP_OVER_LIMIT', 'PSP_TOPUP_NOT_CREDITED', 'PSP_MISMATCH'] as const;

export function MatchDialog({
  line,
  eventId,
  ledgerId,
  onClose,
  onDone,
}: {
  line: StatementLine;
  eventId: string;
  ledgerId: string;
  onClose: () => void;
  onDone: (line: StatementLine) => void;
}) {
  const t = useT(financeMessages);
  const qc = useQueryClient();
  const { can } = useStaff();
  const [target, setTarget] = useState<Target>('transaction');
  const [id, setId] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  // Anomalies ouvertes proposables (filtres `event_id`, `kind`, `status` du contrat) ; sans droit
  // de lecture ou en cas d'échec : aucune proposition, la saisie d'un identifiant reste possible.
  const readable = can('listAnomalies');
  const proposals = useQueries({
    queries: ANOMALY_KINDS.map((kind) => ({
      queryKey: ['listAnomalies', 'match', eventId, kind],
      enabled: readable && target === 'anomaly',
      retry: false,
      queryFn: () =>
        bffGet<CursorPage<Anomaly>>('listAnomalies', {
          event_id: eventId,
          kind,
          status: 'OPEN',
          limit: 50,
        }),
    })),
  }).flatMap((q) => q.data?.data ?? []);

  async function run(idempotencyKey: string): Promise<StatementLine> {
    const problems: string[] = [];
    if (!isUuid(id)) problems.push(t('match.err.uuid'));
    if (!understood) problems.push(t('match.err.understood'));
    if (problems.length > 0) {
      setErrors(problems);
      throw localFailure(400, 'VALIDATION_FAILED'); // aucun appel
    }
    setErrors([]);
    // Exactement l'une des deux cibles, jamais les deux ni aucune.
    const value = id.trim();
    const body = target === 'transaction' ? { transaction_id: value } : { anomaly_id: value };
    try {
      return await bffPost<StatementLine>(
        'matchStatementLine',
        { statement_line_id: String(line.statement_line_id) },
        body,
        { idempotencyKey },
      );
    } catch (err) {
      if (isConflict(err)) {
        // Déjà rapproché : la liste est relue pour montrer la cible rendue par l'API.
        void qc.invalidateQueries({ queryKey: ['listStatementLines'] });
        setErrors([t('match.err.conflict')]);
        throw localFailure(409, 'CONFLICT_STATE');
      }
      throw err;
    }
  }

  function done(result: StatementLine) {
    void qc.invalidateQueries({ queryKey: ['listStatementLines'] });
    void qc.invalidateQueries({ queryKey: ['getLedgerReconciliation', ledgerId] });
    onDone(result);
  }

  return (
    <WriteDialog
      title={t('match.title', { ref: line.external_ref })}
      confirmLabel={t('match.confirm')}
      destructive
      summary={
        <div className="space-y-3">
          <p className="font-medium">{t('match.irreversible')}</p>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">{t('match.target')}</legend>
            {(['transaction', 'anomaly'] as const).map((k) => (
              <label key={k} className="mr-4 inline-flex items-center gap-1 text-sm">
                <input
                  type="radio"
                  name="match-target"
                  checked={target === k}
                  onChange={() => {
                    setTarget(k);
                    setId('');
                  }}
                />
                {t(`match.target.${k}`)}
              </label>
            ))}
          </fieldset>
          <div>
            <Label htmlFor="match-id">{t(`match.id.${target}`)}</Label>
            <Input
              id="match-id"
              autoComplete="off"
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
          </div>
          {target === 'anomaly' && proposals.length > 0 ? (
            <div>
              <Label htmlFor="match-proposals">{t('match.proposals')}</Label>
              <select
                id="match-proposals"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                value=""
                onChange={(e) => setId(e.target.value)}
              >
                <option value="">—</option>
                {proposals.map((a) => (
                  <option key={a.anomaly_id} value={a.anomaly_id}>
                    {`${a.kind} · ${a.anomaly_id}`}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
            />
            <span>{t('match.understood')}</span>
          </label>
          {errors.length > 0 ? (
            <ul role="alert" className="list-disc space-y-1 pl-5 text-xs text-red-700">
              {errors.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          ) : null}
        </div>
      }
      run={run}
      onDone={done}
      onClose={onClose}
    />
  );
}
