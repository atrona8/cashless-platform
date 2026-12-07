'use client';
// OPE-11 : e-mail d'essai. Le résultat se lit par `failure_code` (cinq textes de l'écran) ; le
// texte d'erreur du serveur SMTP n'est jamais rendu. Un nouvel essai monte un nouveau panneau :
// nouvelle clé d'idempotence.
import { useState } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { OPERATOR_PREFERENCES_MESSAGES } from './messages';
import type { EmailSettings } from './email-settings-form';

type TestResult = Ok<'sendOperatorTestEmail'>;
const FAILURE_CODES = [
  'AUTH_FAILED',
  'CONNECTION_FAILED',
  'TLS_REQUIRED',
  'TIMEOUT',
  'ADDRESS_REFUSED',
] as const;
const ERROR_CODES = [
  'EMAIL_SETTINGS_NOT_SET',
  'SMTP_PASSWORD_MISSING',
  'RECIPIENT_MISSING',
  'SMTP_HOST_NOT_ALLOWED',
];

export function TestEmailPanel({
  lastTest,
  onResult,
}: {
  lastTest: EmailSettings['last_test'];
  onResult: (r: TestResult) => void;
}) {
  const t = useT(OPERATOR_PREFERENCES_MESSAGES);
  const locale = useLocale();
  const [result, setResult] = useState<TestResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const reason = (code: string | null): string => {
    const known = (FAILURE_CODES as readonly string[]).includes(code ?? '');
    return t(`test.failure.${known ? code : 'UNKNOWN'}`);
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('test.button')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-ink2">{t('test.help')}</p>
        <p className="text-sm text-ink2">
          {lastTest
            ? t('test.last', {
                date: formatDateTime(lastTest.tested_at, undefined, locale),
                outcome: lastTest.ok
                  ? t('test.last.ok')
                  : t('test.last.ko', { reason: reason(lastTest.failure_code) }),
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
        <Sender
          key={attempt}
          onStart={() => setResult(null)}
          onDone={(r) => {
            setResult(r);
            onResult(r);
            setAttempt((n) => n + 1);
          }}
        />
      </CardContent>
    </Card>
  );
}

function Sender({ onStart, onDone }: { onStart: () => void; onDone: (r: TestResult) => void }) {
  const t = useT(OPERATOR_PREFERENCES_MESSAGES);
  const tc = useCommonT();
  const { operatorId } = useStaff();
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey: string) =>
      bffPost<TestResult>(
        'sendOperatorTestEmail',
        { operator_id: operatorId },
        {},
        { idempotencyKey },
      ),
    { onSuccess: onDone },
  );
  const { pending, failure, needsReauth } = state;
  let message: string | undefined;
  if (failure && !needsReauth) {
    message = ERROR_CODES.includes(failure.code)
      ? t(`test.error.${failure.code}`)
      : messageForFailure(failure, tc);
  }
  return (
    <>
      {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
      {message ? <Banner tone="danger">{message}</Banner> : null}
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
