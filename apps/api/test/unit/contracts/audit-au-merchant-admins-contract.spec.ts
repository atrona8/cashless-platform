// Contrat : administrateurs du commerçant par le `MERCHANT_ADMIN` (MCH-08, mission AU, WP16, ADR-380, OP-N351).
// La bande retire exactement les ajouts ; les trois opérations sont réservées au `MERCHANT_ADMIN` ; `MerchantAdmin`
// est une liste blanche de six clés ; `MerchantAdminInvite` ne porte ni rôle, ni portée, ni téléphone ; aucun `x-roles`
// d'une opération générique n'a changé (valeurs figées ici, `grantRole` et `revokeRole` compris : ADR-380 est corrigé).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import {
  MERCHANT_ADMINS_ADDED_OPERATIONS,
  MERCHANT_ADMINS_ADDED_PATHS,
  MERCHANT_ADMINS_PATH,
  withoutAuditAuMerchantAdmins,
} from './audit-au-merchant-admins-strip';

type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ROOT = join(__dirname, '../../../../..');
const spec = parse(readFileSync(join(ROOT, 'packages/contracts/openapi.yaml'), 'utf8')) as Obj;

const operations = (doc: Obj): Record<string, { path: string; method: string; op: Obj }> => {
  const out: Record<string, { path: string; method: string; op: Obj }> = {};
  for (const [path, item] of Object.entries<Obj>(doc.paths))
    for (const [method, op] of Object.entries<Obj>(item))
      if (op && typeof op === 'object' && op.operationId)
        out[op.operationId as string] = { path, method, op };
  return out;
};
const ops = operations(spec);

describe('bande des administrateurs du commerçant', () => {
  const stripped = withoutAuditAuMerchantAdmins(spec);

  it('retire les trois opérations, les deux chemins et le schéma d’invitation, rien d’autre', () => {
    const before = Object.keys(operations(spec));
    const after = Object.keys(operations(stripped));
    expect(before.filter((id) => !after.includes(id)).sort()).toEqual(
      [...MERCHANT_ADMINS_ADDED_OPERATIONS].sort(),
    );
    expect(after.filter((id) => !before.includes(id))).toEqual([]);
    for (const path of MERCHANT_ADMINS_ADDED_PATHS) {
      expect(spec.paths[path]).toBeDefined();
      expect(stripped.paths[path]).toBeUndefined();
    }
    expect(Object.keys(stripped.paths[MERCHANT_ADMINS_PATH])).toEqual(['get']);
    expect(stripped.components.schemas.MerchantAdminInvite).toBeUndefined();
    expect(Object.keys(stripped.components.schemas.MerchantAdmin.properties)).toEqual([
      'display_name',
      'granted_at',
    ]);
    expect(Object.keys(stripped.paths).length).toBe(Object.keys(spec.paths).length - 2);
    expect(Object.keys(stripped.components.schemas).length).toBe(
      Object.keys(spec.components.schemas).length - 1,
    );
  });
});

describe('contrat des trois opérations', () => {
  it.each([
    ['inviteMerchantAdmin', 'post', '/merchants/{merchant_id}/admins'],
    [
      'resendMerchantAdminInvitation',
      'post',
      '/merchants/{merchant_id}/admins/{assignment_id}/invitation',
    ],
    ['removeMerchantAdmin', 'post', '/merchants/{merchant_id}/admins/{assignment_id}/remove'],
  ])('%s : MERCHANT_ADMIN seul, clé d’idempotence, réauth récente', (id, method, path) => {
    const found = ops[id]!;
    expect([found.method, found.path]).toEqual([method, path]);
    expect(found.op['x-roles']).toEqual(['MERCHANT_ADMIN']);
    const refs = (found.op.parameters as Obj[]).map((p) => p.$ref);
    expect(refs).toContain('#/components/parameters/IdempotencyKey');
    expect(refs).toContain('#/components/parameters/MerchantId');
    if (id !== 'inviteMerchantAdmin')
      expect(refs).toContain('#/components/parameters/AssignmentId');
    expect(String(found.op.description).replace(/\s+/g, ' ')).toContain(
      'Exige une réauthentification récente (`auth_time` de moins de 300 secondes) : sinon `401 REAUTH_REQUIRED`, avant tout effet.',
    );
    expect(found.op.responses['200'] ?? found.op.responses['201']).toBeDefined();
  });

  it('MerchantAdmin : additionalProperties false, exactement les six clés', () => {
    const schema = spec.components.schemas.MerchantAdmin as Obj;
    expect(schema.additionalProperties).toBe(false);
    const keys = [
      'assignment_id',
      'can_remove',
      'can_resend_invitation',
      'display_name',
      'granted_at',
      'is_self',
    ];
    expect(Object.keys(schema.properties).sort()).toEqual(keys);
    expect([...schema.required].sort()).toEqual(keys);
  });

  it('MerchantAdminInvite : nom et e-mail seulement, ni rôle, ni portée, ni téléphone', () => {
    const schema = spec.components.schemas.MerchantAdminInvite as Obj;
    expect(Object.keys(schema.properties).sort()).toEqual(['display_name', 'email']);
    expect([...schema.required].sort()).toEqual(['display_name', 'email']);
    const text = JSON.stringify(schema.properties);
    for (const forbidden of ['role', 'scope_type', 'scope_id', 'phone'])
      expect(text).not.toContain(forbidden);
  });

  it('les opérations génériques ne sont pas ouvertes : x-roles inchangés (valeurs figées)', () => {
    const frozen: Record<string, string[]> = {
      grantRole: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'MERCHANT_ADMIN'],
      revokeRole: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'MERCHANT_ADMIN'],
      createStaffInvitation: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
      sendUserInvitation: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
      disableUser: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
    };
    for (const [id, roles] of Object.entries(frozen))
      expect([id, ops[id]!.op['x-roles']]).toEqual([id, roles]);
  });
});
