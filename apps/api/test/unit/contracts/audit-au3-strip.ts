// Audit du back-office, mission AU-3 (ADR-374) : son changement du contrat est retiré ici avant les comparaisons
// « rien d'autre ne change » des missions antérieures. Gardé par `tools/contract-stability` (référence épinglée).
type Obj = Record<string, unknown>;

const INVITATIONS = [
  '/operators/{operator_id}/staff-invitations',
  '/operators/{operator_id}/users/{user_id}/invitation',
];
const DISABLE = '/operators/{operator_id}/users/{user_id}/disable';
const BEFORE = `Définitif : la personne ne peut plus s'authentifier (\`401\` dès la requête suivante) ; ses attributions sont
conservées pour l'historique. Désactiver le dernier \`PLATFORM_ADMIN\` : \`403 FORBIDDEN\`. Déjà désactivée :
\`409 CONFLICT_STATE\`. Journalisé (\`USER_DISABLED\`). Rôles : \`PLATFORM_ADMIN\`, \`OPERATOR_ADMIN\`.
`;

export function withoutAuditAu3<T>(spec: T): T {
  const copy = structuredClone(spec) as { paths: Record<string, Record<string, Obj>> };
  for (const path of INVITATIONS) delete copy.paths[path];
  const post = copy.paths[DISABLE]?.post;
  if (post) {
    post.description = BEFORE;
    post['x-roles'] = ['PLATFORM_ADMIN', 'OPERATOR_ADMIN'];
  }
  return copy as T;
}
