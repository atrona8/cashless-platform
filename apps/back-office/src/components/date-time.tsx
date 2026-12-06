'use client';
import { formatDate, formatDateTime } from '@/lib/format';
import { useLocale } from '@/lib/i18n';

/** `timeZone` : fuseau de l'événement ; absent → fuseau du navigateur, avec mention. `long` : date seule. */
export function DateTime({
  iso,
  timeZone,
  long,
}: {
  iso: string;
  timeZone?: string;
  long?: boolean;
}) {
  const locale = useLocale();
  return (
    <time dateTime={iso}>
      {long ? formatDate(iso, timeZone, locale) : formatDateTime(iso, timeZone, locale)}
    </time>
  );
}
