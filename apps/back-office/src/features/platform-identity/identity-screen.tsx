'use client';
// Identité et SMS (PLT-09) : réglages de la plateforme en lecture seule, puis l'autorisation des comptes SMS des
// prestataires (ADR-434) et le compte d'un prestataire. L'API ne rend aucun secret.
import { useQuery } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { SmsAccountSection } from '@/features/sms-account/sms-account-section';
import { IDENTITY_MESSAGES } from './messages';
import { SmsPolicyCard } from './sms-policy-card';

type Settings = Ok<'getPlatformIdentitySettings'>;

export function IdentityScreen() {
  return (
    <RequireOperation op="getPlatformIdentitySettings">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(IDENTITY_MESSAGES);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['getPlatformIdentitySettings'],
    queryFn: () => bffGet<Settings>('getPlatformIdentitySettings'),
  });
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data ? <Loaded s={q.data} /> : null}
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-ink2">{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

// Une adresse longue (émetteur) revient à la ligne : sinon la page déborde en contenu étroit.
const DL = 'grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-2 break-words text-sm';

function Loaded({ s }: { s: Settings }) {
  const t = useT(IDENTITY_MESSAGES);
  const yn = (b: boolean) => (b ? t('yes') : t('no'));
  const provider = s.device_token_signer.provider;
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('identity.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className={DL}>
            <Row label={t('issuer')}>{s.issuer}</Row>
            <Row label={t('pin.attempts')}>{s.vendor_pin_max_attempts}</Row>
            <Row label={t('approval.maxSeconds')}>
              {t('approval.seconds', { n: s.approval_token_max_seconds })}
            </Row>
            <Row label={t('approval.singleUse')}>{yn(s.approval_token_single_use)}</Row>
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('signer.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className={DL}>
            <Row label={t('signer.provider')}>
              {provider === 'FAKE' ? (
                <Badge tone="neutral">{t('signer.provider.FAKE')}</Badge>
              ) : (
                t('signer.provider.KMS')
              )}
            </Row>
            <Row label={t('signer.keyId')}>
              {s.device_token_signer.key_id === ''
                ? t('signer.keyId.unknown')
                : s.device_token_signer.key_id}
            </Row>
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('sms.title')}</CardTitle>
          <p className="text-sm text-ink2">{t('sms.hint')}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {s.sms_providers.length === 0 ? (
            <p className="text-ink2">{t('sms.empty')}</p>
          ) : (
            <ol className="list-decimal pl-5">
              {s.sms_providers.map((p, i) => (
                <li key={`${i}:${p.name}`}>
                  {p.name} {p.fake ? <Badge tone="neutral">{t('sms.fake')}</Badge> : null}
                </li>
              ))}
            </ol>
          )}
          <dl className={DL}>
            <Row label={t('sms.perOperator')}>
              {s.per_operator_sms_account ? t('sms.perOperator.yes') : t('sms.perOperator.no')}
            </Row>
          </dl>
        </CardContent>
      </Card>
      <SmsPolicyCard />
      <SmsAccountSection />
    </div>
  );
}
