// Différences entre le contenu complet d'un niveau de configuration et son édition (aperçu avant publication).
// Fonction pure : égalité profonde, ordre des clés indifférent. Ne sert qu'à l'affichage ; le contenu publié est
// toujours le contenu complet (jamais ce différentiel).
export type Settings = Record<string, unknown>;

export interface SettingsDiff {
  added: Array<{ key: string; value: unknown }>;
  changed: Array<{ key: string; from: unknown; to: unknown }>;
  removed: Array<{ key: string; value: unknown }>;
}

const hasOwn = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((x, i) => deepEqual(x, b[i]))
    );
  }
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return (
    ka.length === kb.length &&
    ka.every((k) => hasOwn(b, k) && deepEqual((a as Settings)[k], (b as Settings)[k]))
  );
}

const byKey = (x: { key: string }, y: { key: string }): number =>
  x.key < y.key ? -1 : x.key > y.key ? 1 : 0;

export function diffSettings(original: Settings, edited: Settings): SettingsDiff {
  const out: SettingsDiff = { added: [], changed: [], removed: [] };
  for (const [key, value] of Object.entries(edited)) {
    if (!hasOwn(original, key)) out.added.push({ key, value });
    else if (!deepEqual(original[key], value))
      out.changed.push({ key, from: original[key], to: value });
  }
  for (const [key, value] of Object.entries(original)) {
    if (!hasOwn(edited, key)) out.removed.push({ key, value });
  }
  out.added.sort(byKey);
  out.changed.sort(byKey);
  out.removed.sort(byKey);
  return out;
}

export function isEmptyDiff(d: SettingsDiff): boolean {
  return d.added.length + d.changed.length + d.removed.length === 0;
}
