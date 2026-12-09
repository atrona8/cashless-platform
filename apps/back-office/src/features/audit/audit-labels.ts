// Libellés des codes du journal et différences avant / après (fonctions pures, testées sans interface).
import type { TFunction } from '@/lib/i18n';

/** Libellé traduit d'un code ; un code sans libellé (ligne ancienne) s'affiche brut avec « code inconnu ». */
export function codeLabel(
  t: TFunction,
  kind: 'action' | 'objectType',
  code: string | null | undefined,
): string {
  if (!code) return '';
  const key = `${kind}.${code}`;
  const text = t(key);
  return text === key ? `${code} (${t('code.unknown')})` : text;
}

export interface DiffRow {
  field: string;
  before: unknown;
  after: unknown;
  hasBefore: boolean;
  hasAfter: boolean;
  changed: boolean;
}

const isPlain = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Texte d'une valeur : chaîne telle quelle, le reste en JSON indenté (valeurs imbriquées comprises). */
export function showValue(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

/**
 * Une ligne par clé de l'union des clés de `before` et `after` (objets plats). Si l'un des deux n'est pas un objet,
 * une seule ligne sans nom de champ porte les deux valeurs entières.
 */
export function diffRows(before: unknown, after: unknown): DiffRow[] {
  const b = isPlain(before) ? before : null;
  const a = isPlain(after) ? after : null;
  if ((before != null && !b) || (after != null && !a)) {
    return [
      {
        field: '',
        before,
        after,
        hasBefore: before != null,
        hasAfter: after != null,
        changed: JSON.stringify(before ?? null) !== JSON.stringify(after ?? null),
      },
    ];
  }
  const keys = [...new Set([...Object.keys(b ?? {}), ...Object.keys(a ?? {})])].sort();
  return keys.map((field) => {
    const hasBefore = b !== null && field in b;
    const hasAfter = a !== null && field in a;
    return {
      field,
      before: b?.[field],
      after: a?.[field],
      hasBefore,
      hasAfter,
      changed:
        hasBefore !== hasAfter ||
        JSON.stringify(b?.[field] ?? null) !== JSON.stringify(a?.[field] ?? null),
    };
  });
}
