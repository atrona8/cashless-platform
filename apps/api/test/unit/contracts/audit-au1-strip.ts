// Audit du back-office, mission AU-1 (ADR-358) : ses changements du contrat sont retirés ici avant les comparaisons
// « rien d'autre ne change » des missions antérieures. Gardés par `tools/contract-stability` (référence épinglée).
type Obj = Record<string, unknown>;

const OFFLINE_PUTS = [
  '/operators/{operator_id}/offline-ceiling',
  '/organizers/{organizer_id}/offline-policy',
  '/events/{event_id}/offline-policy',
];
const TWO_PERSONS_NOTE =
  'Deux personnes : la réponse est `202` (action `OFFLINE_LIMITS_CHANGE`) et rien ne change avant\n' +
  "l'approbation (ADR-305).\n";
const TRANSITION = '/operators/{operator_id}/events/{event_id}/status-transitions';
const TRANSITION_BEFORE = `Le statut ne change que par cette opération (§12.1). \`DRAFT → LIVE\` : conditions de configuration toutes
remplies, puis opération à deux personnes (\`202\`, action \`EVENT_GO_LIVE\`) ; à l'approbation les conditions
sont revérifiées. Autres passages : immédiats (\`200\`). Passage non prévu : \`409 EVENT_TRANSITION_INVALID\` ;
condition non remplie : \`409 CLOSING_CONDITION_NOT_MET\`, le \`detail\` nomme la condition. Journalisé
(\`EVENT_STATUS_CHANGED\`, avant, après, valideur). Rôles : \`ORGANIZER_ADMIN\` de l'organisateur,
\`OPERATOR_ADMIN\`.
`;

export function withoutAuditAu1<T>(spec: T): T {
  const copy = structuredClone(spec) as { paths: Record<string, Record<string, Obj>> };
  for (const path of OFFLINE_PUTS) {
    const put = copy.paths[path]?.put;
    if (!put) continue;
    delete (put.responses as Obj)['202'];
    put.description = String(put.description).replace(TWO_PERSONS_NOTE, '');
  }
  const post = copy.paths[TRANSITION]?.post;
  if (post) {
    post.description = TRANSITION_BEFORE;
    post['x-roles'] = ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'];
  }
  return copy as T;
}
