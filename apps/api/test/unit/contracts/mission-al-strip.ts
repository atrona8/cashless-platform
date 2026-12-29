// Aide des tests de contrat figés avant la mission AL : rend, à partir du contrat courant, celui d'avant elle
// (`mission-al-contract.json`, champ `main` ; contracts/contract-delta.md). `added` : ce que la mission ajoute, retiré ;
// `restored` : ce qu'elle a changé, remis tel quel, seulement si la valeur courante est exactement celle de AL
// (empreinte `al`), sinon erreur ; aucun changement futur n'est donc masqué. Mission la plus récente : appliquée en premier.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Obj = Record<string, unknown>;

interface Changes {
  main: string;
  added: string[][];
  restored: Array<{ path: string[]; main: unknown; al: string }>;
}

export const MISSION_AL_CONTRACT = JSON.parse(
  readFileSync(join(__dirname, 'mission-al-contract.json'), 'utf8'),
) as Changes;

const hash = (value: unknown): string =>
  createHash('sha256')
    .update(String(JSON.stringify(value)))
    .digest('hex');

export function withoutMissionAl<T>(spec: T): T {
  const copy = structuredClone(spec);
  const parentOf = (path: string[]): Obj => {
    let node = copy as Obj;
    for (const key of path.slice(0, -1)) {
      if (typeof node[key] !== 'object' || node[key] === null)
        throw new Error(`withoutMissionAl : chemin introuvable (${path.join(' > ')})`);
      node = node[key] as Obj;
    }
    return node;
  };
  for (const path of MISSION_AL_CONTRACT.added) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (!(key in parent))
      throw new Error(`withoutMissionAl : ajout introuvable (${path.join(' > ')})`);
    delete parent[key];
  }
  for (const { path, main, al } of MISSION_AL_CONTRACT.restored) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (hash(parent[key]) !== al)
      throw new Error(`withoutMissionAl : changement introuvable (${path.join(' > ')})`);
    parent[key] = structuredClone(main);
  }
  return copy;
}
