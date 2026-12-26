'use client';
// PLT-13 : demande d'enregistrement d'un virement PSP. Deux étapes : la saisie, puis la confirmation où le montant
// est répété. La demande répond 202 : rien n'est écrit avant l'approbation d'un autre administrateur.
import { useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SidePanel } from '@/components/ui/side-panel';
import { parseAmountMinor } from '@/features/cash-deposits/amount';
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { formatMoney } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { PSP_SETTLEMENT_MESSAGES } from './messages';

export type SettlementRequested = Ok<'requestPspSettlement'>;
export interface PspBalance {
  channel: string;
  label: string;
  balance: number;
}
const REFERENCE_MAX = 200;

export function RequestPanel({
  ledgerId,
  currency,
  psps,
  onClose,
  onDone,
}: {
  ledgerId: string;
  currency: string;
  psps: readonly PspBalance[];
  onClose: () => void;
  onDone: (r: SettlementRequested) => void;
}) {
  const t = useT(PSP_SETTLEMENT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const [channel, setChannel] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [errors, setErrors] = useState<{ psp?: string; amount?: string; reference?: string }>({});
  const psp = psps.find((p) => p.channel === channel);
  const minor = parseAmountMinor(amount, currency);
  const values = useRef({ channel, minor, reference });
  values.current = { channel, minor, reference };
  const { state, submit, reauthenticate, abandon } = useWrite(
    (idempotencyKey) =>
      bffPost<SettlementRequested>(
        'requestPspSettlement',
        { ledger_id: ledgerId },
        {
          channel: values.current.channel,
          amount: values.current.minor,
          bank_reference: values.current.reference.trim(),
        },
        { idempotencyKey },
      ),
    { onSuccess: onDone },
  );
  const { pending, failure, needsReauth } = state;
  const money = (value: number) => formatMoney(value, currency, locale);

  function review(ev: FormEvent): void {
    ev.preventDefault();
    if (reviewing) return;
    const e: typeof errors = {};
    if (!psp) e.psp = t('invalid.psp');
    if (minor === null) e.amount = t('invalid.amount', { currency });
    if (reference.trim() === '') e.reference = t('invalid.reference');
    setErrors(e);
    if (Object.keys(e).length === 0) setReviewing(true);
  }

  const fieldErr = (m: string | undefined) => (
    <div role={m ? 'alert' : undefined} className="mt-1 text-xs text-red">
      {m ?? ''}
    </div>
  );
  // `CONFLICT_STATE` : référence déjà enregistrée. Les autres 409 (idempotence) gardent leur propre texte.
  const refusal =
    failure?.code === 'CONFLICT_STATE'
      ? t('request.conflict')
      : failure?.status === 422
        ? t('request.refused')
        : failure
          ? messageForFailure(failure, tc)
          : '';

  return (
    <SidePanel title={t('request.title')} open onClose={() => !pending && onClose()}>
      <form noValidate autoComplete="off" onSubmit={review} className="space-y-3">
        {reviewing && psp && minor !== null ? (
          <>
            <p className="text-sm text-ink">
              {t('confirm.text', {
                amount: money(minor),
                psp: psp.label,
                reference: reference.trim(),
              })}
            </p>
            {minor > psp.balance ? (
              <Banner tone="warn">{t('confirm.over', { balance: money(psp.balance) })}</Banner>
            ) : null}
          </>
        ) : (
          <>
            <p className="text-sm text-ink2">{t('request.help')}</p>
            <div>
              <Combobox
                id="settlement-psp"
                label={t('field.psp')}
                options={psps.map((p) => ({ value: p.channel, label: p.label }))}
                value={channel}
                onChange={setChannel}
                emptyText={t('field.psp.empty')}
              />
              {fieldErr(errors.psp)}
            </div>
            <div>
              <Label htmlFor="settlement-amount">{t('field.amount', { currency })}</Label>
              <Input
                id="settlement-amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              {fieldErr(errors.amount)}
            </div>
            <div>
              <Label htmlFor="settlement-reference">{t('field.reference')}</Label>
              <Input
                id="settlement-reference"
                value={reference}
                maxLength={REFERENCE_MAX}
                onChange={(e) => setReference(e.target.value)}
              />
              {fieldErr(errors.reference)}
            </div>
          </>
        )}
        {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
        {reviewing && failure && !needsReauth ? <Banner tone="danger">{refusal}</Banner> : null}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('request.cancel')}
          </Button>
          {reviewing && minor !== null ? (
            <>
              <Button
                key="back"
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={() => {
                  abandon();
                  setReviewing(false);
                }}
              >
                {t('request.back')}
              </Button>
              <Button
                key="send"
                type="button"
                disabled={pending}
                // Le second clic d'un double clic sur « Vérifier » ne confirme rien.
                onClick={(e) => {
                  if (e.detail <= 1) void submit();
                }}
              >
                {pending ? t('request.sending') : t('confirm.send', { amount: money(minor) })}
              </Button>
            </>
          ) : (
            <Button key="review" type="submit">
              {t('request.review')}
            </Button>
          )}
        </div>
      </form>
    </SidePanel>
  );
}
