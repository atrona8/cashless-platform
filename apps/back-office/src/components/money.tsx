'use client';
import { formatMoney } from '@/lib/format';
import { useLocale } from '@/lib/i18n';

/** `figures` : chiffres en police Outfit (gros chiffres des maquettes). */
export function Money({
  minor,
  currency,
  figures,
}: {
  minor: number;
  currency: string;
  figures?: boolean;
}) {
  return (
    <span className={figures ? 'tabular-nums font-figures' : 'tabular-nums'}>
      {formatMoney(minor, currency, useLocale())}
    </span>
  );
}
