// Étape 1 du contrat 2.0 (ADR-277, ADR-305) : deux codes d'erreur et quatre actions d'approbation, ajoutés en fin de
// liste. Rien d'autre ne change ici ; les opérations de la spec 2.0 viennent aux étapes suivantes.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { withoutContractStep1 } from './gateway-v2-strip';
import { withoutMission14f } from './mission-14f-strip';
import { withoutMission14h } from './mission-14h-strip';
import { withoutMission14i } from './mission-14i-strip';
import { withoutMission14k } from './mission-14k-strip';
import { withoutAuditAuMerchantAdmins } from './audit-au-merchant-admins-strip';
import { withoutMission14m } from './mission-14m-strip';
import { withoutMissionAl } from './mission-al-strip';
import { withoutMissionPe } from './mission-pe-strip';
import { withoutMissionMu } from './mission-mu-strip';
import { withoutMissionRs } from './mission-rs-strip';
import { withoutMissionW } from './mission-w-strip';
import { withoutStaffAccounts } from './staff-accounts-strip';

type Obj = { [key: string]: unknown };
const ROOT = join(__dirname, '../../../../..');
// Mission 14f (fusionnée après) : ses codes suivent ceux de l'étape 1 ; ils sont retirés d'abord.
const spec = withoutMission14f(
  withoutMission14h(
    withoutMission14i(
      withoutMission14k(
        withoutMission14m(
          withoutMissionW(
            withoutStaffAccounts(
              withoutAuditAuMerchantAdmins(
                withoutMissionRs(
                  withoutMissionMu(
                    withoutMissionAl(
                      withoutMissionPe(
                        parse(readFileSync(join(ROOT, 'packages/contracts/openapi.yaml'), 'utf8')),
                      ),
                    ),
                  ),
                ) as never,
              ),
            ) as never,
          ) as never,
        ),
      ),
    ),
  ),
) as Obj;
const schemas = (doc: Obj): Obj => (doc.components as Obj).schemas as Obj;
const problem = (doc: Obj): { enum: string[]; description: string } =>
  schemas(doc).ProblemCode as { enum: string[]; description: string };
const action = (doc: Obj): { enum: string[]; description: string } =>
  schemas(doc).ApprovalAction as { enum: string[]; description: string };

describe('contrat 2.0, étape 1', () => {
  const before = withoutContractStep1(spec as never) as Obj;
  it('ajoute PIN_TOO_WEAK (422) et VENDOR_NOT_ALLOWED (403) en fin de liste, avec leur puce', () => {
    expect(problem(spec).enum.slice(problem(before).enum.length)).toEqual([
      'PIN_TOO_WEAK',
      'VENDOR_NOT_ALLOWED',
    ]);
    expect(problem(spec).description).toContain('- `PIN_TOO_WEAK` (422)');
    expect(problem(spec).description).toContain('- `VENDOR_NOT_ALLOWED` (403)');
    expect(problem(before).description).not.toContain('PIN_TOO_WEAK');
  });
  it("ajoute quatre actions d'approbation en fin de liste, sans en retirer", () => {
    expect(action(spec).enum.slice(action(before).enum.length)).toEqual([
      'APP_PSP_SELECTION',
      'EVENT_SETTLE',
      'EVENT_CLOSE',
      'OFFLINE_LIMITS_CHANGE',
    ]);
    expect(action(before).enum).toContain('EVENT_PSP_SELECTION');
    expect(action(before).enum).toHaveLength(25);
  });
  it("rien d'autre ne change : le reste du contrat est identique", () => {
    const strip = (doc: Obj): Obj => {
      const copy = structuredClone(doc);
      for (const s of ['ProblemCode', 'ApprovalAction']) delete schemas(copy)[s];
      return copy;
    };
    expect(strip(before)).toEqual(strip(spec));
  });
});
