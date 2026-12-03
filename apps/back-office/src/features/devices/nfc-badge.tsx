'use client';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { useT } from '@/lib/i18n';
import { DEVICES_MESSAGES, enumLabel } from './messages';

const TONES: Record<string, BadgeTone> = {
  RECOMMENDED: 'ok',
  TOLERATED: 'warn',
  UNTESTED: 'neutral',
};

/** Niveau NFC : un signalement seulement, jamais un blocage ni une action. */
export function NfcBadge({ level }: { level?: string | null }) {
  const t = useT(DEVICES_MESSAGES);
  const value = level ?? 'UNTESTED';
  return <Badge tone={TONES[value] ?? 'neutral'}>{enumLabel(t, 'nfc', value)}</Badge>;
}
