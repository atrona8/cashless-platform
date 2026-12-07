'use client';
import { useState } from 'react';
import type { components } from '@cashless/contracts';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { payoutsMessages } from './messages';
import { batchFromRequest, type PendingBatch } from './pending-banner';

type Entitlement = components['schemas']['PayoutEntitlement'];
type Line = components['schemas']['PayoutLine'];
const METHODS = ['BANK_TRANSFER', 'WAVE', 'ORANGE_MONEY', 'CASH'] as const;

interface Draft {
  party: string;
  amount: string;
  method: Line['method'];
  dest: string;
}

function toLine(d: Draft, currency: string): Line | null {
  if (!/^[1-9][0-9]*$/.test(d.amount) || !d.party) return null;
  const base = {
    beneficiary_party_id: d.party,
    amount: Number(d.amount),
    currency,
    method: d.method,
  };
  if (d.method === 'CASH') return base;
  const dest = d.dest.trim();
  if (!dest) return null;
  return d.method === 'BANK_TRANSFER' ? { ...base, iban: dest } : { ...base, msisdn: dest };
}

/** Le montant proposé est celui de l'API (`available`) : la personne peut le réduire, jamais le recalculer ici. */
export function BatchRequestDialog({
  ledgerId,
  currency,
  entitlements,
  onClose,
  onPending,
}: {
  ledgerId: string;
  currency: string;
  entitlements: Entitlement[];
  onClose: () => void;
  onPending: (b: PendingBatch) => void;
}) {
  const t = useT(payoutsMessages);
  const tc = useCommonT();
  const first = entitlements[0];
  const [drafts, setDrafts] = useState<Draft[]>(
    first
      ? [{ party: first.party_id, amount: String(first.available), method: 'WAVE', dest: '' }]
      : [],
  );
  const lines = drafts.map((d) => toLine(d, currency));
  const valid = lines.length > 0 && lines.every((l) => l !== null);
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) =>
      bffPost<{ approval_request_id: string; payload?: Record<string, unknown> }>(
        'requestPayoutBatch',
        { ledger_id: ledgerId },
        { lines: lines.filter((l): l is Line => l !== null) },
        { idempotencyKey },
      ),
    { onSuccess: (r) => onPending(batchFromRequest(r)) },
  );
  const { pending, failure, needsReauth } = state;
  const set = (i: number, patch: Partial<Draft>) =>
    setDrafts((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const cls = 'block h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="batch-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4"
    >
      <form
        className="w-full max-w-2xl rounded-r2 bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending && valid) void submit();
        }}
      >
        <h2 id="batch-title" className="mb-2 text-[17px] font-semibold text-ink">
          {t('request.title')}
        </h2>
        <p className="mb-4 text-sm text-ink2">{t('request.help')}</p>
        {drafts.length === 0 ? <p className="text-sm">{t('request.noEntitlement')}</p> : null}
        {drafts.map((d, i) => (
          <fieldset key={i} className="mb-3 space-y-2 rounded-r border border-line p-3">
            <legend className="px-1 text-xs text-ink2">{t('request.line', { n: i + 1 })}</legend>
            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1 text-sm font-medium text-ink">
                <span>{t('request.beneficiary')}</span>
                <select
                  className={cls}
                  value={d.party}
                  onChange={(e) => {
                    const ent = entitlements.find((x) => x.party_id === e.target.value);
                    set(i, { party: e.target.value, amount: String(ent?.available ?? '') });
                  }}
                >
                  {entitlements.map((en) => (
                    <option key={en.party_id} value={en.party_id}>
                      {en.party_kind} {en.party_id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-sm font-medium text-ink">
                <span>{t('request.amount')}</span>
                <Input
                  inputMode="numeric"
                  value={d.amount}
                  disabled={pending}
                  onChange={(e) => set(i, { amount: e.target.value })}
                />
              </label>
              <label className="space-y-1 text-sm font-medium text-ink">
                <span>{t('request.method')}</span>
                <select
                  className={cls}
                  value={d.method}
                  onChange={(e) => set(i, { method: e.target.value as Line['method'], dest: '' })}
                >
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {d.method !== 'CASH' ? (
              <label className="block space-y-1 text-sm font-medium text-ink">
                <span>
                  {d.method === 'BANK_TRANSFER' ? t('request.iban') : t('request.msisdn')}
                </span>
                <Input
                  autoComplete="off"
                  value={d.dest}
                  disabled={pending}
                  onChange={(e) => set(i, { dest: e.target.value })}
                />
              </label>
            ) : null}
            {drafts.length > 1 ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setDrafts((ds) => ds.filter((_, j) => j !== i))}
              >
                {t('request.remove')}
              </Button>
            ) : null}
          </fieldset>
        ))}
        {first ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              setDrafts((ds) => [
                ...ds,
                {
                  party: first.party_id,
                  amount: String(first.available),
                  method: 'WAVE',
                  dest: '',
                },
              ])
            }
          >
            {t('request.add')}
          </Button>
        ) : null}
        {!valid && drafts.length > 0 ? (
          <p className="mt-2 text-xs text-ink3">{t('request.invalid')}</p>
        ) : null}
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {failure && !needsReauth ? (
          <Banner tone="danger" className="mt-3">
            {messageForFailure(failure, tc)}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('request.cancel')}
          </Button>
          <Button type="submit" disabled={pending || !valid}>
            {pending ? t('request.sending') : t('request.send')}
          </Button>
        </div>
      </form>
    </div>
  );
}
