// Aide des tests de contrat figés avant la mission PE : rend, à partir du contrat courant, celui d'avant elle
// (`mission-pe-contract.json`, champ `main` ; contracts/contract-delta.md). Même règle que `mission-re-strip.ts` :
// `added` est retiré, `restored` est remis seulement si la valeur courante est exactement celle de PE.
// Mission la plus récente : appliquée en premier (`withoutMissionRe` l'appelle).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Obj = Record<string, unknown>;

interface Changes {
  main: string;
  added: string[][];
  restored: Array<{ path: string[]; main: unknown; pe: string }>;
}

export const MISSION_PE_CONTRACT = JSON.parse(
  readFileSync(join(__dirname, 'mission-pe-contract.json'), 'utf8'),
) as Changes;

const hash = (value: unknown): string =>
  createHash('sha256')
    .update(String(JSON.stringify(value)))
    .digest('hex');

export function withoutMissionPe<T>(spec: T): T {
  const copy = structuredClone(spec);
  const parentOf = (path: string[]): Obj => {
    let node = copy as Obj;
    for (const key of path.slice(0, -1)) {
      if (typeof node[key] !== 'object' || node[key] === null)
        throw new Error(`withoutMissionPe : chemin introuvable (${path.join(' > ')})`);
      node = node[key] as Obj;
    }
    return node;
  };
  for (const path of MISSION_PE_CONTRACT.added) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (!(key in parent))
      throw new Error(`withoutMissionPe : ajout introuvable (${path.join(' > ')})`);
    delete parent[key];
  }
  for (const { path, main, pe } of MISSION_PE_CONTRACT.restored) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (hash(parent[key]) !== pe)
      throw new Error(`withoutMissionPe : changement introuvable (${path.join(' > ')})`);
    parent[key] = structuredClone(main);
  }
  return copy;
}
