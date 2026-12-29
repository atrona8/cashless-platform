'use client';
// OPE-11 : préférences du prestataire, onglets E-mails et SMS (les autres onglets de la maquette ne
// sont pas créés). Le mot de passe SMTP ne passe jamais ici : le relais ne le rend pas, la lecture
// n'en porte aucun champ.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { Tabs } from '@/components/ui/tabs';
import { OwnSmsAccountSection } from '@/features/sms-account/sms-account-section';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { EmailSettingsForm, type EmailSettings } from './email-settings-form';
import { OPERATOR_PREFERENCES_MESSAGES } from './messages';
import { TestEmailPanel } from './test-email-panel';

type Settings = Ok<'getOperatorEmailSettings'>;

export function EmailSettingsScreen() {
  return (
    <RequireOperation op="getOperatorEmailSettings">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(OPERATOR_PREFERENCES_MESSAGES);
  const tc = useCommonT();
  const { operatorId } = useStaff();
  const qc = useQueryClient();
  const queryKey = ['getOperatorEmailSettings', operatorId];
  const q = useQuery<Settings | null>({
    queryKey,
    queryFn: async () => {
      try {
        return await bffGet<Settings>('getOperatorEmailSettings', { operator_id: operatorId });
      } catch (e) {
        // Rien n'est réglé : formulaire vide, pas une erreur.
        if (e instanceof ApiFailure && e.status === 404 && e.code === 'EMAIL_SETTINGS_NOT_SET') {
          return null;
        }
        throw e;
      }
    },
  });
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<'email' | 'sms'>('email');
  // Un nouveau formulaire (donc une nouvelle clé d'idempotence) après chaque enregistrement.
  const [version, setVersion] = useState(0);
  const store = (next: EmailSettings): void => {
    qc.setQueryData<Settings | null>(queryKey, next);
  };
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="mb-4">
        <Tabs
          label={t('title')}
          current={tab}
          onSelect={(k) => setTab(k as 'email' | 'sms')}
          items={[
            { key: 'email', label: t('tab.email') },
            { key: 'sms', label: t('tab.sms') },
          ]}
        />
      </div>
      {tab === 'sms' ? <OwnSmsAccountSection /> : null}
      {tab === 'email' && q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {tab === 'email' && q.error ? (
        <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
      ) : null}
      {tab === 'email' && q.data !== undefined ? (
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('email.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-ink2">{t('email.help')}</p>
              {q.data === null ? (
                <Banner tone="info" className="mb-4">
                  {t('email.notSet')}
                </Banner>
              ) : null}
              {saved ? (
                <Banner tone="success" className="mb-4">
                  {t('saved')}
                </Banner>
              ) : null}
              <EmailSettingsForm
                key={version}
                settings={q.data}
                onSaved={(next) => {
                  store(next);
                  setSaved(true);
                  setVersion((v) => v + 1);
                }}
              />
            </CardContent>
          </Card>
          <TestEmailPanel
            lastTest={q.data?.last_test ?? null}
            onResult={(r) => {
              if (q.data) {
                store({
                  ...q.data,
                  last_test: { tested_at: r.tested_at, ok: r.ok, failure_code: r.failure_code },
                });
              }
            }}
          />
        </div>
      ) : null}
    </>
  );
}
