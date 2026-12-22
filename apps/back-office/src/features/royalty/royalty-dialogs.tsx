'use client';
import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { components } from '@cashless/contracts';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { WriteDialog } from '@/components/write-dialog';
import { ErrorBanner } from '@/components/error-banner';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { formatDate, formatMoney } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { royaltyMessages } from './messages';
import { useModalFocus } from '@/components/ui/use-modal-focus';

export type RoyaltyLine = components['schemas']['RoyaltyLine'];
export type RoyaltyAction = 'validate' | 'block' | 'unblock' | 'contest' | 'pay';

const OP = {
  validate: 'validateRoyaltyLine',
  block: 'blockRoyaltyLine',
  unblock: 'unblockRoyaltyLine',
  contest: 'contestRoyaltyLine',
} as const;

/** Montant et devise « en toutes lettres » (GUIDE §5.11) : chiffres puis nom de la devise. */
export function useMoneyWords(): (line: RoyaltyLine) => { amount: string; currency: string } {
  const locale = useLocale();
  return (line) => {
    let name = line.currency as string;
    try {
      name = new Intl.DisplayNames([locale], { type: 'currency' }).of(line.currency) ?? name;
    } catch {
      /* repli sur le code de devise */
    }
    return { amount: formatMoney(line.amount_ttc, line.currency, locale), currency: name };
  };
}

/** Dialogue d'une action de redevance : le motif ou la note passe par `WriteDialog` (réauthentification incluse). */
export function RoyaltyActionDialog({
  action,
  line,
  onClose,
  onDone,
}: {
  action: Exclude<RoyaltyAction, 'pay'>;
  line: RoyaltyLine;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT(royaltyMessages);
  const words = useMoneyWords()(line);
  const summary = t(`${action === 'contest' ? 'contest' : action}.summary`, {
    ...words,
    operator: line.operator_name,
    event: line.event_name,
  });
  const contested = line.status === 'CONTESTED';
  const reason =
    action === 'validate'
      ? {
          label: t(contested ? 'validate.noteContested' : 'validate.note'),
          required: contested,
          maxLength: 500,
          pointer: '/note',
        }
      : action === 'unblock'
        ? undefined
        : { label: t(`${action}.reason`), required: true, maxLength: 500, pointer: '/reason' };
  return (
    <WriteDialog<unknown>
      title={t(`${action}.title`)}
      summary={summary}
      reason={reason}
      destructive={action === 'block'}
      confirmLabel={t(`${action}.confirm`)}
      run={(key, text) => {
        const body =
          action === 'validate'
            ? text
              ? { note: text }
              : {}
            : action === 'unblock'
              ? {}
              : { reason: text };
        return bffPost(OP[action], { line_id: line.line_id }, body, { idempotencyKey: key });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
}

type Payout = components['schemas']['Payout'];

/**
 * Sur un événement dont la plateforme encaisse les fonds, la redevance se lie au versement CONFIRMÉ à la
 * plateforme (même montant). Sur un tel grand livre, les seuls bénéficiaires sont le prestataire, la plateforme
 * et le compte légal (sans titulaire). Un versement déjà lié n'est pas lisible ici : l'API le refuse.
 */
function PlatformPayoutChoice({
  ledgerId,
  line,
  value,
  onChange,
}: {
  ledgerId: string;
  line: RoyaltyLine;
  value: string;
  onChange: (id: string) => void;
}) {
  const t = useT(royaltyMessages);
  const locale = useLocale();
  const list = useCursorList<Payout>('listPayouts', { ledger_id: ledgerId, status: 'CONFIRMED' });
  const { hasMore, loading, error, loadMore } = list;
  useEffect(() => {
    if (hasMore && !loading && !error) loadMore();
  }, [hasMore, loading, error, loadMore]);
  if (error) return <ErrorBanner error={error} onRetry={list.reload} />;
  if (loading || hasMore) return <p className="text-sm text-ink2">…</p>;
  const eligible = list.items.filter(
    (p) =>
      p.beneficiary_party_id !== null &&
      p.beneficiary_party_id !== line.operator_id &&
      p.amount === line.amount_ttc &&
      p.currency === line.currency,
  );
  if (eligible.length === 0) return <Banner tone="warn">{t('pay.noPayout')}</Banner>;
  return (
    <div className="space-y-1">
      <Label htmlFor="royalty-payout">{t('pay.payout')}</Label>
      <select
        id="royalty-payout"
        className="block h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{t('pay.payout.pick')}</option>
        {eligible.map((p) => (
          <option key={p.payout_id} value={p.payout_id}>
            {t('pay.payout.option', {
              amount: formatMoney(p.amount, p.currency, locale),
              date: formatDate(p.initiated_at, undefined, locale),
              ref: p.external_reference ?? '',
            })}
          </option>
        ))}
      </select>
    </div>
  );
}

/** « J'ai payé » : date et référence ; pas de saisie libre de montant, la ligne porte le montant. */
export function RoyaltyPaymentDialog({
  line,
  onClose,
  onDone,
}: {
  line: RoyaltyLine;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT(royaltyMessages);
  const tc = useCommonT();
  const words = useMoneyWords()(line);
  const [paidOn, setPaidOn] = useState('');
  const [reference, setReference] = useState('');
  const ref = reference.trim();
  const { operatorId } = useStaff();
  const [payoutId, setPayoutId] = useState('');
  const event = useQuery({
    queryKey: ['getEvent', operatorId, line.event_id],
    queryFn: () =>
      bffGet<Ok<'getEvent'>>('getEvent', { operator_id: operatorId, event_id: line.event_id }),
  });
  const linked = event.data?.funds_model === 'PLATFORM';
  // Tant que le modèle de l'événement n'est pas lu, rien ne part.
  const valid =
    paidOn !== '' && ref.length >= 1 && event.data !== undefined && (!linked || payoutId !== '');
  const { state, submit, reauthenticate } = useWrite(
    (key) =>
      bffPost(
        'confirmRoyaltyPayment',
        { line_id: line.line_id },
        { paid_on: paidOn, reference: ref, ...(linked ? { payout_id: payoutId } : {}) },
        { idempotencyKey: key },
      ),
    { onSuccess: () => onDone() },
  );
  const { pending, failure, needsReauth } = state;
  const root = useRef<HTMLDivElement>(null);
  useModalFocus(root, onClose, !pending);
  const conflict = failure?.status === 409;
  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby="royalty-pay-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        className="w-full max-w-md space-y-3 rounded-r2 bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending && valid) void submit();
        }}
      >
        <h2 id="royalty-pay-title" className="text-[17px] font-semibold text-ink">
          {t('pay.title')}
        </h2>
        <p className="text-sm text-ink2">
          {t('pay.summary', { ...words, event: line.event_name })}
        </p>
        <DateField
          id="royalty-paid-on"
          label={t('pay.date')}
          value={paidOn || null}
          onChange={(v) => setPaidOn(v ?? '')}
        />
        <div className="space-y-1">
          <Label htmlFor="royalty-reference">{t('pay.reference')}</Label>
          <Input
            id="royalty-reference"
            value={reference}
            maxLength={64}
            disabled={pending}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
        {event.error ? (
          <ErrorBanner error={event.error} onRetry={() => void event.refetch()} />
        ) : null}
        {linked ? (
          <PlatformPayoutChoice
            ledgerId={event.data!.ledger_id}
            line={line}
            value={payoutId}
            onChange={setPayoutId}
          />
        ) : null}
        {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
        {failure && !needsReauth ? (
          <Banner tone={conflict ? 'warn' : 'danger'}>
            {conflict && failure.code !== 'ROYALTY_PAYOUT_MISMATCH'
              ? t('pay.conflict')
              : messageForFailure(failure, tc)}
          </Banner>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('pay.cancel')}
          </Button>
          <Button type="submit" disabled={pending || !valid}>
            {pending ? t('pay.sending') : t('pay.send')}
          </Button>
        </div>
      </form>
    </div>
  );
}
