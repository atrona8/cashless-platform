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
    <div className="rounded-md border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
      {text ?? t(messageKey)}
    </div>
  );
}
