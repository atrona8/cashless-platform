// Aide des tests de contrat figés avant la mission E (personnel et droits) : retire du contrat courant les seuls
// ajouts de la mission E (huit chemins et opérations, douze schémas, un paramètre, trois codes de problème, décision du
// porteur du 13/12/2026, ADR-307, ADR-358 à ADR-362) et RESTAURE les modifications d'existant (rôles de sept opérations,
// textes réécrits, champs ajoutés ou retirés des schémas, retraits de `VendorCreate.pin` et `VendorPinChange.pin`) pour
// retrouver le contrat d'avant. Ce n'est pas une suite de tests. Chaque ajout retiré doit exister : s'il manque, l'aide
// lève une erreur. La mission E est la plus récente : `withoutStaffAccounts` l'applique en premier, avant `withoutMissionK`.

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const MISSION_E_PATHS = [
  '/operators/{operator_id}/users/{user_id}/enable',
  '/cashiers/{cashier_id}/activate',
  '/staff-sessions',
  '/approval-tokens',
  '/vendors/{vendor_id}/activate',
  '/vendors/{vendor_id}/pin-change',
  '/vendors/{vendor_id}/unlock',
  '/cashiers/{cashier_id}/unlock',
] as const;
export const MISSION_E_OPERATIONS = [
  'enableUser',
  'activateCashier',
  'createStaffSession',
  'createApprovalToken',
  'activateVendor',
  'changeVendorPin',
  'unlockVendor',
  'unlockCashier',
] as const;
export const MISSION_E_SCHEMAS = [
  'CashierActivation',
  'StaffSessionCreate',
  'StaffSession',
  'ApprovalTokenCreate',
  'ApprovalTokenIssued',
  'VendorActivation',
  'VendorPinSelfChange',
  'VendorCreated',
  'VendorSecretIssued',
  'CashierState',
  'DeviceCashier',
  'UserAuditEntry',
] as const;
export const MISSION_E_PARAMETERS = ['CashierId'] as const;
/** Codes de problème ajoutés à  (énumération et lignes de description). */
export const MISSION_E_PROBLEM_CODES = [
  'STAFF_PIN_INVALID',
  'ACTIVATION_CODE_INVALID',
  'USER_HAS_OTHER_MANAGERS',
] as const;

/** Valeurs d'avant la mission E (chemin dans le contrat) ;  : champ ajouté par la mission. */
export const MISSION_E_RESTORES: ReadonlyArray<{
  path: readonly string[];
  value?: Json;
  remove?: true;
}> = [
  {
    path: ['paths', '/device/config', 'get', 'description'],
    value:
      "Configuration complète du terminal appelant : affectation (événement, devise, point de vente,\nstation), mode d'application, catalogue, politique hors ligne effective (`effective_offline_policy`),\nclés publiques de vérification du snapshot (ECDSA P-256 par défaut), autorité de débit courante et époque,\nheure serveur (pour la correction d'horloge). Supporte `If-None-Match` (ETag).\n",
  },
  {
    path: ['paths', '/merchants/{merchant_id}/vendors', 'post', 'x-roles'],
    value: ['OPERATOR_ADMIN', 'MERCHANT_ADMIN'],
  },
  {
    path: ['paths', '/merchants/{merchant_id}/vendors', 'post', 'summary'],
    value: 'Créer un vendeur (nom et PIN)',
  },
  {
    path: ['paths', '/merchants/{merchant_id}/vendors', 'post', 'description'],
    value:
      "Crée un vendeur `ACTIVE` du commerçant avec son PIN (exactement 6 chiffres). Le serveur ne garde que\nl'empreinte argon2id du PIN, calculée par l'API ; le PIN n'est jamais renvoyé, journalisé ni audité. PIN\nmal formé : `422 VALIDATION_FAILED`, sans écho de la valeur. Une ligne d'audit (sans PIN ni\nempreinte). Rôles : `MERCHANT_ADMIN` du commerçant ; `OPERATOR_ADMIN` du prestataire. Autre périmètre :\n`404` neutre.\n",
  },
  {
    path: [
      'paths',
      '/merchants/{merchant_id}/vendors',
      'post',
      'requestBody',
      'content',
      'application/json',
      'example',
      'pin',
    ],
    value: '482913',
  },
  {
    path: ['paths', '/merchants/{merchant_id}/vendors', 'post', 'responses', '201', 'description'],
    value: 'Vendeur créé.',
  },
  {
    path: [
      'paths',
      '/merchants/{merchant_id}/vendors',
      'post',
      'responses',
      '201',
      'content',
      'application/json',
      'schema',
      '$ref',
    ],
    value: '#/components/schemas/Vendor',
  },
  {
    path: ['paths', '/vendors/{vendor_id}/pin', 'post', 'x-roles'],
    value: ['OPERATOR_ADMIN', 'MERCHANT_ADMIN'],
  },
  {
    path: ['paths', '/vendors/{vendor_id}/pin', 'post', 'summary'],
    value: 'Donner un nouveau PIN à un vendeur (débloque)',
  },
  {
    path: ['paths', '/vendors/{vendor_id}/pin', 'post', 'description'],
    value:
      "Remplace l'empreinte du PIN (exactement 6 chiffres), remet le compteur d'échecs à 0, lève le blocage et\nferme les sessions ouvertes du vendeur (`PIN_CHANGED`). Seul moyen de débloquer un vendeur bloqué après\n5 PIN faux. PIN mal formé : `422 VALIDATION_FAILED`, sans écho de la valeur. Une ligne d'audit\n(sans PIN ni empreinte). Rôles : comme `createVendor`. Autre périmètre : `404`.\n",
  },
  {
    path: ['paths', '/vendors/{vendor_id}/pin', 'post', 'requestBody'],
    value: {
      required: true,
      content: { 'application/json': { schema: { $ref: '#/components/schemas/VendorPinChange' } } },
    },
  },
  {
    path: ['paths', '/vendors/{vendor_id}/pin', 'post', 'responses', '200', 'description'],
    value: 'PIN changé, vendeur débloqué.',
  },
  {
    path: [
      'paths',
      '/vendors/{vendor_id}/pin',
      'post',
      'responses',
      '200',
      'content',
      'application/json',
      'schema',
      '$ref',
    ],
    value: '#/components/schemas/Vendor',
  },
  {
    path: ['paths', '/vendors/{vendor_id}/status', 'post', 'x-roles'],
    value: ['OPERATOR_ADMIN', 'MERCHANT_ADMIN'],
  },
  {
    path: ['paths', '/vendor-sessions/vendors', 'get', 'description'],
    value:
      "`vendor_id` et `display_name` des vendeurs `ACTIVE` du commerçant du point de vente du terminal, rien\nd'autre (ni statut de blocage, ni compteur, ni empreinte). Sert l'écran de choix du vendeur.\n",
  },
  {
    path: ['paths', '/operators/{operator_id}/users/{user_id}/disable', 'post', 'x-roles'],
    value: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN'],
  },
  {
    path: ['paths', '/operators/{operator_id}/users/{user_id}/disable', 'post', 'description'],
    value:
      "Définitif : la personne ne peut plus s'authentifier (`401` dès la requête suivante) ; ses attributions sont\nconservées pour l'historique. Désactiver le dernier `PLATFORM_ADMIN` : `403 FORBIDDEN`. Déjà désactivée :\n`409 CONFLICT_STATE`. Journalisé (`USER_DISABLED`). Rôles : `PLATFORM_ADMIN`, `OPERATOR_ADMIN`.\n",
  },
  {
    path: ['paths', '/operators/{operator_id}/users/{user_id}/role-assignments', 'post', 'x-roles'],
    value: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
  },
  {
    path: [
      'paths',
      '/operators/{operator_id}/users/{user_id}/role-assignments',
      'post',
      'description',
    ],
    value:
      'Qui peut attribuer quoi : `PLATFORM_ADMIN` → `OPERATOR_ADMIN` (prestataire) ; `OPERATOR_ADMIN` →\n`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` dans son prestataire ;\n`ORGANIZER_ADMIN` → `SUPERVISOR`, `CASHIER` sur son organisateur ou ses événements, `MERCHANT_ADMIN` sur les\ncommerçants qui participent à ses événements. Jamais à soi-même (`403`). Droit insuffisant : `403`. Rôle et\nportée incompatibles, `VENDOR` ou `CUSTOMER` : `422 VALIDATION_FAILED`. Attribution active identique :\n`409 CONFLICT_STATE`. `PLATFORM_ADMIN` se donne par `createPlatformAdmin`. Journalisé (`ROLE_GRANTED`).\n',
  },
  {
    path: [
      'paths',
      '/operators/{operator_id}/role-assignments/{assignment_id}/revoke',
      'post',
      'x-roles',
    ],
    value: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
  },
  {
    path: ['paths', '/operators/{operator_id}/merchants', 'post', 'x-roles'],
    value: ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
  },
  {
    path: ['paths', '/operators/{operator_id}/merchants', 'post', 'description'],
    value:
      'Crée la partie `MERCHANT` dans le prestataire du chemin ; elle est inscrite ensuite aux événements par\n`createParticipation`. Journalisé (`MERCHANT_CREATED`). Rôles : `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`.\n',
  },
  {
    path: [
      'paths',
      '/operators/{operator_id}/users/{user_id}/cashier-access',
      'post',
      'description',
    ],
    value:
      "Émet le code d'activation d'un caissier d'un événement de l'organisateur (ORG-12, ADR-339) : 8 chiffres, valables 72\nheures, affichés une seule fois. Émettre un nouveau code annule le précédent. Le serveur n'en garde qu'une empreinte\n(HMAC-SHA256 à clé dédiée). Le code part une seule fois : un rejeu de la même clé d'idempotence ne le renvoie pas (route\n`transient`, refus au rejeu, `409 CONFLICT_STATE`), et il n'apparaît dans aucun journal, aucune ligne d'audit ni aucune\nréponse rejouée. L'activation et le choix du PIN arrivent avec la session du personnel (mission E). Exige une réauthentification récente (`auth_time` de moins de 300 secondes) : sinon `401 REAUTH_REQUIRED`, avant tout effet. Personne qui\nn'est pas caissier d'un événement de l'organisateur, ou hors du périmètre : `404` neutre. Journalisé\n(`CASHIER_ACCESS_CODE_ISSUED`, sans code ni empreinte). Rôle : `ORGANIZER_ADMIN` seul.\n",
  },
  { path: ['components', 'schemas', 'DeviceConfig', 'properties', 'cashiers'], remove: true },
  { path: ['components', 'schemas', 'Vendor', 'properties', 'state'], remove: true },
  { path: ['components', 'schemas', 'VendorCreate', 'required'], value: ['display_name', 'pin'] },
  {
    path: ['components', 'schemas', 'VendorCreate', 'properties', 'pin'],
    value: {
      type: 'string',
      writeOnly: true,
      pattern: '^[0-9]{6}$',
      description:
        "PIN du vendeur : exactement 6 chiffres. Jamais renvoyé, journalisé ni audité ; le serveur n'en garde\nque l'empreinte argon2id. Mal formé : `422 VALIDATION_FAILED`, sans écho de la valeur.\n",
    },
  },
  { path: ['components', 'schemas', 'VendorPinChange', 'required'], value: ['pin'] },
  {
    path: ['components', 'schemas', 'VendorPinChange', 'properties', 'pin'],
    value: {
      type: 'string',
      writeOnly: true,
      pattern: '^[0-9]{6}$',
      description:
        "PIN du vendeur : exactement 6 chiffres. Jamais renvoyé, journalisé ni audité ; le serveur n'en garde\nque l'empreinte argon2id. Mal formé : `422 VALIDATION_FAILED`, sans écho de la valeur.\n",
    },
  },
  { path: ['components', 'schemas', 'VendorPinChange', 'description'], remove: true },
  { path: ['components', 'schemas', 'TerminalVendor', 'properties', 'state'], remove: true },
  { path: ['components', 'schemas', 'RoleAssignment', 'properties', 'managed'], remove: true },
  { path: ['components', 'schemas', 'StaffUser', 'properties', 'managed'], remove: true },
  { path: ['components', 'schemas', 'StaffUser', 'properties', 'can_disable'], remove: true },
  { path: ['components', 'schemas', 'StaffUser', 'properties', 'recent_audit'], remove: true },
];

function fail(what: string): never {
  throw new Error(`withoutMissionE : ajout de la mission E introuvable dans le contrat (${what})`);
}

function parentOf(root: Obj, path: readonly string[]): Obj {
  let node: Json = root;
  for (const key of path.slice(0, -1)) {
    if (node === null || typeof node !== 'object' || !(key in (node as Obj))) fail(path.join('/'));
    node = (node as Obj)[key] as Json;
  }
  return node as Obj;
}

/** Copie du contrat sans les ajouts de la mission E, modifications restaurées. */
export function withoutMissionE(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const paths = copy.paths as Obj;
  const found = new Set<string>();
  for (const path of MISSION_E_PATHS) {
    if (!(path in paths)) fail(path);
    for (const op of Object.values(paths[path] as Obj)) {
      const id = (op as Obj | null)?.operationId;
      if (typeof id === 'string') found.add(id);
    }
    delete paths[path];
  }
  for (const id of MISSION_E_OPERATIONS) if (!found.has(id)) fail(`opération ${id}`);
  if (found.size !== MISSION_E_OPERATIONS.length)
    fail('opération en trop dans les chemins retirés');
  const components = copy.components as Obj;
  const schemas = components.schemas as Obj;
  for (const name of MISSION_E_SCHEMAS) {
    if (!(name in schemas)) fail(name);
    delete schemas[name];
  }
  const parameters = components.parameters as Obj;
  for (const name of MISSION_E_PARAMETERS) {
    if (!(name in parameters)) fail(`paramètre ${name}`);
    delete parameters[name];
  }
  for (const restore of MISSION_E_RESTORES) {
    const parent = parentOf(copy, restore.path);
    const key = restore.path[restore.path.length - 1]!;
    if (restore.remove) {
      if (!(key in parent)) fail(restore.path.join('/'));
      delete parent[key];
    } else parent[key] = structuredClone(restore.value as Json);
  }
  const problem = schemas.ProblemCode as Obj;
  const codes = problem.enum as string[];
  for (const code of MISSION_E_PROBLEM_CODES) {
    const at = codes.indexOf(code);
    if (at < 0) fail(`code ${code}`);
    codes.splice(at, 1);
    const bullet = new RegExp(`\\n( *)- \`${code}\` \\(\\d+[^)]*\\)[^\\n]*(\\n\\1  [^\\n]*)*`, 'u');
    const description = problem.description as string;
    if (!bullet.test(description)) fail(`description de ${code}`);
    problem.description = description.replace(bullet, '');
  }
  return copy;
}
