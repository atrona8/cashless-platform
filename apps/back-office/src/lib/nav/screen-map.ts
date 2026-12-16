import type { OperationId } from '@/generated/operation-roles';
import data from './screen-map.json';

export type MapProfile = 'COM' | 'PLT' | 'OPE' | 'ORG' | 'SUP' | 'MCH' | 'STAFF';
export type NavProfile = Exclude<MapProfile, 'COM'>;
export type NavGroup =
  | 'main'
  | 'event'
  | 'people'
  | 'field'
  | 'money'
  | 'control'
  | 'settings'
  | 'staff';
export type Classement = 'servi' | 'partiel' | 'manquant';

export interface NavPlacement {
  group: NavGroup;
  order: number;
  profiles: NavProfile[];
}

export interface ScreenMapEntry {
  id: string;
  profile: MapProfile;
  hors_maquette?: boolean;
  title_fr: string;
  title_en: string;
  classement: Classement;
  /** Motif de la page actuelle (`/[locale]/…`), `null` si aucune page ne la sert. */
  route: string | null;
  operations: OperationId[];
  manques: string[];
  nav: NavPlacement | null;
  /** Écrans qui remplacent celui-ci : la route reste, mais redirige (aucune entrée de menu). */
  fondu_dans?: string[];
}

// Le JSON est validé par le test `screen-map.test.ts` (schéma, opérations, routes) : la conversion
// ci-dessous ne vérifie rien à l'exécution.
export const SCREEN_MAP: readonly ScreenMapEntry[] = data as unknown as ScreenMapEntry[];

interface Compiled {
  entry: ScreenMapEntry;
  segments: string[];
  literals: number;
}

const PREFIX = '/[locale]';

function split(path: string): string[] {
  return path.split('/').filter((s) => s !== '');
}

const COMPILED: readonly Compiled[] = SCREEN_MAP.flatMap((entry) => {
  if (entry.route === null) return [];
  const rest = entry.route === PREFIX ? '' : entry.route.slice(PREFIX.length);
  const segments = split(rest);
  return [{ entry, segments, literals: segments.filter((s) => !/^\[.+\]$/.test(s)).length }];
});

/**
 * Entrée de la carte qui sert un chemin sans locale (`/events/16f8…`). `[param]` correspond à un
 * segment non vide ; à égalité, l'entrée qui a le plus de segments littéraux l'emporte.
 */
export function findByRoute(pathnameWithoutLocale: string): ScreenMapEntry | undefined {
  const parts = split(pathnameWithoutLocale);
  let best: Compiled | undefined;
  for (const c of COMPILED) {
    if (c.segments.length !== parts.length) continue;
    const ok = c.segments.every((seg, i) => /^\[.+\]$/.test(seg) || seg === parts[i]);
    if (ok && (best === undefined || c.literals > best.literals)) best = c;
  }
  return best?.entry;
}
