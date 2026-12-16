// Audit du back-office, mission AU, WP05 (ADR-377, OP-N348) : `ORGANIZER_ADMIN` lit les vendeurs de ses commerçants
// internes. Les `x-roles` et les descriptions de `listVendors` et de `getVendor` d'avant sont remis ici avant les
// comparaisons « rien d'autre ne change » des missions antérieures. Gardé par `tools/contract-stability`
// (référence épinglée, empreintes des `x-roles` et des descriptions).
type Obj = Record<string, unknown>;

const BEFORE: ReadonlyArray<{ path: string; description: string }> = [
  {
    path: '/merchants/{merchant_id}/vendors',
    description: `Vendeurs du commerçant. Rôles : \`MERCHANT_ADMIN\` du commerçant ; \`OPERATOR_ADMIN\` du prestataire.
Commerçant hors du périmètre de la personne ou d'un autre prestataire : \`404\` neutre.
Aucun PIN, aucune empreinte de PIN ni aucun compteur d'échecs n'est renvoyé (\`locked\` seulement).
Pagination par curseur.
`,
  },
  {
    path: '/vendors/{vendor_id}',
    description:
      "Rôles : comme `listVendors`. Autre périmètre : `404` neutre. Ni PIN, ni empreinte, ni compteur d'échecs.\n",
  },
];

export function withoutAuditAuVendors<T>(spec: T): T {
  const copy = structuredClone(spec) as { paths: Record<string, Record<string, Obj>> };
  for (const { path, description } of BEFORE) {
    const get = copy.paths[path]?.get;
    if (!get) continue;
    get['x-roles'] = ['OPERATOR_ADMIN', 'MERCHANT_ADMIN'];
    get.description = description;
  }
  return copy as T;
}
