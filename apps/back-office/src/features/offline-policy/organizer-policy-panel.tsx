'use client';
// ORG-05 : politique hors ligne de l'organisateur (niveau `ORGANIZER`), au-dessus du niveau de l'événement. Même
// règle que le plafond : un `202` n'est jamais présenté comme appliqué. À faire relire par une personne.
import { useStaff } from '@/lib/staff/staff-context';
import { LevelPanel } from './level-panel';

export function OrganizerPolicyPanel({ organizerId }: { organizerId: string }) {
  const { can } = useStaff();
  if (!can('getOrganizerOfflinePolicy')) return null;
  return (
    <LevelPanel kind="organizer" id={organizerId} canWrite={can('setOrganizerOfflinePolicy')} />
  );
}
