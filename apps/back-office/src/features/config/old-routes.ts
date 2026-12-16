import { isLevel, isUuid, type Level } from './levels';

/** Écran qui remplace chaque niveau de l'ancienne configuration (FR-005) : PLT-05, OPE-07, OPE-04 (fiche de l'organisateur). */
const TARGET: Record<Level, string> = {
  platform: '/jurisdictions',
  operator: '/operator-settings',
  organizer: '/organizers',
};

/**
 * Adresse de remplacement d'une ancienne route `config/<niveau>[/<organisateur>]`, ou `null` si la route n'a jamais
 * existé (niveau inconnu, identifiant qui n'est pas un UUID, organisateur hors du niveau `organizer`) : l'appelant
 * rend alors « introuvable ». Le niveau et l'organisateur restent dans la requête (`level`, `organizerId`).
 */
export function replacementOf(locale: string, level: string, organizerId?: string): string | null {
  if (!isLevel(level)) return null;
  if (organizerId !== undefined && (level !== 'organizer' || !isUuid(organizerId))) return null;
  if (level !== 'organizer') return `/${locale}${TARGET[level]}`;
  // Sans identifiant : la liste des organisateurs ; avec : la fiche, onglet « Configuration » (OPE-04).
  if (organizerId === undefined) return `/${locale}${TARGET[level]}`;
  return `/${locale}${TARGET[level]}/${organizerId}?onglet=config`;
}
