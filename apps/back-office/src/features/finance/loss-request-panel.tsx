'use client';
// ADR-351 : demande de perte d'un achat « Autre » (deux personnes : 202, rien n'est écrit avant l'approbation par une
// autre personne). Le corps ne porte que le montant et le motif : l'API lit le reste en base.
import { useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Money } from '@/components/money';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SidePanel } from '@/components/ui/side-panel';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { formatMoney } from '@/lib/format';
import { useCommonT, useLocale, useT, type TFunction } from '@/lib/i18n';
import { amountText, checkLoss, REASON_MAX, type LossError } from './loss-input';
import { financeMessages } from './messages';

export type LossRequested = Ok<'requestOtherPaymentLoss'>;
export type Gap = Ok<'listOtherPaymentGaps'>['data'][number];

const BY_STATUS: Record<number, string> = {
  403: 'loss.err.forbidden',
  404: 'loss.err.notFound',
  409: 'loss.err.conflict',
  422: 'loss.err.unprocessable',
};

function failureText(f: ApiFailure, t: TFunction, tc: TFunction): string {
  // Premier envoi encore en traitement : phrase commune, pas un refus.
  const key = f.code === 'IDEMPOTENCY_KEY_IN_PROGRESS' ? undefined : BY_STATUS[f.status];
  return key ? t(key) : messageForFailure(f, tc);
}

export function LossRequestPanel({
  gap,
  currency,
  onClose,
  onConflict,
  onDone,
}: {
  gap: Gap;
  currency: string;
  onClose: () => void;
  /** Refus `409` : la liste affichée n'est plus à jour. */
  onConflict: () => void;
  onDone: (r: LossRequested) => void;
}) {
  const t = useT(financeMessages);
  const tc = useCommonT();
  const locale = useLocale();
  // Maximum dit par le serveur (ADR-477) ; ancien serveur : le montant de l'achat.
  const max = Math.min(gap.loss_max_amount || gap.amount, gap.amount);
  const [amount, setAmount] = useState(() => amountText(max, currency));
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ amount?: LossError; reason?: LossError }>({});
  const values = useRef({ amount, reason });
  values.current = { amount, reason };
  const purchase = { amount: max, currency };
  /** Contrôle la saisie courante et montre ses erreurs ; sans corps : rien à envoyer. */
  const check = () => {
    const checked = checkLoss(values.current, purchase);
    setErrors({ amount: checked.amount, reason: checked.reason });
    return checked.body;
  };
  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey) => {
      // Recontrôlé à chaque envoi : la reprise après réauthentification ne passe pas par le formulaire.
      const body = check();
      if (!body) throw new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' });
      return bffPost<LossRequested>(
        'requestOtherPaymentLoss',
        { ledger_id: gap.ledger_id, other_payment_id: gap.other_payment_id },
        body,
        { idempotencyKey },
      ).catch((err: unknown) => {
        if (err instanceof ApiFailure && err.status === 409) onConflict();
        throw err;
      });
    },
    { onSuccess: onDone },
  );
  const { pending, failure, needsReauth } = state;

  async function onSubmit(ev: FormEvent): Promise<void> {
    ev.preventDefault();
    if (pending) return;
    if (!check()) return; // aucun appel
    await submit();
  }

  const fieldError = (id: string, code: LossError | undefined) => (
    <div id={id} role={code ? 'alert' : undefined} className="mt-1 text-xs text-red">
      {code === 'amountMax' && max < gap.amount
        ? t('loss.invalid.amountLimit', { amount: formatMoney(max, currency, locale) })
        : code
          ? t(`loss.invalid.${code}`)
          : ''}
    </div>
  );

  return (
    <SidePanel title={t('loss.title')} open onClose={() => !pending && onClose()}>
      <form
        noValidate
        autoComplete="off"
        onSubmit={(ev) => void onSubmit(ev)}
        className="space-y-3"
      >
        <p className="text-sm text-ink2">{t('loss.help')}</p>
        <p className="text-sm">
          {t(`otherMethod.${gap.other_method}`)} · <Money minor={gap.amount} currency={currency} />
        </p>
        <div>
          <Label htmlFor="loss-amount">{t('loss.amount', { currency })}</Label>
          <Input
            id="loss-amount"
            inputMode="decimal"
            value={amount}
            disabled={pending}
            aria-invalid={errors.amount ? true : undefined}
            aria-describedby="loss-amount-error"
            onChange={(e) => setAmount(e.target.value)}
          />
          {fieldError('loss-amount-error', errors.amount)}
        </div>
        <div>
          <Label htmlFor="loss-reason">{t('loss.reason')}</Label>
          <Input
            id="loss-reason"
            value={reason}
            maxLength={REASON_MAX}
            disabled={pending}
            aria-invalid={errors.reason ? true : undefined}
            aria-describedby="loss-reason-count loss-reason-error"
            onChange={(e) => setReason(e.target.value)}
          />
          <p id="loss-reason-count" className="mt-1 text-xs text-ink3">
            {t('loss.reasonCount', { count: reason.length, max: REASON_MAX })}
          </p>
          {fieldError('loss-reason-error', errors.reason)}
        </div>
        {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
        {failure && !needsReauth ? (
          <Banner tone="danger">
            {failureText(failure, t, tc)}
            {failure.code === 'CONFLICT_STATE' && gap.loss_mode === 'GROUP' && gap.remaining_count
              ? ` ${t('loss.err.remaining', { count: gap.remaining_count })}`
              : null}
          </Banner>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('loss.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t('loss.sending') : t('loss.send')}
          </Button>
        </div>
      </form>
    </SidePanel>
  );
}
