'use client';
import { useMemo } from 'react';
import { useShell } from '@/app/[locale]/(staff)/shell/shell-context';

/**
 * Événements des espaces `SUP` de la personne (rattachement `EVENT`). L'événement courant est celui de l'espace
 * choisi dans la coque, à défaut le premier. Un identifiant venu de l'adresse n'est retenu que s'il figure ici.
 */
export function useSupervisorEvents(): { events: string[]; current: string | undefined } {
  const { spaces, space } = useShell();
  const events = useMemo(
    () => [
      ...new Set(
        spaces
          .filter((s) => s.profile === 'SUP' && s.scopeType === 'EVENT' && s.scopeId)
          .map((s) => s.scopeId as string),
      ),
    ],
    [spaces],
  );
  const chosen =
    space && space.profile === 'SUP' && space.scopeType === 'EVENT' ? space.scopeId : null;
  return { events, current: chosen && events.includes(chosen) ? chosen : events[0] };
}

/** `requested` (adresse) est ignoré s'il n'appartient pas aux espaces `SUP` de la personne. */
export function pickSupervisorEvent(
  events: readonly string[],
  current: string | undefined,
  requested: string | undefined,
): string | undefined {
  return requested && events.includes(requested) ? requested : current;
}
