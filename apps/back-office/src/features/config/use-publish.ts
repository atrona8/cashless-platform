// Publication d'une version de configuration : corps `{ settings }` = contenu complet du niveau, rien d'autre.
// La version et la date d'effet sont posées par le serveur.
import type { components } from '@cashless/contracts';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Level } from './levels';
import { LEVELS } from './levels';
import type { Settings } from './diff';

export type ConfigVersion = components['schemas']['ConfigVersion'];

export function publishVersion(
  level: Level,
  params: Record<string, string>,
  settings: Settings,
  idempotencyKey: string,
): Promise<ConfigVersion> {
  return bffPost<ConfigVersion>(LEVELS[level].write, params, { settings }, { idempotencyKey });
}

export type FailureKind = 'conflict' | 'violations' | 'forbidden' | 'other';

/** Échecs que l'écran traite lui-même (le reste s'affiche dans le dialogue, par code stable). */
export function classifyFailure(f: unknown, level: Level): FailureKind {
  if (!(f instanceof ApiFailure)) return 'other';
  if (f.status === 409 && f.code === 'CONFLICT_STATE') return 'conflict';
  if (f.status === 422 && f.code === 'VALIDATION_FAILED' && f.violations.length > 0) {
    return 'violations';
  }
  // Niveau organisateur : clé réglée par un autre rôle (rien n'a été écrit).
  if (f.status === 403 && level === 'organizer') return 'forbidden';
  return 'other';
}
