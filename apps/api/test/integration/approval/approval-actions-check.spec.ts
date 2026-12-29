// AL-014 : la contrainte `approval_request_action_check` (migration 0150) admet exactement les
// actions du contrat (`ApprovalAction`, openapi.yaml). Échoue dès qu'une des deux listes bouge
// seule.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { withOwner } from '../../support/db';

interface Contract {
  components: { schemas: { ApprovalAction: { enum: string[] } } };
}

it('les actions admises en base sont celles du contrat', async () => {
  const contract = parse(
    readFileSync(join(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
  ) as Contract;
  const definition = await withOwner(async (db) => {
    const { rows } = await db.query<{ def: string }>(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
        WHERE conname = 'approval_request_action_check'`,
    );
    return rows[0]!.def;
  });
  const inBase = [...definition.matchAll(/'([A-Z_]+)'::text/g)].map((m) => m[1]!);
  expect([...inBase].sort()).toEqual([...contract.components.schemas.ApprovalAction.enum].sort());
});
