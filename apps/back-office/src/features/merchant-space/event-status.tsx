'use client';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { useCommonT } from '@/lib/i18n';

const STATUS_TONE: Record<string, BadgeTone> = {
  DRAFT: 'neutral',
  LIVE: 'ok',
  CLOSING: 'warn',
  RECONCILING: 'info',
  SETTLING: 'info',
  CLOSED: 'neutral',
};

/** Statut d'un événement : même badge et mêmes tons pour la liste, le tableau de bord et le sélecteur. */
export function EventStatusBadge({ status }: { status: string }) {
  const t = useCommonT();
  const key = `event.status.${status}`;
  const label = t(key);
  return <Badge tone={STATUS_TONE[status] ?? 'neutral'}>{label === key ? status : label}</Badge>;
}
