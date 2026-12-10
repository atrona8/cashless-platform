// Aide des tests de contrat figés avant la mission W : retire du contrat courant les seuls ajouts de la mission W (le chemin
// `/webhooks/whatsapp` et ses deux opérations, décision du porteur du 10/12/2026, ADR-341). Ce n'est pas une suite de tests.
// L'ajout retiré doit exister : s'il manque, l'aide lève une erreur. Mission la plus récente : appliquée avant
// `withoutMission14m`.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const MISSION_W_PATHS = ['/webhooks/whatsapp'] as const;
export const MISSION_W_OPERATIONS = ['verifyWhatsAppWebhook', 'receiveWhatsAppWebhook'] as const;

export function withoutMissionW(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const paths = copy.paths as Obj;
  const found: string[] = [];
  for (const path of MISSION_W_PATHS) {
    if (!(path in paths)) throw new Error(`withoutMissionW : chemin ${path} introuvable`);
    for (const op of Object.values(paths[path] as Obj)) {
      const id = (op as Obj | null)?.operationId;
      if (typeof id === 'string') found.push(id);
    }
    delete paths[path];
  }
  if (found.sort().join() !== [...MISSION_W_OPERATIONS].sort().join())
    throw new Error('withoutMissionW : opérations retirées différentes de la liste');
  return copy;
}
