'use client';
// Cloche de la barre du haut (COM-08) : nombre de notifications non lues, relu toutes les 60 s. Une erreur de
// lecture (ou une personne de la plateforme sans notification) donne une cloche vide, jamais un bandeau d'erreur.
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { useStaffOptional } from '@/lib/staff/staff-context';
import { NOTIFICATIONS_MESSAGES } from './messages';

export const BELL_REFRESH_MS = 60_000;
const MAX_SHOWN = 99;

export function NotificationBell() {
  const staff = useStaffOptional();
  if (!staff?.can('getStaffNotificationUnreadCount')) return null;
  return <Bell />;
}

function Bell() {
  const t = useT(NOTIFICATIONS_MESSAGES);
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['getStaffNotificationUnreadCount'],
    queryFn: () => bffGet<Ok<'getStaffNotificationUnreadCount'>>('getStaffNotificationUnreadCount'),
    refetchInterval: BELL_REFRESH_MS,
    retry: false,
  });
  const count = q.error || !q.data ? 0 : q.data.count;
  const label = count > 0 ? t('bell.unread', { n: count }) : t('bell.none');
  return (
    <Link
      href={`/${locale}/notifications`}
      aria-label={label}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-r text-ink2 hover:bg-sunk hover:text-ink"
    >
      <Icon name="bell" size={18} />
      {count > 0 ? (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-red px-1 text-center text-[10px]/4 font-semibold text-surface"
        >
          {count > MAX_SHOWN ? t('bell.more') : count}
        </span>
      ) : null}
    </Link>
  );
}
