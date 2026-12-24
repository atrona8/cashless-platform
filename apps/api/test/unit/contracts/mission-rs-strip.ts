// Aide des tests de contrat figés avant la mission RS : rend, à partir du contrat courant, celui de `main` avant elle
// (`mission-rs-contract.json`, champ `main` ; ADR-351, ADR-413, ADR-418, ADR-420). `added` : ce que la mission ajoute,
// retiré ; `restored` : ce qu'elle a changé ou retiré (l’ancienne recharge en espèces), remis tel qu'il était. Rien n'est neutralisé
// en silence : un ajout introuvable, ou une valeur déjà égale à celle de `main`, lève une erreur ; un changement absent de
// la liste reste dans le contrat rendu, et les empreintes figées échouent. Mission la plus récente : appliquée en premier.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Obj = Record<string, unknown>;

interface Changes {
  main: string;
  added: string[][];
  restored: Array<{ path: string[]; main: unknown; removed?: boolean }>;
}

export const MISSION_RS_CONTRACT = JSON.parse(
  readFileSync(join(__dirname, 'mission-rs-contract.json'), 'utf8'),
) as Changes;

export function withoutMissionRs<T>(spec: T): T {
  const copy = structuredClone(spec);
  const parentOf = (path: string[]): Obj => {
    let node = copy as Obj;
    for (const key of path.slice(0, -1)) {
      if (typeof node[key] !== 'object' || node[key] === null)
        throw new Error(`withoutMissionRs : chemin introuvable (${path.join(' > ')})`);
      node = node[key] as Obj;
    }
    return node;
  };
  for (const path of MISSION_RS_CONTRACT.added) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (!(key in parent))
      throw new Error(`withoutMissionRs : ajout introuvable (${path.join(' > ')})`);
    delete parent[key];
  }
  for (const { path, main, removed } of MISSION_RS_CONTRACT.restored) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (removed ? key in parent : JSON.stringify(parent[key]) === JSON.stringify(main))
      throw new Error(`withoutMissionRs : changement introuvable (${path.join(' > ')})`);
    parent[key] = structuredClone(main);
  }
  return copy;
}
