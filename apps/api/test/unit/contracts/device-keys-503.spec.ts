// D5 (mission 12b-2, décision du porteur du 30/11/2026, ADR-241) : `enrollDevice` et `refreshDeviceToken`
// déclarent aussi la réponse `503 SERVICE_UNAVAILABLE`, et leur description gagne une phrase en fin de texte.
// Rien d'autre ne change dans le contrat.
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
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { withoutMissionA } from './gateway-v2-strip';
import { withoutMission14f } from './mission-14f-strip';
import { withoutMission14h } from './mission-14h-strip';
import { withoutMission14i } from './mission-14i-strip';
import { withoutMission14k } from './mission-14k-strip';
import { withoutMission14m } from './mission-14m-strip';
import { withoutMissionW } from './mission-w-strip';
import { withoutStaffAccounts } from './staff-accounts-strip';

const ROOT = join(__dirname, '../../../../..');
const CONTRACT = join(ROOT, 'packages/contracts/openapi.yaml');
const SERVICE_UNAVAILABLE = { $ref: '#/components/responses/ServiceUnavailable' };
const ENROLL = '/device-enrollments';
const REFRESH = '/device-tokens/refresh';
/** Nombre de réponses `503` du contrat de `main` (e47fd7d8) : la mission en ajoute exactement deux. */
const MAIN_503_COUNT = 5;
/**
 * Empreinte du contrat de `main` (e47fd7d8) privé de la description des deux opérations (les `503` n'y
 * existent pas). Le contrat courant, privé des deux `503` et de ces deux descriptions, doit la reproduire.
 */
// Mission B (retrait des remboursements, ADR-307) : empreinte recalculée, le contrat de `main` privé de ses textes
// est désormais celui d'après les retraits de la mission B (voir `contract-refund-removal.spec.ts`).
const FINGERPRINT_WITHOUT_D5 = 'f05ab1ecc91cfb12ee211ea084d847f5ec632248cbb55209d8e1f32a036d66ba';
/** SHA-256 des descriptions de `main` (e47fd7d8) : le texte courant doit en être l'extension exacte. */
const MAIN_DESCRIPTION_SHA256: Record<string, string> = {
  [ENROLL]: 'b1501a4d3d5ae43461ef813494ae4544afb32b5be9f42f8112995a2414a84a5d',
  [REFRESH]: '8c05e05f13f4d3354ea76004be6e3ad0756d60e7c43f323352e80c04eba41a2e',
};
/** Phrase ajoutée en fin de description (texte YAML déjà désindenté). */
const ADDED_SENTENCE: Record<string, string> = {
  [ENROLL]:
    "`503 SERVICE_UNAVAILABLE` : les clés de l'autorité des terminaux sont momentanément indisponibles ; rien\n" +
    "n'est écrit et le code n'est pas consommé. Réessayer l'enrôlement avec le même code, après `Retry-After`.\n",
  [REFRESH]:
    '`503 SERVICE_UNAVAILABLE` : le signataire des jetons est momentanément indisponible ; le jeton de\n' +
    "rafraîchissement n'est pas consommé. Réessayer le renouvellement avec le même jeton de rafraîchissement et\n" +
    'un nouveau nonce, après `Retry-After`.\n',
};

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

function canonical(value: Json | undefined): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');
// Mission A (ADR-307, ADR-308) : ses changements sont retirés avant la comparaison à `main`.
// Mission 14f : ses ajouts rétrocompatibles (C-001) sont retirés comme ceux de la mission A.
const load = (): Obj =>
  withoutMission14f(
    withoutMission14h(
      withoutMissionA(
        withoutMission14i(
          withoutMission14k(
            withoutMission14m(
              withoutMissionW(
                withoutStaffAccounts(
                  withoutAuditAu4(
                    withoutAuditAu3(
                      withoutAuditAu1(
                        withoutAuditAuMerchantAdmins(
                          withoutAuditAuVendors(
                            withoutAuditAuKcSync(
                              withoutMission14o(
                                withoutMissionRs(
                                  withoutMissionMu(
                                    withoutMissionAl(
                                      withoutMissionRe(parse(readFileSync(CONTRACT, 'utf8'))),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ) as Obj,
                ) as never,
              ) as never,
            ),
          ),
        ),
      ),
    ),
  );
const operation = (spec: Obj, path: string): Obj => ((spec.paths as Obj)[path] as Obj).post as Obj;
const responses = (spec: Obj, path: string): Obj => operation(spec, path).responses as Obj;

function count503(spec: Obj): number {
  let n = 0;
  for (const item of Object.values(spec.paths as Obj)) {
    for (const op of Object.values(item as Obj)) {
      if (op !== null && typeof op === 'object' && !Array.isArray(op)) {
        if ('503' in ((op.responses as Obj | undefined) ?? {})) n += 1;
      }
    }
  }
  return n;
}

function fingerprintWithoutD5(spec: Obj): string {
  const copy = structuredClone(spec);
  for (const path of [ENROLL, REFRESH]) {
    delete responses(copy, path)['503'];
    delete operation(copy, path).description;
  }
  return sha256(canonical(copy));
}

describe('contrat 12b-2 : 503 SERVICE_UNAVAILABLE sur enrollDevice et refreshDeviceToken (D5)', () => {
  it('les deux opérations déclarent 503 par la référence commune et gardent leurs réponses', () => {
    const spec = load();
    expect(Object.keys(responses(spec, ENROLL)).sort()).toEqual([
      '201',
      '400',
      '409',
      '422',
      '429',
      '503',
    ]);
    expect(Object.keys(responses(spec, REFRESH)).sort()).toEqual([
      '200',
      '400',
      '401',
      '403',
      '409',
      '503',
    ]);
    expect(responses(spec, ENROLL)['503']).toEqual(SERVICE_UNAVAILABLE);
    expect(responses(spec, REFRESH)['503']).toEqual(SERVICE_UNAVAILABLE);
  });

  it('rien d autre ne change : empreinte du contrat de main sans les deux 503 ni descriptions', () => {
    expect(fingerprintWithoutD5(load())).toBe(FINGERPRINT_WITHOUT_D5);
  });

  it('chaque description est celle de main suivie de la phrase de D5, ajoutée en fin de texte', () => {
    const spec = load();
    for (const path of [ENROLL, REFRESH]) {
      const text = operation(spec, path).description as string;
      const sentence = ADDED_SENTENCE[path] ?? '';
      expect(text.endsWith(sentence)).toBe(true);
      expect(sha256(text.slice(0, text.length - sentence.length))).toBe(
        MAIN_DESCRIPTION_SHA256[path],
      );
    }
  });

  it('x-roles des deux opérations est inchangé', () => {
    const spec = load();
    expect(operation(spec, ENROLL)['x-roles']).toEqual(['PUBLIC']);
    expect(operation(spec, REFRESH)['x-roles']).toEqual(['DEVICE']);
  });

  it('aucune autre opération n a gagné de 503 : le compte de main plus deux', () => {
    expect(count503(load())).toBe(MAIN_503_COUNT + 2);
  });
});
