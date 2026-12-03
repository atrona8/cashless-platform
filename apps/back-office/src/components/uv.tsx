'use client';
import { formatUv } from '@/lib/format';
import { useLocale } from '@/lib/i18n';

export function Uv({ minor }: { minor: number }) {
  return <span className="tabular-nums">{formatUv(minor, useLocale())}</span>;
}
