// Contrat de la mission RE (WP03 et WP06 ; FR-009, FR-018, C-002, ADR-475, ADR-476) : les ajouts acceptés
// par le porteur (`contracts/contract-delta.md`), rien de plus.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { MISSION_RE_CONTRACT, withoutMissionRe } from './mission-re-strip';

type Obj = Record<string, unknown>;

const ROOT = join(__dirname, '../../../../..');
const spec = parse(readFileSync(join(ROOT, 'packages/contracts/openapi.yaml'), 'utf8')) as Obj;
const at = (doc: Obj, ...path: string[]): Obj =>
  path.reduce<Obj>((node, key) => node[key] as Obj, doc);
const CORRECTION = '/topups/desk/{transaction_id}/correction';
/** SHA-256 du contrat d'avant la mission (JSON du YAML lu, ordre du fichier). */
const BEFORE = '25506d34650923ecf06cb8d9964ae9fb0d95114004d75fe63551d4db675ed0a5';

describe('contrat de la mission RE', () => {
  it('ajoute six chemins, neuf schémas et un champ, change deux textes de createApprovalToken', () => {
    expect(MISSION_RE_CONTRACT.added.map((path) => path.at(-1)).sort()).toEqual([
      '/events/{event_id}/cash-topup-corrections',
      '/me/notifications',
      '/me/notifications/unread-count',
      '/me/notifications/{notification_id}/read',
      '/me/push-tokens/{installation_id}',
      CORRECTION,
      'CashTopupCorrection',
      'CashTopupCorrectionPage',
      'CashTopupCorrectionReason',
      'CustomerNotification',
      'CustomerNotificationPage',
      'CustomerNotificationUnreadCount',
      'DeskTopupCorrectionRequest',
      'DeskTopupCorrectionResult',
      'PushTokenRegistration',
      'corrects_id',
    ]);
    expect(MISSION_RE_CONTRACT.restored.map(({ path }) => path.at(-1))).toEqual([
      'description',
      'enum',
    ]);
  });

  it('sans ses ajouts, le contrat est exactement celui d’avant', () => {
    const before = JSON.stringify(withoutMissionRe(spec));
    expect(createHash('sha256').update(before).digest('hex')).toBe(BEFORE);
  });

  it('correctDeskTopup : 503 déclaré, comme les opérations au jeton d’approbation', () => {
    expect(at(spec, 'paths', CORRECTION, 'post', 'responses')).toHaveProperty(['503'], {
      $ref: '#/components/responses/ServiceUnavailable',
    });
  });

  it('un ajout absent ou un changement différent lève une erreur', () => {
    const missing = structuredClone(spec);
    delete at(missing, 'paths')[CORRECTION];
    expect(() => withoutMissionRe(missing)).toThrow(/ajout introuvable/);
    const other = structuredClone(spec);
    const { path } = MISSION_RE_CONTRACT.restored[0]!;
    at(other, ...path.slice(0, -1))[path.at(-1)!] = 'autre';
    expect(() => withoutMissionRe(other)).toThrow(/changement introuvable/);
  });
});
