'use client';
// ORG-13b, modification d'un lot commandé (`updateMediaBatch`) : seuls les champs changés partent (`minProperties: 1`).
import { useRef, useState, type MutableRefObject } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { BATCH_MESSAGES, enumLabel } from './messages';

type Batch = Ok<'getMediaBatch'>;

const SELECT =
  'mt-1 h-9 w-full rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2';
const REUSE = ['SINGLE_USE', 'PERSONAL', 'POOL'] as const;
const DEPOSIT_MODES = ['FROM_BALANCE', 'SEPARATE'] as const;

interface Form {
  quantity: string;
  printRef: string;
  preload: string;
  deposit: string;
  depositMode: string;
  reuse: string;
}

const initial = (b: Batch): Form => ({
  quantity: String(b.quantity),
  printRef: b.print_order_ref ?? '',
  preload: String(b.preload_promo_amount),
  deposit: String(b.deposit_amount),
  depositMode: b.deposit_mode ?? '',
  reuse: b.reuse_policy,
});

function intIn(text: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}

/** Champs saisis ; l'état reste ici pour que le dialogue parent ne se redessine pas à chaque frappe. */
function Fields({
  batch,
  form,
  error,
}: {
  batch: Batch;
  form: MutableRefObject<Form>;
  error: string | null;
}) {
  const t = useT(BATCH_MESSAGES);
  const [v, setV] = useState<Form>(() => initial(batch));
  const set = (patch: Partial<Form>): void => {
    const next = { ...v, ...patch };
    form.current = next;
    setV(next);
  };
  const text = (
    key: 'quantity' | 'printRef' | 'preload' | 'deposit',
    label: string,
    numeric: boolean,
  ) => (
    <div className="mt-3">
      <Label htmlFor={`be-${key}`}>{label}</Label>
      <Input
        id={`be-${key}`}
        value={v[key]}
        inputMode={numeric ? 'numeric' : undefined}
        maxLength={key === 'printRef' ? 200 : undefined}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </div>
  );
  return (
    <div className="text-ink">
      <p className="text-xs text-ink2">{t('edit.hint')}</p>
      {text('quantity', t('edit.quantity'), true)}
      {text('printRef', t('edit.printRef'), false)}
      {text('preload', t('edit.preload'), true)}
      {text('deposit', t('edit.deposit'), true)}
      <div className="mt-3">
        <Label htmlFor="be-depositMode">{t('edit.depositMode')}</Label>
        <select
          id="be-depositMode"
          className={SELECT}
          value={v.depositMode}
          onChange={(e) => set({ depositMode: e.target.value })}
        >
          <option value="">{t('edit.none')}</option>
          {DEPOSIT_MODES.map((m) => (
            <option key={m} value={m}>
              {enumLabel(t, 'depositMode', m)}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-3">
        <Label htmlFor="be-reuse">{t('edit.reuse')}</Label>
        <select
          id="be-reuse"
          className={SELECT}
          value={v.reuse}
          onChange={(e) => set({ reuse: e.target.value })}
        >
          {REUSE.map((m) => (
            <option key={m} value={m}>
              {enumLabel(t, 'reuse', m)}
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function BatchEditDialog({
  batch,
  onDone,
  onClose,
  onConflict,
}: {
  batch: Batch;
  onDone: () => void;
  onClose: () => void;
  onConflict: () => void;
}) {
  const t = useT(BATCH_MESSAGES);
  const { operatorId } = useStaff();
  const form = useRef<Form>(initial(batch));
  const [error, setError] = useState<string | null>(null);

  const run = async (idempotencyKey: string): Promise<Batch> => {
    const f = form.current;
    const body: Record<string, unknown> = {};
    const bad = (): never => {
      setError(t('edit.invalid'));
      throw new ApiFailure({ status: 400, code: 'VALIDATION_FAILED' });
    };
    const quantity = intIn(f.quantity, 1, 1_000_000);
    const preload = intIn(f.preload, 0, Number.MAX_SAFE_INTEGER);
    const deposit = intIn(f.deposit, 0, Number.MAX_SAFE_INTEGER);
    if (quantity === null || preload === null || deposit === null) return bad();
    if (f.printRef.length > 200) return bad();
    if (quantity !== batch.quantity) body.quantity = quantity;
    const ref = f.printRef.trim();
    if (ref !== (batch.print_order_ref ?? '')) body.print_order_ref = ref === '' ? null : ref;
    if (preload !== batch.preload_promo_amount) body.preload_promo_amount = preload;
    // Une caution a toujours un mode, et inversement.
    const mode = deposit > 0 ? f.depositMode : '';
    if (deposit > 0 && mode === '') {
      setError(t('edit.depositMode.required'));
      throw new ApiFailure({ status: 400, code: 'VALIDATION_FAILED' });
    }
    if (deposit !== batch.deposit_amount) body.deposit_amount = deposit;
    if (mode !== (batch.deposit_mode ?? '')) body.deposit_mode = mode === '' ? null : mode;
    if (f.reuse !== batch.reuse_policy) body.reuse_policy = f.reuse;
    if (Object.keys(body).length === 0) {
      setError(t('edit.nothing'));
      throw new ApiFailure({ status: 400, code: 'VALIDATION_FAILED' });
    }
    setError(null);
    try {
      return await bffPost<Batch>(
        'updateMediaBatch',
        { operator_id: operatorId, batch_id: batch.batch_id },
        body,
        { idempotencyKey },
      );
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409) onConflict();
      throw err;
    }
  };

  return (
    <WriteDialog<Batch>
      title={t('edit.title')}
      summary={<Fields batch={batch} form={form} error={error} />}
      confirmLabel={t('edit.confirm')}
      run={run}
      onDone={onDone}
      onClose={onClose}
    />
  );
}
