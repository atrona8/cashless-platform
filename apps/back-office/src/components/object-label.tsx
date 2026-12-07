'use client';
import { useObjectName } from '@/lib/names/use-object-name';
import type { ObjectType } from '@/lib/names/types';

/**
 * « Nom · 8 caractères » ; sans nom, les 8 caractères seuls ; `title` = identifiant complet. Pas de bouton de copie
 * (retiré à la demande du porteur, 7 décembre 2026) : l'identifiant complet reste lisible au survol.
 */
export function ObjectLabel({ type, id, name }: { type: ObjectType; id: string; name?: string }) {
  // Un nom fourni par l'écran évite toute lecture : on passe alors un identifiant vide au résolveur.
  const resolved = useObjectName(type, name !== undefined ? '' : id);
  if (!id) return <></>;
  const short = id.slice(0, 8);
  const shownName = name ?? resolved;
  const text = shownName ? `${shownName} · ${short}` : short;
  return <span title={id}>{text}</span>;
}
