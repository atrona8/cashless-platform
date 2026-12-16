'use client';
// OPE-07 : plafond hors ligne du prestataire (niveau `OPERATOR_CEILING`). Sans propriété : le prestataire vient de
// la session. Monté par l'écran de réglages du prestataire (WP08). Écriture à deux personnes : un `202` ne change
// rien à la valeur affichée et n'est jamais présenté comme appliqué. À faire relire par une personne.
import { useStaff } from '@/lib/staff/staff-context';
import { LevelPanel } from './level-panel';

export function OperatorCeilingPanel() {
  const { operatorId, can } = useStaff();
  if (!operatorId || !can('getOfflineCeiling')) return null;
  return <LevelPanel kind="operator" id={operatorId} canWrite={can('setOfflineCeiling')} />;
}
