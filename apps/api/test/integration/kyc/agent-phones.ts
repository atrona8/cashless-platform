// Depuis la migration 0150 (FR-016, AL-053), un agent sans téléphone ne peut pas identifier : les
// personnes des mondes de test, créées avec leur seul e-mail, reçoivent ici un numéro.
import { freshPhone } from '../../support/customer-auth';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';

export async function givePhones(...agents: TestPerson[]): Promise<void> {
  await withOwner(async (db) => {
    for (const { userId } of agents)
      await db.query('UPDATE app_user SET phone = $2 WHERE id = $1 AND phone IS NULL', [
        userId,
        freshPhone(),
      ]);
  });
}
