'use client';
import { useObjectName } from '@/lib/names/use-object-name';
import type { ObjectType } from '@/lib/names/types';

/**
 * Le nom seul (demande du porteur, 21 décembre 2026) ; sans nom lisible, les 8 premiers caractères de l'identifiant.
 * `title` = identifiant complet, lisible au survol ; pas de bouton de copie (7 décembre 2026).
 */
export function ObjectLabel({ type, id, name }: { type: ObjectType; id: string; name?: string }) {
  // Un nom fourni par l'écran évite toute lecture : on passe alors un identifiant vide au résolveur.
  const resolved = useObjectName(type, name !== undefined ? '' : id);
  if (!id) return <></>;
  return <span title={id}>{(name ?? resolved) || id.slice(0, 8)}</span>;
}
