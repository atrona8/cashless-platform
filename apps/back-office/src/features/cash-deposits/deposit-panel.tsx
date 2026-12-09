'use client';
// ORG-23 : demande de dépôt en banque des espèces d'un grand livre (deux personnes : 202, rien n'est exécuté).
import { useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SidePanel } from '@/components/ui/side-panel';
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { parseAmountMinor } from './amount';
import { CASH_DEPOSITS_MESSAGES } from './messages';

export type DepositRequested = Ok<'requestCashDeposit'>;
const REFERENCE_MAX = 200;

export function DepositPanel({
  ledgerId,
  currency,
  onClose,
  onDone,
}: {
  ledgerId: string;
  currency: string;
  onClose: () => void;
  onDone: (r: DepositRequested) => void;
}) {
  const t = useT(CASH_DEPOSITS_MESSAGES);
  const tc = useCommonT();
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; reference?: string }>({});
  const values = useRef({ amount, reference });
  values.current = { amount, reference };
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) => {
      const minor = parseAmountMinor(values.current.amount, currency) as number;
      return bffPost<DepositRequested>(
        'requestCashDeposit',
        { ledger_id: ledgerId },
        { amount: minor, bank_reference: values.current.reference.trim() },
        { idempotencyKey },
      );
    },
    { onSuccess: onDone },
  );
  const { pending, failure, needsReauth } = state;

  async function onSubmit(ev: FormEvent): Promise<void> {
    ev.preventDefault();
    if (pending) return;
    const e: { amount?: string; reference?: string } = {};
    if (parseAmountMinor(amount, currency) === null) e.amount = t('invalid.amount', { currency });
    if (reference.trim() === '') e.reference = t('invalid.reference');
    setErrors(e);
    if (Object.keys(e).length > 0) return; // aucun appel
    await submit();
  }

  const apiAmount = failure?.fieldErrors.find((f) => f.pointer === '/amount')?.message;
  const apiRef = failure?.fieldErrors.find((f) => f.pointer === '/bank_reference')?.message;
  const fieldErr = (m: string | undefined) => (
    <div role={m ? 'alert' : undefined} className="mt-1 text-xs text-red">
      {m ?? ''}
    </div>
  );

  return (
    <SidePanel title={t('request.title')} open onClose={() => !pending && onClose()}>
      <form
        noValidate
        autoComplete="off"
        onSubmit={(ev) => void onSubmit(ev)}
        className="space-y-3"
      >
        <p className="text-sm text-ink2">{t('request.help')}</p>
        <div>
          <Label htmlFor="deposit-amount">{t('field.amount', { currency })}</Label>
          <Input
            id="deposit-amount"
            inputMode="decimal"
            value={amount}
            disabled={pending}
            onChange={(e) => setAmount(e.target.value)}
          />
          {fieldErr(errors.amount ?? apiAmount)}
        </div>
        <div>
          <Label htmlFor="deposit-reference">{t('field.reference')}</Label>
          <Input
            id="deposit-reference"
            value={reference}
            maxLength={REFERENCE_MAX}
            disabled={pending}
            onChange={(e) => setReference(e.target.value)}
          />
          {fieldErr(errors.reference ?? apiRef)}
        </div>
        {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
        {failure && !needsReauth && !apiAmount && !apiRef ? (
          <Banner tone="danger">{messageForFailure(failure, tc)}</Banner>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('request.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t('request.sending') : t('request.confirm')}
          </Button>
        </div>
      </form>
    </SidePanel>
  );
}
