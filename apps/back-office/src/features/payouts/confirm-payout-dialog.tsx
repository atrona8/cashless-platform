'use client';
import { useState, useRef } from 'react';
import type { components } from '@cashless/contracts';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { payoutsMessages } from './messages';
import { useModalFocus } from '@/components/ui/use-modal-focus';

type Outcome = 'CONFIRMED' | 'FAILED';

export function ConfirmPayoutDialog({
  payoutId,
  failureAllowed = true,
  entry = false,
  onClose,
  onDone,
  onConflict,
}: {
  payoutId: string;
  /** Faux si la personne a préparé ou validé le lot : l'API refuse alors l'échec (`CONFIRMED` reste permis). */
  failureAllowed?: boolean;
  /** Saisie par la plateforme : rien n'est appliqué avant qu'une autre personne la valide. */
  entry?: boolean;
  onClose: () => void;
  onDone: (result?: components['schemas']['Payout']) => void;
  /** Saisie seulement : le versement a changé, à relire avant toute nouvelle action. */
  onConflict?: () => void;
}) {
  const t = useT(payoutsMessages);
  const tc = useCommonT();
  const tg = useT(COHERENCE_MESSAGES);
  const [outcome, setOutcome] = useState<Outcome>('CONFIRMED');
  const [text, setText] = useState('');
  const value = text.trim();
  const valid = outcome === 'CONFIRMED' ? value.length >= 1 : value.length >= 3;
  const body =
    outcome === 'CONFIRMED'
      ? { outcome, external_reference: value }
      : { outcome, failure_reason: value };
  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey) => {
      try {
        return await bffPost<components['schemas']['Payout']>(
          'confirmPayout',
          { payout_id: payoutId },
          body,
          { idempotencyKey },
        );
      } catch (err) {
        if (err instanceof ApiFailure && err.status === 409) onConflict?.();
        throw err;
      }
    },
    { onSuccess: (result) => onDone(result) },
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
      aria-labelledby="confirm-payout-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        className="w-full max-w-md space-y-3 rounded-r2 bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending && valid) void submit();
        }}
      >
        <h2 id="confirm-payout-title" className="text-[17px] font-semibold text-ink">
          {t(entry ? 'action.enter' : 'confirm.title')}
        </h2>
        {entry ? <p className="text-sm text-ink2">{t('enter.help')}</p> : null}
        <Combobox
          id="confirm-payout-outcome"
          label={t('confirm.outcome')}
          options={[
            { value: 'CONFIRMED', label: t('confirm.outcome.CONFIRMED') },
            ...(failureAllowed ? [{ value: 'FAILED', label: t('confirm.outcome.FAILED') }] : []),
          ]}
          value={outcome}
          onChange={(v) => setOutcome((v ?? 'CONFIRMED') as Outcome)}
          disabled={pending}
          emptyText={t('combo.empty')}
        />
        {failureAllowed ? null : (
          <p className="text-xs text-ink3">{tg('payout.failureNotByPreparer')}</p>
        )}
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
            {conflict
              ? t('confirm.conflict')
              : failure.status === 403
                ? tg('payout.forbidden')
                : messageForFailure(failure, tc)}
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
