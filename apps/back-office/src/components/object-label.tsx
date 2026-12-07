'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useCommonT } from '@/lib/i18n';
import { useObjectName } from '@/lib/names/use-object-name';
import type { ObjectType } from '@/lib/names/types';

/** « Nom · 8 caractères » ; sans nom, les 8 caractères seuls ; `title` = identifiant complet. */
export function ObjectLabel({ type, id, name }: { type: ObjectType; id: string; name?: string }) {
  const t = useCommonT();
  const [copied, setCopied] = useState(false);
  // Un nom fourni par l'écran évite toute lecture : on passe alors un identifiant vide au résolveur.
  const resolved = useObjectName(type, name !== undefined ? '' : id);
  if (!id) return <></>;
  const short = id.slice(0, 8);
  const shownName = name ?? resolved;
  const text = shownName ? `${shownName} · ${short}` : short;

  const copy = (): void => {
    try {
      void navigator.clipboard
        .writeText(id)
        .then(() => setCopied(true))
        .catch(() => undefined);
    } catch {
      // Échec ignoré en silence, sans trace.
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      <span title={id}>{text}</span>
      <Button variant="ghost" size="sm" aria-label={t('objectLabel.fullId')} onClick={copy}>
        {copied ? t('objectLabel.copied') : t('objectLabel.copy')}
      </Button>
    </span>
  );
}
