'use client';
import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Icon } from '@/components/ui/icon';
import { useEvent } from '@/features/events/use-event';
import { EventStatusBadge } from '@/features/merchant-space/event-status';
import { useMerchantEvents, useMerchantId } from '@/features/merchant-space/use-merchant-space';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT } from '@/lib/i18n';
import { eventIdFromPath } from '@/lib/nav';
import { useStaff } from '@/lib/staff/staff-context';
import { useShell } from './shell-context';

type EventRow = Ok<'getEvent'>;

const WRAP = 'flex items-center gap-2 rounded-r border border-line px-2.5 py-1 text-[13px]';

/** Nom de l'événement courant pour la barre latérale et le fil d'Ariane. */
function useShareName(name: string | undefined) {
  const { setEventName } = useShell();
  useEffect(() => {
    setEventName(name);
    return () => setEventName(undefined);
  }, [name, setEventName]);
}

/**
 * Seulement sur une route à `[eventId]`. La liste vient de `listEvents` avec le même hook et les mêmes
 * paramètres que l'écran des événements (même cache, pas de second appel) ; sans ce droit, l'événement
 * courant est seulement affiché.
 */
export function EventSwitcher() {
  const pathname = usePathname() ?? '';
  const eventId = eventIdFromPath(pathname);
  const { can, operatorId } = useStaff();
  const merchantId = useMerchantId();
  if (!eventId) return null;
  if (can('listEvents') && operatorId !== '') {
    return <WithList eventId={eventId} operatorId={operatorId} />;
  }
  // Commerçant : `getEvent` lui est refusé ; sa liste vient de `listMerchantEvents` (même clé que son écran).
  if (can('listMerchantEvents') && merchantId) {
    return <WithMerchantList eventId={eventId} merchantId={merchantId} />;
  }
  return <CurrentOnly eventId={eventId} />;
}

function CurrentOnly({ eventId }: { eventId: string }) {
  const t = useCommonT();
  const event = useEvent(eventId).data;
  useShareName(event?.name);
  return (
    <div className={WRAP}>
      <Icon name="calendar" size={16} className="text-ink2" />
      <span>{event?.name ?? t('shell.event.label')}</span>
      {event ? <EventStatusBadge status={event.status} /> : null}
    </div>
  );
}

function WithList({ eventId, operatorId }: { eventId: string; operatorId: string }) {
  const list = useCursorList<EventRow>('listEvents', {
    operator_id: operatorId,
    status: undefined,
  });
  return <Switcher eventId={eventId} items={list.items} />;
}

function WithMerchantList({ eventId, merchantId }: { eventId: string; merchantId: string }) {
  const list = useMerchantEvents(merchantId);
  return <Switcher eventId={eventId} items={list.items} />;
}

function Switcher({
  eventId,
  items,
}: {
  eventId: string;
  items: ReadonlyArray<{ event_id: string; name: string; status: string }>;
}) {
  const t = useCommonT();
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const search = useSearchParams()?.toString() ?? '';
  const current = items.find((e) => e.event_id === eventId);
  useShareName(current?.name);

  const change = (next: string) => {
    if (next === eventId) return;
    // Remplace le segment `[eventId]` ; ce qui suit (une session de caisse) appartenait à l'ancien événement.
    const parts = pathname.split('/');
    const at = parts.indexOf(eventId);
    const target = [...parts.slice(0, at), next].join('/');
    router.push(search ? `${target}?${search}` : target);
  };

  return (
    <div className={WRAP}>
      <Icon name="calendar" size={16} className="text-ink2" />
      <label className="sr-only" htmlFor="event-switcher">
        {t('shell.event.choose')}
      </label>
      <select
        id="event-switcher"
        value={eventId}
        onChange={(e) => change(e.target.value)}
        className="max-w-56 truncate bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        {current ? null : <option value={eventId}>{t('shell.event.label')}</option>}
        {items.map((e) => (
          <option key={e.event_id} value={e.event_id}>
            {e.name}
          </option>
        ))}
      </select>
      {current ? <EventStatusBadge status={current.status} /> : null}
    </div>
  );
}
