// Audit du back-office, mission AU, WP16 (ADR-380, OP-N351) : le `MERCHANT_ADMIN` invite, relance et retire les
// administrateurs de son commerçant. L'opération `inviteMerchantAdmin`, les deux chemins `…/{assignment_id}/invitation`
// et `…/{assignment_id}/remove` et le schéma `MerchantAdminInvite` sont retirés ici, avant les comparaisons « rien
// d'autre ne change » des missions antérieures, et AVANT `withoutMission14m` (qui retire tout le chemin des
// administrateurs et refuse une opération en trop). La description de `listMerchantAdmins` et le schéma
// `MerchantAdmin` d'avant (deux clés) sont remis aussi : la mission E compare au contrat d'origine. Gardé par `tools/contract-stability` (référence épinglée, empreintes des chemins et des schémas).
type Obj = Record<string, unknown>;

export const MERCHANT_ADMINS_PATH = '/merchants/{merchant_id}/admins';
export const MERCHANT_ADMINS_ADDED_PATHS: readonly string[] = [
  '/merchants/{merchant_id}/admins/{assignment_id}/invitation',
  '/merchants/{merchant_id}/admins/{assignment_id}/remove',
];
export const MERCHANT_ADMINS_ADDED_OPERATIONS = [
  'inviteMerchantAdmin',
  'resendMerchantAdminInvitation',
  'removeMerchantAdmin',
] as const;

const LIST_DESCRIPTION = `Administrateurs actifs du commerçant (MCH-08) : nom affiché et date d'attribution seulement, sans e-mail, téléphone
ni identifiant de personne. Rôle : \`MERCHANT_ADMIN\` du commerçant ; un autre commerçant, ou hors portée : \`404\` neutre.
Pagination par curseur ; curseur invalide : \`422 VALIDATION_FAILED\`.
`;

export function withoutAuditAuMerchantAdmins<T>(spec: T): T {
  const copy = structuredClone(spec) as {
    paths: Record<string, Obj>;
    components: { schemas: Record<string, unknown> };
  };
  delete copy.paths[MERCHANT_ADMINS_PATH]?.post;
  for (const path of MERCHANT_ADMINS_ADDED_PATHS) delete copy.paths[path];
  delete copy.components.schemas.MerchantAdminInvite;
  const list = copy.paths[MERCHANT_ADMINS_PATH]?.get as Obj | undefined;
  if (list) list.description = LIST_DESCRIPTION;
  copy.components.schemas.MerchantAdmin = {
    type: 'object',
    additionalProperties: false,
    description:
      "Administrateur actif d'un commerçant, avec son nom affiché et sa date d'attribution seulement.",
    required: ['display_name', 'granted_at'],
    properties: {
      display_name: { type: 'string' },
      granted_at: { $ref: '#/components/schemas/Timestamp' },
    },
  };
  return copy as T;
}
