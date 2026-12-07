import { waitFor } from '@testing-library/react';
import { ObjectLabel } from '@/components/object-label';
import { OPERATION_ROLES } from '@/generated/operation-roles';
import { bffGet } from '@/lib/api/bff-client';
import { NAME_SOURCES } from '@/lib/names/sources';
import type { ObjectType } from '@/lib/names/types';
import { renderWithShell } from '../support/render';

jest.mock('@/lib/api/bff-client');
const get = bffGet as jest.Mock;
const ID = 'abc12345-aaaa-4bbb-8ccc-0123456789ab';
const ROLES = [
  'PLATFORM_ADMIN',
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
  'SUPERVISOR',
  'MERCHANT_ADMIN',
  'CASHIER',
] as const;
const TYPES = Object.keys(NAME_SOURCES) as ObjectType[];

beforeEach(() => {
  get.mockReset();
  get.mockResolvedValue({ data: [], has_more: false });
});

describe('NFR-003 : aucune opération refusée n’est appelée', () => {
  it.each(ROLES)('%s', async (role) => {
    const allowed = new Set<string>();
    for (const type of TYPES) {
      const op = NAME_SOURCES[type].operationId;
      if (op && (OPERATION_ROLES[op] as readonly string[]).includes(role)) allowed.add(op);
    }
    renderWithShell(
      <>
        {TYPES.map((type) => (
          <ObjectLabel key={type} type={type} id={ID} />
        ))}
      </>,
      { roles: [role] },
    );
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThanOrEqual(allowed.size));
    const called = get.mock.calls.map((c) => c[0] as string);
    for (const op of called) expect(allowed.has(op)).toBe(true);
    expect(new Set(called)).toEqual(allowed);
  });

  it('plateforme sans prestataire : pas de chemin impossible à construire', async () => {
    renderWithShell(<ObjectLabel type="event" id={ID} />, {
      roles: ['PLATFORM_ADMIN'],
      operatorId: null,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(get).not.toHaveBeenCalled();
  });
});
