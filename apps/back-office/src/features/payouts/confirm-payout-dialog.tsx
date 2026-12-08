'use client';
import { useState } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { payoutsMessages } from './messages';

type Outcome = 'CONFIRMED' | 'FAILED';

export function ConfirmPayoutDialog({
  payoutId,
  onClose,
  onDone,
}: {
  payoutId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT(payoutsMessages);
  const tc = useCommonT();
  const [outcome, setOutcome] = useState<Outcome>('CONFIRMED');
  const [text, setText] = useState('');
  const value = text.trim();
  const valid = outcome === 'CONFIRMED' ? value.length >= 1 : value.length >= 3;
  const body =
    outcome === 'CONFIRMED'
      ? { outcome, external_reference: value }
      : { outcome, failure_reason: value };
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) => bffPost('confirmPayout', { payout_id: payoutId }, body, { idempotencyKey }),
    { onSuccess: () => onDone() },
  );
  const { pending, failure, needsReauth } = state;
  const conflict = failure?.status === 409;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-payout-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
    >
      <form
        className="w-full max-w-md space-y-3 rounded-r2 bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending && valid) void submit();
        }}
      >
        <h2 id="confirm-payout-title" className="text-[17px] font-semibold text-ink">
          {t('confirm.title')}
        </h2>
        <label className="block space-y-1 text-sm font-medium text-ink">
          <span>{t('confirm.outcome')}</span>
          <select
            className="block h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value as Outcome)}
          >
            <option value="CONFIRMED">{t('confirm.outcome.CONFIRMED')}</option>
            <option value="FAILED">{t('confirm.outcome.FAILED')}</option>
          </select>
        </label>
        <label className="block space-y-1 text-sm font-medium text-ink">
          <span>{outcome === 'CONFIRMED' ? t('confirm.reference') : t('confirm.failure')}</span>
          <Input
            value={text}
            maxLength={outcome === 'CONFIRMED' ? 128 : 500}
            disabled={pending}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
        {failure && !needsReauth ? (
          <Banner tone={conflict ? 'warn' : 'danger'}>
            {conflict ? t('confirm.conflict') : messageForFailure(failure, tc)}
          </Banner>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('confirm.cancel')}
          </Button>
          <Button type="submit" disabled={pending || !valid}>
            {pending ? t('confirm.sending') : t('confirm.send')}
          </Button>
        </div>
      </form>
    </div>
  );
}
