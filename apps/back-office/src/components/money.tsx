'use client';
import { formatMoney } from '@/lib/format';
import { useLocale } from '@/lib/i18n';

export function Money({ minor, currency }: { minor: number; currency: string }) {
  return <span className="tabular-nums">{formatMoney(minor, currency, useLocale())}</span>;
}
