'use client';
import { useCommonT } from '@/lib/i18n';

/** `text` : texte déjà traduit par l'écran ; sinon clé commune (`empty.default` par défaut). */
export function EmptyState({
  text,
  messageKey = 'empty.default',
}: {
  text?: string;
  messageKey?: string;
}) {
  const t = useCommonT();
  return (
    <div className="rounded-r2 border border-line bg-surface p-8 text-center text-sm text-ink2">
      {text ?? t(messageKey)}
    </div>
  );
}
