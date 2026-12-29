'use client';
// Autorisation des comptes SMS des prestataires (ADR-434). Lecture et écriture exigent une connexion récente ; le
// retrait se confirme. Le choix envoyé est celui affiché au moment de la confirmation : il ne change pas si la
// personne se reconnecte entre-temps (OP-N401). Lecture en échec : aucun bouton.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ErrorBanner } from '@/components/error-banner';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { needsRecentAuth, ReauthRead } from '@/features/approvals/reauth-read';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { IDENTITY_MESSAGES } from './messages';

type Policy = Ok<'getPlatformSmsPolicy'>;
type Choice = Policy['sms_operator_choice'];
const KEY = ['getPlatformSmsPolicy'];

export function SmsPolicyCard() {
  const { can } = useStaff();
  return can('getPlatformSmsPolicy') ? <Body /> : null;
}

function Body() {
  const t = useT(IDENTITY_MESSAGES);
  const tc = useCommonT();
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: KEY,
    queryFn: () => bffGet<Policy>('getPlatformSmsPolicy'),
  });
  const onChanged = (next: Policy): void => {
    queryClient.setQueryData(KEY, next);
    void queryClient.invalidateQueries({ queryKey: ['getPlatformIdentitySettings'] });
    void queryClient.invalidateQueries({ queryKey: ['getOperatorSmsAccount'] });
  };
  let content;
  if (q.isPending) content = <p className="text-sm text-ink2">{tc('loading')}</p>;
  else if (needsRecentAuth(q.error)) content = <ReauthRead onDone={() => void q.refetch()} />;
  else if (q.error) content = <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  else
    content = (
      <Choose
        key={q.data.sms_operator_choice}
        current={q.data.sms_operator_choice}
        onChanged={onChanged}
      />
    );
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('policy.title')}</CardTitle>
        <p className="text-sm text-ink2">{t('policy.hint')}</p>
      </CardHeader>
      <CardContent className="flex max-w-xl flex-col gap-3 text-sm">{content}</CardContent>
    </Card>
  );
}

function Choose({ current, onChanged }: { current: Choice; onChanged: (next: Policy) => void }) {
  const t = useT(IDENTITY_MESSAGES);
  const tc = useCommonT();
  const open = current === 'OPERATOR_CHOICE';
  const [confirming, setConfirming] = useState(false);
  const target = useRef<Choice>(current);
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey: string) =>
      bffPost<Policy>(
        'setPlatformSmsPolicy',
        {},
        { sms_operator_choice: target.current },
        { idempotencyKey },
      ),
    { onSuccess: onChanged },
  );
  const { pending, failure, needsReauth } = state;
  const send = (choice: Choice): void => {
    target.current = choice;
    void submit();
  };
  return (
    <>
      <p>
        <Badge tone={open ? 'ok' : 'neutral'}>
          {open ? t('policy.state.open') : t('policy.state.closed')}
        </Badge>
      </p>
      {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
      {failure && !needsReauth ? (
        <Banner tone="danger">{messageForFailure(failure, tc)}</Banner>
      ) : null}
      {confirming ? (
        <>
          <Banner tone="warn">{t('policy.withdraw.warning')}</Banner>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() => send('PLATFORM_ONLY')}
            >
              {pending ? tc('write.sending') : t('policy.withdraw.confirm')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setConfirming(false)}
            >
              {t('policy.cancel')}
            </Button>
          </div>
        </>
      ) : (
        <div>
          <Button
            type="button"
            variant={open ? 'destructive' : 'default'}
            disabled={pending}
            onClick={() => (open ? setConfirming(true) : send('OPERATOR_CHOICE'))}
          >
            {pending ? tc('write.sending') : open ? t('policy.withdraw') : t('policy.open')}
          </Button>
        </div>
      )}
    </>
  );
}
