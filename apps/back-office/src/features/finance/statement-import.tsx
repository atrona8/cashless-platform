'use client';
import { useState, type ChangeEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { WriteDialog } from '@/components/write-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import {
  CSV_HEADER,
  CSV_MAX_BYTES,
  SOURCE_MAX,
  checkCsv,
  checkSource,
  checkStatementDate,
  parseClosingBalance,
} from './csv-check';
import { isConflict, localFailure } from './local-failure';
import { financeMessages } from './messages';
import type { FinanceEvent } from './use-finance-event';

export type ImportResult = Ok<'importAccountStatement'>;
export interface MoneyAccount {
  account_id: string;
  currency: string;
}

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('read'));
    reader.readAsText(file);
  });
}

const FIELD = 'block h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm';

/** Bouton « Importer un relevé » (masqué sans droit : confort, l'API juge) et son dialogue. */
export function StatementImport({
  event,
  accounts,
  onImported,
}: {
  event: FinanceEvent;
  accounts: readonly MoneyAccount[];
  onImported: (r: ImportResult) => void;
}) {
  const t = useT(financeMessages);
  const { can } = useStaff();
  const [open, setOpen] = useState(false);
  if (!can('importAccountStatement')) return null;
  return (
    <div>
      <Button type="button" disabled={accounts.length === 0} onClick={() => setOpen(true)}>
        {t('import.open')}
      </Button>
      {/* Monté à l'ouverture seulement : clé d'idempotence et formulaire neufs à chaque fois. */}
      {open ? (
        <ImportDialog
          event={event}
          accounts={accounts}
          onClose={() => setOpen(false)}
          onImported={(r) => {
            setOpen(false);
            onImported(r);
          }}
        />
      ) : null}
    </div>
  );
}

function ImportDialog({
  event,
  accounts,
  onClose,
  onImported,
}: {
  event: FinanceEvent;
  accounts: readonly MoneyAccount[];
  onClose: () => void;
  onImported: (r: ImportResult) => void;
}) {
  const t = useT(financeMessages);
  const qc = useQueryClient();
  const [accountId, setAccountId] = useState(accounts[0]?.account_id ?? '');
  const [source, setSource] = useState('');
  const [date, setDate] = useState('');
  const [balance, setBalance] = useState('');
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const account = accounts.find((a) => a.account_id === accountId);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setCsv('');
    setFileName(file?.name ?? '');
    if (!file) return;
    // Taille vérifiée avant la lecture : un fichier trop gros n'est pas chargé en mémoire.
    if (file.size > CSV_MAX_BYTES) {
      setErrors([t('import.err.tooLarge')]);
      return;
    }
    setErrors([]);
    setCsv(await readText(file));
  }

  async function run(idempotencyKey: string): Promise<ImportResult> {
    const problems: string[] = [];
    if (!account) problems.push(t('import.err.account'));
    if (!checkSource(source)) problems.push(t('import.err.source', { max: SOURCE_MAX }));
    const today = new Date().toISOString().slice(0, 10);
    if (!checkStatementDate(date, today)) problems.push(t('import.err.date'));
    const closing = parseClosingBalance(balance);
    if (closing === undefined) problems.push(t('import.err.balance'));
    const csvProblem = checkCsv(csv);
    if (csvProblem) problems.push(t(`import.err.${csvProblem}`, { header: CSV_HEADER }));
    if (problems.length > 0) {
      setErrors(problems);
      throw localFailure(400, 'VALIDATION_FAILED'); // aucun appel
    }
    setErrors([]);
    try {
      return await bffPost<ImportResult>(
        'importAccountStatement',
        {
          ledger_id: event.ledger_id,
          account_id: accountId,
          source: source.trim(),
          statement_date: date,
          closing_balance: String(closing),
        },
        undefined,
        { csv, idempotencyKey },
      );
    } catch (err) {
      if (isConflict(err)) {
        setErrors([t('import.err.conflict')]);
        throw localFailure(409, 'CONFLICT_STATE');
      }
      if (err instanceof ApiFailure && err.status === 422) {
        // Ligne ou champ désigné par l'API : son message est montré, avec le message du code.
        setErrors([t('import.err.rejected'), ...err.fieldErrors.map((f) => f.message)]);
      }
      throw err;
    }
  }

  function onDone(result: ImportResult) {
    setCsv(''); // le CSV n'est pas gardé après l'envoi
    void qc.invalidateQueries({ queryKey: ['getLedgerReconciliation', event.ledger_id] });
    void qc.invalidateQueries({ queryKey: ['listStatementLines'] });
    onImported(result);
  }

  return (
    <WriteDialog
      title={t('import.title')}
      confirmLabel={t('import.confirm')}
      summary={
        <div className="space-y-3">
          <p className="text-xs text-slate-500">{t('import.help', { header: CSV_HEADER })}</p>
          <div>
            <Label htmlFor="import-account">{t('import.account')}</Label>
            <select
              id="import-account"
              className={FIELD}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              {accounts.map((a) => (
                <option key={a.account_id} value={a.account_id}>
                  {`${a.account_id} (${a.currency})`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="import-source">{t('import.source')}</Label>
            <Input
              id="import-source"
              value={source}
              maxLength={SOURCE_MAX}
              onChange={(e) => setSource(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="import-date">{t('import.date')}</Label>
            <Input
              id="import-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="import-balance">
              {t('import.balance', { currency: account?.currency ?? event.currency })}
            </Label>
            <Input
              id="import-balance"
              inputMode="numeric"
              autoComplete="off"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="import-file">{t('import.file')}</Label>
            <input
              id="import-file"
              type="file"
              accept=".csv,text/csv"
              className="block w-full text-sm"
              onChange={(e) => void onFile(e)}
            />
            {fileName ? <p className="mt-1 text-xs text-slate-500">{fileName}</p> : null}
          </div>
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
      onDone={onDone}
      onClose={onClose}
    />
  );
}
