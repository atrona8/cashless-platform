import { formatDate } from '@/lib/format';
import type { Locale } from '@/lib/i18n';

/** Heure locale de l'événement `AAAA-MM-JJTHH:00`, déjà dans son fuseau : lue telle quelle, sans conversion. */
export function bucketLabel(
  start: string,
  granularity: 'HOUR' | 'DAY',
  manyDays: boolean,
  hour: (h: string) => string,
): string {
  const day = `${start.slice(8, 10)}/${start.slice(5, 7)}`;
  if (granularity === 'DAY') return day;
  const h = hour(start.slice(11, 13));
  return manyDays ? `${day} ${h}` : h;
}

export function bucketTitle(
  start: string,
  granularity: 'HOUR' | 'DAY',
  locale: Locale,
  hour: (h: string) => string,
): string {
  const day = formatDate(`${start}:00Z`, 'UTC', locale);
  return granularity === 'DAY' ? day : `${day}, ${hour(start.slice(11, 13))}`;
}
