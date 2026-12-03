'use client';
import { formatDateTime } from '@/lib/format';
import { useLocale } from '@/lib/i18n';

/** `timeZone` : fuseau de l'événement ; absent → fuseau du navigateur, avec mention. */
export function DateTime({ iso, timeZone }: { iso: string; timeZone?: string }) {
  return <time dateTime={iso}>{formatDateTime(iso, timeZone, useLocale())}</time>;
}
