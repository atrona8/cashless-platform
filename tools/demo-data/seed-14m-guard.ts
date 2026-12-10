// Garde de `seed-14m-demo.ts` (règle 2 : aucun faux en production), isolée pour être éprouvée sans base.
// Même règle que `seed-14i-guard.ts` : refus avant toute écriture de NODE_ENV=production, de la configuration de
// production, d'une base hors `cashless_(dev|test|demo|wp*)` et d'une URL qui ne vise pas la base du propriétaire.
import { checkSeedTarget } from './seed-guard';

export function guardTarget(
  nodeEnv: string | undefined,
  production: boolean,
  urls: Record<string, string>,
) {
  if (production) throw new Error('Données de démo refusées en configuration de production.');
  const { OWNER_URL: owner, ...others } = urls;
  if (owner === undefined) throw new Error('Données de démo refusées : URL propriétaire absente.');
  return checkSeedTarget(nodeEnv, owner, others);
}
