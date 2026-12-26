// Aide des tests de contrat figés avant la mission MU : rend, à partir du contrat courant, celui de `main` avant elle
// (`mission-mu-contract.json`, champ `main` ; ADR-428, ADR-429). `added` : ce que la mission ajoute, retiré ; `restored` :
// ce qu'elle a changé ou retiré, remis tel quel. Plus stricte que celle de RS : une valeur changée n'est remise que si la
// valeur courante est exactement celle de MU (empreinte `mu`), sinon erreur ; aucun retrait futur n'est donc masqué.
// Mission la plus récente : appliquée en premier.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Obj = Record<string, unknown>;

interface Changes {
  main: string;
  added: string[][];
  restored: Array<{ path: string[]; main: unknown; mu?: string; removed?: boolean }>;
}

export const MISSION_MU_CONTRACT = JSON.parse(
  readFileSync(join(__dirname, 'mission-mu-contract.json'), 'utf8'),
) as Changes;

const hash = (value: unknown): string =>
  createHash('sha256')
    .update(String(JSON.stringify(value)))
    .digest('hex');

export function withoutMissionMu<T>(spec: T): T {
  const copy = structuredClone(spec);
  const parentOf = (path: string[]): Obj => {
    let node = copy as Obj;
    for (const key of path.slice(0, -1)) {
      if (typeof node[key] !== 'object' || node[key] === null)
        throw new Error(`withoutMissionMu : chemin introuvable (${path.join(' > ')})`);
      node = node[key] as Obj;
    }
    return node;
  };
  for (const path of MISSION_MU_CONTRACT.added) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (!(key in parent))
      throw new Error(`withoutMissionMu : ajout introuvable (${path.join(' > ')})`);
    delete parent[key];
  }
  for (const { path, main, mu, removed } of MISSION_MU_CONTRACT.restored) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (removed ? key in parent : hash(parent[key]) !== mu)
      throw new Error(`withoutMissionMu : changement introuvable (${path.join(' > ')})`);
    parent[key] = structuredClone(main);
  }
  return copy;
}
