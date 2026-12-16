'use client';
// Nouvelle version des correspondances du prestataire (OPE-19, FR-015) : `createAccountMappingVersion`. Une clé
// d'idempotence par ouverture (`useWrite`), réauthentification récente, `409` : message sans effacer la saisie.
import { useId, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { components } from '@cashless/contracts';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useModalFocus } from '@/components/ui/use-modal-focus';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { ACCOUNT_MAPPINGS_MESSAGES } from './messages';

type Version = components['schemas']['AccountMappingVersion'];
type Mapping = components['schemas']['AccountMapping'];
interface Row {
  purpose: string;
  transaction_type: string;
  debit_account: string;
  credit_account: string;
}
const EMPTY: Row = { purpose: '', transaction_type: '', debit_account: '', credit_account: '' };

export type NewVersionResult = 'created' | 'conflict';

export function NewVersionDialog({
  operatorId,
  base,
  onDone,
  onClose,
}: {
  operatorId: string;
  /** Lignes de la version courante, reprises comme point de départ. */
  base: readonly Mapping[];
  onDone: (r: NewVersionResult) => void;
  onClose: () => void;
}) {
  const t = useT(ACCOUNT_MAPPINGS_MESSAGES);
  const tc = useCommonT();
  const qc = useQueryClient();
  const id = useId();
  const [validFrom, setValidFrom] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>(
    base.length > 0
      ? base.map((m) => ({
          purpose: m.purpose,
          transaction_type: m.transaction_type ?? '',
          debit_account: m.debit_account,
          credit_account: m.credit_account,
        }))
      : [{ ...EMPTY }],
  );
  const [localError, setLocalError] = useState(false);
  const [conflict, setConflict] = useState(false);
  const form = useRef({ validFrom, rows });
  form.current = { validFrom, rows };
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const root = useRef<HTMLDivElement>(null);

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<NewVersionResult> => {
      const f = form.current;
      const body: Pick<Version, 'entity_party_id' | 'valid_from' | 'mappings'> = {
        entity_party_id: operatorId,
        valid_from: f.validFrom ?? '',
        mappings: f.rows.map((r) => ({
          purpose: r.purpose.trim(),
          transaction_type: r.transaction_type.trim() === '' ? null : r.transaction_type.trim(),
          debit_account: r.debit_account.trim(),
          credit_account: r.credit_account.trim(),
        })),
      };
      try {
        await bffPost<Version>('createAccountMappingVersion', { operator_id: operatorId }, body, {
          idempotencyKey,
        });
        void qc.invalidateQueries({ queryKey: ['listAccountMappings'] });
        return 'created';
      } catch (err) {
        if (err instanceof ApiFailure && err.status === 409) {
          void qc.invalidateQueries({ queryKey: ['listAccountMappings'] });
          setConflict(true); // message ; le dialogue et la saisie restent
        }
        throw err;
      }
    },
    { onSuccess: (r) => onDoneRef.current(r) },
  );
  const { pending, failure, needsReauth } = state;
  useModalFocus(root, onClose, !pending);

  const set = (i: number, patch: Partial<Row>): void =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const complete =
    validFrom !== null &&
    validFrom !== '' &&
    rows.length > 0 &&
    rows.every((r) => r.purpose.trim() && r.debit_account.trim() && r.credit_account.trim());
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (pending) return;
    if (!complete) {
      setLocalError(true); // aucun appel
      return;
    }
    setLocalError(false);
    setConflict(false);
    void submit();
  };
  const showFailure = failure !== null && !needsReauth;

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        className="max-h-[90vh] w-full max-w-[760px] overflow-y-auto rounded-r2 bg-surface p-6"
        onSubmit={onSubmit}
        autoComplete="off"
        noValidate
      >
        <h2 id={`${id}-title`} className="mb-2 text-[17px] font-semibold">
          {t('form.title')}
        </h2>
        <p className="mb-4 text-sm text-ink2">{t('form.summary')}</p>
        <DateField
          id={`${id}-from`}
          label={t('form.validFrom')}
          value={validFrom}
          onChange={setValidFrom}
          required
          disabled={pending}
        />
        {rows.map((r, i) => (
          <fieldset key={i} className="mt-4 rounded-r border border-line2 p-3">
            <legend className="px-1 text-sm font-medium">{t('form.line', { n: i + 1 })}</legend>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ['purpose', 'col.purpose'],
                  ['transaction_type', 'col.transactionType'],
                  ['debit_account', 'col.debit'],
                  ['credit_account', 'col.credit'],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="flex flex-col gap-1.5">
                  <Label htmlFor={`${id}-${i}-${field}`}>{t(label)}</Label>
                  <Input
                    id={`${id}-${i}-${field}`}
                    value={r[field]}
                    maxLength={64}
                    disabled={pending}
                    onChange={(e) => set(i, { [field]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            {rows.length > 1 ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="mt-2"
                disabled={pending}
                aria-label={`${t('form.remove')} ${i + 1}`}
                onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
              >
                {t('form.remove')}
              </Button>
            ) : null}
          </fieldset>
        ))}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-3"
          disabled={pending}
          onClick={() => setRows((rs) => [...rs, { ...EMPTY }])}
        >
          {t('form.add')}
        </Button>
        {localError ? (
          <Banner tone="danger" className="mt-3">
            {t('form.required')}
          </Banner>
        ) : null}
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {showFailure ? (
          <Banner tone={conflict ? 'warn' : 'danger'} className="mt-3">
            {conflict
              ? t('conflict')
              : failure.status === 422
                ? t('invalid')
                : messageForFailure(failure, tc)}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {tc('write.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tc('write.sending') : t('form.confirm')}
          </Button>
        </div>
      </form>
    </div>
  );
}
