// Mission E (personnel et droits ; ADR-307, ADR-358 à ADR-362) : le contrat porte les huit opérations décidées par le
// porteur le 13/12/2026, les rôles réduits ou précisés, les deux retraits de PIN, trois codes de problème, et rien
// d'autre. La bande `withoutMissionE` doit restituer exactement le contrat d'avant.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROBLEM_CODES, PROBLEM_STATUSES } from '@cashless/contracts';
import { parse } from 'yaml';
import { withoutAuditAu1 } from './audit-au1-strip';
import { withoutAuditAuMerchantAdmins } from './audit-au-merchant-admins-strip';
import { withoutMission14o } from './mission-14o-strip';
import { withoutMissionAl } from './mission-al-strip';
import { withoutMissionRe } from './mission-re-strip';
import { withoutMissionMu } from './mission-mu-strip';
import { withoutMissionRs } from './mission-rs-strip';
import { withoutAuditAuKcSync } from './audit-au-kc-sync-strip';
import { withoutAuditAuVendors } from './audit-au-vendors-strip';
import { withoutAuditAu3 } from './audit-au3-strip';
import { withoutAuditAu4 } from './audit-au4-strip';
import {
  MISSION_E_OPERATIONS,
  MISSION_E_PARAMETERS,
  MISSION_E_PATHS,
  MISSION_E_PROBLEM_CODES,
  MISSION_E_SCHEMAS,
  withoutMissionE,
} from './mission-e-strip';

/** Dernier commit qui a touché le contrat avant la mission E (23 opérations de K dans x-roles). */
const BASE_COMMIT = 'ec4499b9d';
const CONTRACT = 'packages/contracts/openapi.yaml';
const ROOT = join(__dirname, '../../../../..');
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

const spec = parse(readFileSync(join(ROOT, CONTRACT), 'utf8')) as Obj;
const paths = spec.paths as Obj;
const schemas = (spec.components as Obj).schemas as Obj;

function operations(): Map<string, Obj> {
  const out = new Map<string, Obj>();
  for (const item of Object.values(paths)) {
    for (const method of METHODS) {
      const op = (item as Obj)[method] as Obj | undefined;
      if (op && typeof op.operationId === 'string') out.set(op.operationId, op);
    }
  }
  return out;
}
const ops = operations();

const TERMINAL_SECURITY = ['deviceMtls', 'deviceToken', 'deviceSignature'];
/** operationId -> x-roles voulus (interfaces.md §1.1 et §1.2). */
const ADDED_ROLES: Record<string, string[]> = {
  enableUser: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
  activateCashier: ['DEVICE'],
  createStaffSession: ['DEVICE'],
  createApprovalToken: ['DEVICE'],
  activateVendor: ['DEVICE'],
  changeVendorPin: ['VENDOR', 'DEVICE'],
  unlockVendor: ['ORGANIZER_ADMIN', 'MERCHANT_ADMIN', 'SUPERVISOR', 'DEVICE'],
  unlockCashier: ['ORGANIZER_ADMIN', 'SUPERVISOR', 'DEVICE'],
};
/** Rôles après la mission : `OPERATOR_ADMIN` ne crée plus ni commerçant ni vendeur (renforcement). */
const MODIFIED_ROLES: Record<string, string[]> = {
  createMerchant: ['ORGANIZER_ADMIN'],
  createVendor: ['ORGANIZER_ADMIN', 'MERCHANT_ADMIN'],
  setVendorPin: ['ORGANIZER_ADMIN', 'MERCHANT_ADMIN'],
  setVendorStatus: ['ORGANIZER_ADMIN', 'MERCHANT_ADMIN'],
  grantRole: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'MERCHANT_ADMIN'],
  revokeRole: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'MERCHANT_ADMIN'],
  disableUser: ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
};
/** Réponses qui portent un secret : elles se disent transitoires (E3). */
const SECRET_SCHEMAS = ['StaffSession', 'ApprovalTokenIssued', 'VendorSecretIssued'];
const SECRET_RESPONSES = ['createVendor', 'setVendorPin'];

describe('contrat de la mission E', () => {
  it('les huit opérations ajoutées existent, avec leurs x-roles', () => {
    expect([...MISSION_E_OPERATIONS].sort()).toEqual(Object.keys(ADDED_ROLES).sort());
    for (const [id, roles] of Object.entries(ADDED_ROLES)) {
      expect([id, ops.get(id)?.['x-roles']]).toEqual([id, roles]);
    }
    for (const path of MISSION_E_PATHS) expect(paths).toHaveProperty([path]);
  });

  it('une opération de terminal garde ses trois schémas de sécurité', () => {
    const terminalOnly = ['activateCashier', 'createStaffSession', 'createApprovalToken'];
    terminalOnly.push('activateVendor', 'changeVendorPin');
    for (const id of terminalOnly) {
      const security = ops.get(id)?.security as Obj[] | undefined;
      expect([id, security?.length]).toEqual([id, 1]);
      expect([id, Object.keys(security![0]!).sort()]).toEqual([id, [...TERMINAL_SECURITY].sort()]);
    }
    for (const id of ['unlockVendor', 'unlockCashier']) {
      const security = ops.get(id)?.security as Obj[];
      expect(security.some((s) => 'humanBearer' in s)).toBe(true);
      expect(security.some((s) => TERMINAL_SECURITY.every((scheme) => scheme in s))).toBe(true);
    }
  });

  it('les rôles modifiés : le prestataire ne crée plus ni commerçant ni vendeur', () => {
    for (const [id, roles] of Object.entries(MODIFIED_ROLES)) {
      expect([id, ops.get(id)?.['x-roles']]).toEqual([id, roles]);
    }
    for (const id of ['createMerchant', 'createVendor', 'setVendorPin', 'setVendorStatus']) {
      expect(ops.get(id)?.['x-roles']).not.toContain('OPERATOR_ADMIN');
    }
  });

  it('les deux retraits de PIN (ADR-307) : VendorCreate.pin et VendorPinChange.pin', () => {
    for (const name of ['VendorCreate', 'VendorPinChange']) {
      const schema = schemas[name] as Obj;
      expect(Object.keys(schema.properties as Obj)).not.toContain('pin');
      expect(schema.required as string[]).not.toContain('pin');
    }
    const body = (ops.get('setVendorPin') as Obj).requestBody;
    expect(body).toBeUndefined();
  });

  it('un code de problème de la mission a un statut au contrat et le message de ses refus est unique', () => {
    expect([...MISSION_E_PROBLEM_CODES].sort()).toEqual(
      ['ACTIVATION_CODE_INVALID', 'STAFF_PIN_INVALID', 'USER_HAS_OTHER_MANAGERS'].sort(),
    );
    const expected = {
      STAFF_PIN_INVALID: 401,
      ACTIVATION_CODE_INVALID: 401,
      USER_HAS_OTHER_MANAGERS: 403,
    };
    for (const code of MISSION_E_PROBLEM_CODES) {
      expect(PROBLEM_CODES).toContain(code);
      expect(PROBLEM_STATUSES[code]).toEqual([expected[code]]);
    }
  });

  it('une réponse qui porte un secret se dit transitoire', () => {
    for (const name of SECRET_SCHEMAS) {
      expect([name, String((schemas[name] as Obj).description)]).toEqual([
        name,
        expect.stringContaining('transitoire'),
      ]);
    }
    expect(String((schemas.VendorCreated as Obj).description)).toContain('transitoire');
    for (const id of SECRET_RESPONSES) {
      const responses = (ops.get(id) as Obj).responses as Obj;
      const ok = (responses['201'] ?? responses['200']) as Obj;
      expect([id, String(ok.description)]).toEqual([id, expect.stringContaining('transitoire')]);
    }
  });

  it('aucun exemple du contrat ne contient de code, de PIN ni de jeton réels (NFR-002)', () => {
    const text = JSON.stringify([
      ...MISSION_E_PATHS.map((p) => paths[p]),
      ...MISSION_E_SCHEMAS.map((n) => schemas[n]),
    ]);
    // Valeurs d'exemple évidentes seulement : jamais un code ou un PIN plausible.
    const examples = [...text.matchAll(/"(?:code|pin|old_pin|new_pin)":"(\d+)"/g)].map((m) => m[1]);
    for (const value of examples) expect(['00000000', '000000']).toContain(value);
    expect(text).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}/);
  });

  it('la bande restitue le contrat d’avant la mission E, et chaque ajout retiré existe', () => {
    const base = parse(
      execFileSync('git', ['show', `${BASE_COMMIT}:${CONTRACT}`], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      }),
    ) as Obj;
    // Les changements de l'audit (PR #68, arrivés après E dans AU) sont retirés d'abord.
    const afterE = withoutAuditAu4(
      withoutAuditAu3(
        withoutAuditAu1(
          withoutAuditAuMerchantAdmins(
            withoutAuditAuVendors(
              withoutAuditAuKcSync(
                withoutMission14o(
                  withoutMissionRs(withoutMissionMu(withoutMissionAl(withoutMissionRe(spec)))),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    expect(withoutMissionE(afterE)).toEqual(base);
    expect(MISSION_E_SCHEMAS).toHaveLength(12);
    expect(MISSION_E_PARAMETERS).toEqual(['CashierId']);
  });
});
