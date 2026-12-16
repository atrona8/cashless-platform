// WP17 (T082) : `getCatalogVersion` est relayée comme le contrat la déclare, `version` est un entier strict ≥ 1.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { BFF_OPERATIONS, type BffOperation } from '@/server/bff/operations';
import { validatePathValues } from '@/server/bff/validate';
import { ADDED_WP17 } from './added-wp17';

const spec = parse(
  readFileSync(resolve(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
) as { paths: Record<string, Record<string, { operationId?: string }>> };
const POS = 'aaaaaaaa-0000-4000-8000-000000000001';
const op = BFF_OPERATIONS['getCatalogVersion'] as BffOperation;
const check = (version: string | null) => {
  const q = new URLSearchParams({ pos_id: POS });
  if (version !== null) q.set('version', version);
  return validatePathValues(op, q).ok;
};

describe('AU WP17 : relais de getCatalogVersion', () => {
  it.each(ADDED_WP17)('%s (%s %s) correspond à openapi.yaml', (name, method, path) => {
    expect(spec.paths[path]?.[method.toLowerCase()]?.operationId).toBe(name);
    expect([op.method, op.path, op.write, op.idempotent]).toEqual([
      'GET',
      path,
      undefined,
      undefined,
    ]);
    expect([...op.pathParams]).toEqual(['pos_id', 'version']);
    expect(op.query).toEqual([]);
  });

  it.each(['1', '2', '42', '99999'])('accepte version %j', (v) => {
    expect(check(v)).toBe(true);
  });

  it.each(['0', '-1', '1.5', '01', '+1', '1e2', ' 1', '', '../1', '1/2', '100000', 'abc'])(
    'refuse version %j',
    (v) => {
      expect(check(v)).toBe(false);
    },
  );

  it('refuse une version absente', () => {
    expect(check(null)).toBe(false);
  });
});
