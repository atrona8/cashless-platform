// Garde de démarrage du processus `edge` (mission passerelle-v2, WP04 ; ADR-304, ADR-308 ; règle 2
// de CLAUDE.md).
// La passerelle locale est reportée en V2 : en production, le processus refuse de démarrer, sans
// connexion et avant
// tout port ouvert. Hors production, il refuse tant qu'aucun interrupteur de test
// (`gateway_v2_switch`, ouvrable par le
// propriétaire de la base seul) n'est ouvert. Aucun réglage, variable ou drapeau ne lève le refus
// en production.

/** Refus de démarrer le processus `edge`. */
export class GatewayV2StartupRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GatewayV2StartupRefusedError';
  }
}

export const GATEWAY_V2_REFUSAL =
  'processus edge refusé : passerelle locale reportée en V2 (ADR-304)';

/** Production : refus, sans aucune connexion. */
export function assertEdgeProcessAllowed(production: boolean): void {
  if (production) throw new GatewayV2StartupRefusedError(GATEWAY_V2_REFUSAL);
}

/**
 * Hors production : au moins un prestataire a ouvert l'interrupteur de test. Toute autre réponse
 * (aucune ligne, valeur
 * non vraie) et toute erreur de la requête refusent : échec sûr.
 */
export async function assertGatewaySwitchOpen(
  query: (sql: string) => Promise<{ rows: Array<{ open: boolean }> }>,
): Promise<void> {
  let open: boolean;
  try {
    const result = await query('SELECT gateway_v2_any_enabled() AS open');
    open = result.rows[0]?.open === true;
  } catch (error) {
    const cause = error instanceof Error ? error.message : String(error);
    throw new GatewayV2StartupRefusedError(
      `${GATEWAY_V2_REFUSAL} : interrupteur illisible (${cause})`,
    );
  }
  if (!open)
    throw new GatewayV2StartupRefusedError(
      `${GATEWAY_V2_REFUSAL} : aucun interrupteur de test ouvert (ADR-308)`,
    );
}
