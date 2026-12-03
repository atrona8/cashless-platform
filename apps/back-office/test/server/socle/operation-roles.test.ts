import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { OPERATION_ROLES } from '@/generated/operation-roles';

describe('carte des rôles x-roles', () => {
  it('est identique à ce que produit le contrat (--check)', () => {
    const script = join(__dirname, '../../../scripts/gen-operation-roles.mjs');
    expect(() => execFileSync('node', [script, '--check'], { stdio: 'pipe' })).not.toThrow();
  });

  it('porte des valeurs connues', () => {
    expect(OPERATION_ROLES.getStaffProfile).toContain('ORGANIZER_ADMIN');
    expect(OPERATION_ROLES.searchCustomerByPhone).not.toContain('PLATFORM_ADMIN');
    expect(OPERATION_ROLES.listCashSessions).toEqual(['ORGANIZER_ADMIN', 'SUPERVISOR']);
  });
});
