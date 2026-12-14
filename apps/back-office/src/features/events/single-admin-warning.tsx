'use client';
// Mise en service, règlement et clôture demandent deux administrateurs de l'organisateur (ADR-82, ADR-358). Prévenir
// tôt quand il n'y en a qu'un. Liste incomplète (page suivante) ou illisible : rien n'est affirmé.
import { useQuery } from '@tanstack/react-query';
import { Banner } from '@/components/ui/banner';
import { bffGet } from '@/lib/api/bff-client';
import type { CursorPage } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { eventsMessages } from './messages';

type User = components['schemas']['StaffUser'];

export function SingleAdminWarning({ organizerId }: { organizerId: string }) {
  const t = useT(eventsMessages);
  const { can, operatorId } = useStaff();
  const q = useQuery({
    queryKey: ['listUsers', 'organizer-admins', operatorId],
    queryFn: () => bffGet<CursorPage<User>>('listUsers', { operator_id: operatorId, limit: '100' }),
    enabled: operatorId !== '' && can('listUsers'),
  });
  if (!Array.isArray(q.data?.data) || q.data.has_more) return null;
  const admins = q.data.data.filter(
    (u) =>
      u.status === 'ACTIVE' &&
      u.role_assignments.some(
        (a) =>
          a.role === 'ORGANIZER_ADMIN' &&
          a.scope_type === 'ORGANIZER' &&
          a.scope_id === organizerId &&
          !a.revoked_at,
      ),
  );
  if (admins.length >= 2) return null;
  return (
    <div className="mb-6">
      <Banner tone="warn">{t('admins.single')}</Banner>
    </div>
  );
}
