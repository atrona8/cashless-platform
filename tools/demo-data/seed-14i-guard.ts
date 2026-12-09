// Garde de `seed-14i-demo.ts` (règle 2 : aucun faux en production), isolée pour être éprouvée sans base.
import { checkSeedTarget } from './seed-guard';

/** Garde de base : même règle que `seed-backoffice-demo.ts` ; lève avant toute écriture. */
export function guardTarget(
  nodeEnv: string | undefined,
  production: boolean,
  urls: Record<string, string>,
) {
  if (production) throw new Error('Données de démo refusées en configuration de production.');
  const { OWNER_URL: owner, ...others } = urls;
  return checkSeedTarget(nodeEnv, owner!, others);
}
