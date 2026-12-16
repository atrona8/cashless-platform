// Contrat : champ `StaffUser.kc_sync_pending` (mission AU, WP18, ADR-381, A16). Une seule clé de plus, booléenne,
// en lecture seule, hors `required` ; aucune autre clé, aucun `x-roles` de `StaffUser` ne change ; la bande
// retire exactement ce champ.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { KC_SYNC_PROPERTY, withoutAuditAuKcSync } from './audit-au-kc-sync-strip';

type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ROOT = join(__dirname, '../../../../..');
const spec = parse(readFileSync(join(ROOT, 'packages/contracts/openapi.yaml'), 'utf8')) as Obj;
const staffUser = spec.components.schemas.StaffUser as Obj;

describe('champ kc_sync_pending de StaffUser', () => {
  it('est un booléen en lecture seule, facultatif au schéma', () => {
    expect(staffUser.properties[KC_SYNC_PROPERTY]).toMatchObject({
      type: 'boolean',
      readOnly: true,
    });
    expect(staffUser.required).not.toContain(KC_SYNC_PROPERTY);
  });

  it('la bande retire ce champ et rien d’autre', () => {
    const stripped = withoutAuditAuKcSync(spec) as Obj;
    const before = Object.keys(staffUser.properties);
    const after = Object.keys(stripped.components.schemas.StaffUser.properties);
    expect(before.filter((k) => !after.includes(k))).toEqual([KC_SYNC_PROPERTY]);
    expect(after.filter((k) => !before.includes(k))).toEqual([]);
    expect(stripped.components.schemas.StaffUser.required).toEqual(staffUser.required);
  });

  it('StaffUser ne gagne aucun autre champ de app_user', () => {
    expect(Object.keys(staffUser.properties).sort()).toEqual(
      [
        'can_disable',
        'created_at',
        'disabled_at',
        'display_name',
        'email',
        'issuer',
        KC_SYNC_PROPERTY,
        'managed',
        'operator_id',
        'phone',
        'recent_audit',
        'role_assignments',
        'status',
        'subject',
        'user_id',
      ].sort(),
    );
  });
});
