// L'aide `withoutMissionRs` ne masque aucune dérive du contrat (mission RS, T051 ; ADR-411) : ajout absent, changement
// absent ou retrait revenu lèvent une erreur ; un changement inconnu de la liste reste visible.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { MISSION_RS_CONTRACT, withoutMissionRs } from './mission-rs-strip';

type Obj = Record<string, unknown>;
const spec = parse(
  readFileSync(join(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
) as Obj;
const at = (doc: Obj, path: string[]): Obj =>
  path.reduce<Obj>((node, key) => node[key] as Obj, doc);
const altered = (change: (doc: Obj) => void): Obj => {
  const copy = structuredClone(spec);
  change(copy);
  return copy;
};

describe('withoutMissionRs', () => {
  it('rend un contrat sans les opérations de la mission, avec celle qu’elle a retirée', () => {
    const paths = Object.keys(at(withoutMissionRs(spec), ['paths']));
    expect(paths).toContain('/topups/cash');
    expect(paths).not.toContain('/topups/desk');
    expect(paths).not.toContain('/payouts/{payout_id}/validation');
  });

  it('un ajout attendu absent lève une erreur', () => {
    const path = MISSION_RS_CONTRACT.added[0]!;
    const doc = altered((d) => delete at(d, path.slice(0, -1))[path.at(-1)!]);
    expect(() => withoutMissionRs(doc)).toThrow(/ajout introuvable/);
  });

  it('un changement attendu absent, ou un retrait revenu, lève une erreur', () => {
    for (const removed of [true, false]) {
      const change = MISSION_RS_CONTRACT.restored.find((r) => Boolean(r.removed) === removed)!;
      const doc = altered((d) => {
        at(d, change.path.slice(0, -1))[change.path.at(-1)!] = change.main;
      });
      expect(() => withoutMissionRs(doc)).toThrow(/changement introuvable/);
    }
  });

  it('un changement hors de la liste reste visible', () => {
    const doc = altered((d) => (at(d, ['paths'])['/intrus'] = { get: {} }));
    expect(at(withoutMissionRs(doc), ['paths'])).toHaveProperty('/intrus');
  });
});
