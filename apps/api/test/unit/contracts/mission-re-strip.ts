// Aide des tests de contrat figés avant la mission RE : rend, à partir du contrat courant, celui d'avant elle
// (`mission-re-contract.json`, champ `main` ; contracts/contract-delta.md). `added` : ce que la mission ajoute, retiré ;
// `restored` : ce qu'elle a changé, remis tel quel, seulement si la valeur courante est exactement celle de RE
// (empreinte `re`), sinon erreur ; aucun changement futur n'est donc masqué. La mission PE, plus récente, est retirée d'abord.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { withoutMissionPe } from './mission-pe-strip';

type Obj = Record<string, unknown>;

interface Changes {
  main: string;
  added: string[][];
  restored: Array<{ path: string[]; main: unknown; re: string }>;
}

export const MISSION_RE_CONTRACT = JSON.parse(
  readFileSync(join(__dirname, 'mission-re-contract.json'), 'utf8'),
) as Changes;

const hash = (value: unknown): string =>
  createHash('sha256')
    .update(String(JSON.stringify(value)))
    .digest('hex');

export function withoutMissionRe<T>(spec: T): T {
  const copy = withoutMissionPe(spec);
  const parentOf = (path: string[]): Obj => {
    let node = copy as Obj;
    for (const key of path.slice(0, -1)) {
      if (typeof node[key] !== 'object' || node[key] === null)
        throw new Error(`withoutMissionRe : chemin introuvable (${path.join(' > ')})`);
      node = node[key] as Obj;
    }
    return node;
  };
  for (const path of MISSION_RE_CONTRACT.added) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (!(key in parent))
      throw new Error(`withoutMissionRe : ajout introuvable (${path.join(' > ')})`);
    delete parent[key];
  }
  for (const { path, main, re } of MISSION_RE_CONTRACT.restored) {
    const [parent, key] = [parentOf(path), path.at(-1)!];
    if (hash(parent[key]) !== re)
      throw new Error(`withoutMissionRe : changement introuvable (${path.join(' > ')})`);
    parent[key] = structuredClone(main);
  }
  return copy;
}
