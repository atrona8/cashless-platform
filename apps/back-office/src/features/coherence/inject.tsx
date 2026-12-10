import type { ReactNode } from 'react';

/** Repère à passer comme variable d'un texte traduit pour savoir où insérer un composant (nom d'un objet). */
export const MARK = '\u0001';

/** Texte traduit (rendu avec `MARK` à la place de la variable) dont `node` prend la place du repère. */
export function Inject({ text, node }: { text: string; node: ReactNode }) {
  const [before = '', after = ''] = text.split(MARK);
  return (
    <>
      {before}
      {node}
      {after}
    </>
  );
}
