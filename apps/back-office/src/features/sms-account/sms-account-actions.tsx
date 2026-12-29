'use client';
// Essai (SMS vers son propre téléphone, numéro masqué), activation et désactivation du compte SMS.
import { useState } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { SMS_ACCOUNT_MESSAGES } from './messages';
import type { SmsAccount } from './sms-account-section';

type TestResult = Ok<'testOperatorSmsAccount'>;
const FAILURE_CODES = [
  'AUTH_FAILED',
  'CONNECTION_FAILED',
  'TIMEOUT',
  'SENDER_REFUSED',
  'RECIPIENT_REFUSED',
] as const;

/** `403` chez le prestataire : la plateforme a fermé le réglage ; le compte est relu, l'écran se ferme. */
async function refreshOnRefusal<T>(call: Promise<T>, own: boolean, refresh: () => void) {
  try {
    return await call;
  } catch (e) {
    if (own && e instanceof ApiFailure && e.status === 403) refresh();
    throw e;
  }
}

function refusal(
  failure: ApiFailure,
  own: boolean,
  closed: string,
  tc: ReturnType<typeof useCommonT>,
): string {
  return own && failure.status === 403 ? closed : messageForFailure(failure, tc);
}

export function SmsAccountActions({
  operatorId,
  account,
  onChanged,
  onTested,
  formatDate,
  own,
  onForbidden,
}: {
  operatorId: string;
  account: SmsAccount;
  onChanged: (next: SmsAccount) => void;
  onTested: () => void;
  formatDate: (iso: string) => string;
  own: boolean;
  onForbidden: () => void;
}) {
  const t = useT(SMS_ACCOUNT_MESSAGES);
  const [result, setResult] = useState<TestResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const reason = (code: string | null): string =>
    t(
      `test.failure.${(FAILURE_CODES as readonly string[]).includes(code ?? '') ? code : 'UNKNOWN'}`,
    );
  return (
    <div className="flex flex-col gap-5 border-t border-line pt-4">
      <section className="max-w-xl space-y-3">
        <h3 className="text-sm font-semibold text-ink">{t('test.title')}</h3>
        <p className="text-sm text-ink2">{t('test.help')}</p>
        <p className="text-sm text-ink2">
          {account.last_test_at
            ? t('test.last', {
                date: formatDate(account.last_test_at),
                outcome: account.last_test_ok
                  ? t('test.last.ok')
                  : t('test.last.ko', { reason: reason(account.last_test_failure_code) }),
              })
            : t('test.none')}
        </p>
        {result ? (
          result.ok ? (
            <Banner tone="success">{t('test.ok', { recipient: result.recipient_masked })}</Banner>
          ) : (
            <Banner tone="danger">{reason(result.failure_code)}</Banner>
          )
        ) : null}
        <Tester
          key={`test:${attempt}`}
          operatorId={operatorId}
          own={own}
          onForbidden={onForbidden}
          onStart={() => setResult(null)}
          onDone={(r) => {
            setResult(r);
            setAttempt((n) => n + 1);
            onTested();
          }}
        />
      </section>
      <StateToggle
        key={`state:${String(account.active)}:${account.updated_at ?? ''}`}
        operatorId={operatorId}
        account={account}
        onChanged={onChanged}
        own={own}
        onForbidden={onForbidden}
      />
    </div>
  );
}

function Tester({
  operatorId,
  onStart,
  onDone,
  own,
  onForbidden,
}: {
  operatorId: string;
  own: boolean;
  onForbidden: () => void;
  onStart: () => void;
  onDone: (r: TestResult) => void;
}) {
  const t = useT(SMS_ACCOUNT_MESSAGES);
  const tc = useCommonT();
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey: string) =>
      refreshOnRefusal(
        bffPost<TestResult>('testOperatorSmsAccount', { operator_id: operatorId }, undefined, {
          idempotencyKey,
        }),
        own,
        onForbidden,
      ),
    { onSuccess: onDone },
  );
  const { pending, failure, needsReauth } = state;
  return (
    <>
      {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
      {failure && !needsReauth ? (
        <Banner tone="danger">{refusal(failure, own, t('own.closed'), tc)}</Banner>
      ) : null}
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() => {
          onStart();
          void submit();
        }}
      >
        {pending ? t('test.sending') : t('test.button')}
      </Button>
    </>
  );
}

function StateToggle({
  operatorId,
  account,
  onChanged,
  own,
  onForbidden,
}: {
  operatorId: string;
  account: SmsAccount;
  onChanged: (next: SmsAccount) => void;
  own: boolean;
  onForbidden: () => void;
}) {
  const t = useT(SMS_ACCOUNT_MESSAGES);
  const tc = useCommonT();
  const next = !account.active;
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey: string) =>
      refreshOnRefusal(
        bffPost<SmsAccount>(
          'setOperatorSmsAccountState',
          { operator_id: operatorId },
          { active: next },
          { idempotencyKey },
        ),
        own,
        onForbidden,
      ),
    { onSuccess: onChanged },
  );
  const { pending, failure, needsReauth } = state;
  return (
    <section className="max-w-xl space-y-3">
      {!account.active ? <p className="text-xs text-ink3">{t('activate.hint')}</p> : null}
      {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
      {failure && !needsReauth ? (
        <Banner tone="danger">{refusal(failure, own, t('own.closed'), tc)}</Banner>
      ) : null}
      <Button
        type="button"
        variant={next ? 'default' : 'destructive'}
        disabled={pending || !account.configured}
        onClick={() => void submit()}
      >
        {pending ? t('activating') : next ? t('activate') : t('deactivate')}
      </Button>
    </section>
  );
}
