// Les suites partagent une base. `ALTER TABLE … DISABLE TRIGGER` hors transaction désarme les gardes de TOUTES les
// sessions, et la première suite qui réarme fait échouer l'autre (CI de la PR #89). Dans un montage :
// `SET session_replication_role = replica`, puis `= origin`, qui ne valent que pour la session.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const TEST_ROOT = join(__dirname, '..');
/** Seuls usages admis, avec leur raison. */
const ALLOWED = new Set([
  'support/manual-entry.ts', // désarmé et réarmé dans la même transaction
  'integration/sale-reversal-requests/seed-request.ts', // idem (`asOperator`)
  'integration/royalty/royalty-fixtures.ts', // idem
  'integration/identity/platform-admins-14k.spec.ts', // suite lancée seule
  'unit/shared-trigger-disarm.spec.ts',
]);

it('aucun montage ne désarme un déclencheur pour les suites voisines', () => {
  const found = readdirSync(TEST_ROOT, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => /DISABLE TRIGGER/.test(readFileSync(path, 'utf8')))
    .map((path) => relative(TEST_ROOT, path))
    .filter((path) => !ALLOWED.has(path));
  expect(found).toEqual([]);
});
