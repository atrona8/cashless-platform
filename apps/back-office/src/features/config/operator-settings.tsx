'use client';
// OPE-07 : réglages du prestataire. Niveau `OPERATOR` de la configuration (ancien BO-07) puis plafond hors ligne du
// prestataire (panneau de la mission AU, WP09, monté sans être modifié). Les boutons suivent `operation-roles.ts`.
import { NotFound } from '@/components/not-found';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { OperatorCeilingPanel } from '@/features/offline-policy/operator-ceiling-panel';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ConfigLevel } from './config-level';
import { CONFIG_MESSAGES } from './messages';

export function OperatorSettings() {
  return (
    <RequireOperation op="listOperatorConfigVersions">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(CONFIG_MESSAGES);
  const { operatorId } = useStaff();
  // Personne de la plateforme (sans prestataire) : pas de réglages de prestataire.
  if (operatorId === '') return <NotFound />;
  return (
    <>
      <PageHeader title={t('operatorSettings.title')} subtitle={t('operatorSettings.subtitle')} />
      <ConfigLevel level="operator" embedded />
      <div className="mt-8" data-testid="operator-ceiling">
        <OperatorCeilingPanel />
      </div>
    </>
  );
}
