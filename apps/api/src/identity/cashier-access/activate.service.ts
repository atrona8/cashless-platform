// Activation du caissier ou du superviseur (`activateCashier`, mission E, WP07 ; FR-009, FR-010,
// NFR-001, NFR-002 ;
// interfaces.md §1.1, research R-26). Un seul appel : code d'activation et PIN. Ordre exact :
//   forme, PIN trop simple (422, AVANT tout essai) ; essai compté en base et COMMITÉ avant la
// comparaison
//   (`cashier_code_attempt`, verrou de ligne, CL087 au 6e) ; empreinte recalculée, comparée à
// temps constant ;
//   pose du PIN chez le royaume des terminaux ; code consommé, miroir `pin_set`, audit.
// Même corps `401 ACTIVATION_CODE_INVALID` pour tout refus ; le chemin d'un code absent fait le
// même travail
// (empreinte factice, même requêtes). Ni code, ni empreinte, ni PIN dans un journal, l'audit ou
// une erreur.
// A RELIRE PAR UNE PERSONNE (cryptographie, comptage des essais).
import { timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import { PIN_PATTERN } from '../../common/pin-pattern';
import { assertStrongPin } from '../../common/pin-rules';
import { TenantTx } from '../../db/tenant-tx';
import type { DeviceContext } from '../../device-identity/device-identity.port';
import { ProblemException } from '../../errors/problem';
import type { IdempotentTx } from '../../idempotency/idempotent.decorator';
import { isUuid } from '../../organization/platform/platform.dto';
import {
  TERMINAL_IDENTITY,
  TerminalIdentityError,
  type TerminalIdentity,
} from '../staff-accounts/terminal-identity';
import { CASHIER_CODE_KEY, cashierCodeHash } from './cashier-code';
import { StaffMirror } from './staff-mirror';

export interface CashierActivationInput {
  code: string;
  pin: string;
}

const CODE_PATTERN = /^[0-9]{8}$/;
/** Identifiant factice du chemin « code absent » : la même empreinte est calculée et comparée. */
const DUMMY_USER = '00000000-0000-4000-8000-000000000000';
const DUMMY_CODE = '00000000';

/** Refus unique de l'activation (NFR-001) : aucun détail propre au cas. */
export const activationInvalid = (): ProblemException =>
  new ProblemException('ACTIVATION_CODE_INVALID');

/** Corps : forme exacte (`code` 8 chiffres, `pin` 6 chiffres), sans écho de valeur. */
export function parseCashierActivation(body: unknown): CashierActivationInput {
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const keys = Object.keys(record);
  if (
    keys.length !== 2 ||
    typeof record.code !== 'string' ||
    !CODE_PATTERN.test(record.code) ||
    typeof record.pin !== 'string' ||
    !PIN_PATTERN.test(record.pin)
  )
    throw new ProblemException('VALIDATION_FAILED', {
      status: 422,
      detail: 'code : huit chiffres et pin : six chiffres attendus.',
    });
  return { code: record.code, pin: record.pin };
}

const isCodeExhausted = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: string }).code === 'CL087';

@Injectable()
export class CashierActivationService {
  constructor(
    private readonly tenant: TenantTx,
    private readonly audit: AuditService,
    private readonly mirror: StaffMirror,
    @Inject(CASHIER_CODE_KEY) private readonly key: Buffer,
    @Inject(TERMINAL_IDENTITY) private readonly identity: TerminalIdentity,
  ) {}

  async activate(
    device: DeviceContext,
    cashierId: string,
    input: CashierActivationInput,
    tx: IdempotentTx,
    audit: AuditContext,
  ): Promise<void> {
    // Le PIN trop simple est refusé AVANT de compter un essai de code.
    assertStrongPin(input.pin);
    const userId = isUuid(cashierId) ? cashierId.toLowerCase() : DUMMY_USER;
    const operatorId = device.operatorId;

    // 1. L'essai est compté et validé (COMMIT) avant toute comparaison : un refus ne l'annule pas.
    let attempt: { codeId: string | null; codeHmac: string | null; onEvent: boolean };
    try {
      attempt = await this.tenant.run(operatorId, async (client) => {
        const { rows } = await client.query<{ code_id: string | null; code_hmac: string | null }>(
          'SELECT code_id, code_hmac FROM cashier_code_attempt($1::uuid)',
          [userId],
        );
        const role = await client.query<{ ok: boolean }>(
          `SELECT EXISTS (
             SELECT 1 FROM role_assignment ra
              WHERE ra.user_id = $1::uuid AND ra.operator_id = $2::uuid AND ra.revoked_at IS NULL
                AND ra.role IN ('CASHIER', 'SUPERVISOR')
                AND ((ra.scope_type = 'EVENT' AND ra.scope_id = $3::uuid)
                  OR (ra.scope_type = 'ORGANIZER'
                      AND ra.scope_id = (SELECT e.organizer_id FROM event e WHERE e.id = $3::uuid)))
           ) AS ok`,
          [userId, operatorId, device.eventId],
        );
        return {
          codeId: rows[0]?.code_id ?? null,
          codeHmac: rows[0]?.code_hmac ?? null,
          onEvent: role.rows[0]?.ok === true,
        };
      });
    } catch (error) {
      if (isCodeExhausted(error)) throw activationInvalid();
      throw error;
    }

    // 2. Empreinte recalculée et comparée à temps constant ; même calcul si le code est absent.
    const known = attempt.codeId !== null && attempt.codeHmac !== null;
    const computed = Buffer.from(
      cashierCodeHash(known ? userId : DUMMY_USER, known ? input.code : DUMMY_CODE, this.key),
      'hex',
    );
    const expected = Buffer.from(
      known ? attempt.codeHmac! : cashierCodeHash(DUMMY_USER, DUMMY_CODE, this.key),
      'hex',
    );
    const same = expected.length === computed.length && timingSafeEqual(expected, computed);
    if (!(known && same && attempt.onEvent && isUuid(cashierId))) {
      await this.tenant
        .run(operatorId, (client) =>
          this.audit.record(client, {
            ...audit,
            operatorId,
            action: 'CASHIER_CODE_FAILED',
            objectType: 'user',
            objectId: isUuid(cashierId) ? userId : undefined,
            after: { device_id: device.deviceId },
          }),
        )
        .catch(() => undefined);
      throw activationInvalid();
    }

    // 3. Compte miroir (créé ici s'il manquait).
    let subject: string;
    try {
      subject = await this.tenant.run(operatorId, (client) =>
        this.mirror.ensure(client, userId, false),
      );
    } catch (error) {
      if (error instanceof TerminalIdentityError) throw new ProblemException('SERVICE_UNAVAILABLE');
      throw error;
    }

    // 4. Une seule transaction : le code est consommé D'ABORD (verrou de ligne tenu jusqu'au
    // COMMIT), puis le
    //    PIN est posé. Deux activations concurrentes avec le bon code : la perdante échoue à la
    // consommation
    //    (CL087) AVANT de toucher au PIN, qui reste celui de la gagnante. Si la pose du PIN
    // échoue, la
    //    transaction est annulée : le code reste ouvert, l'essai reste compté (R-26). Réponse
    // jamais conservée.
    let pinSet = false;
    try {
      await tx.run(async (client) => {
        await client.query('SELECT cashier_code_consume($1::uuid, $2::uuid, $3::uuid)', [
          userId,
          attempt.codeId,
          userId,
        ]);
        try {
          await this.identity.setPin(subject, input.pin);
        } catch (error) {
          const unavailable = (error as { kind?: string }).kind === 'UNAVAILABLE';
          throw unavailable ? new ProblemException('SERVICE_UNAVAILABLE') : activationInvalid();
        }
        pinSet = true;
        await client.query('SELECT staff_mirror_upsert($1::uuid, $2::text, true, true)', [
          userId,
          subject,
        ]);
        await this.audit.record(client, {
          ...audit,
          operatorId,
          action: 'CASHIER_ACTIVATED',
          objectType: 'user',
          objectId: userId,
          after: { device_id: device.deviceId },
        });
      });
    } catch (error) {
      // Le PIN n'est retiré que s'il a été posé par CETTE requête et que la transaction a échoué
      // après.
      if (pinSet) await this.identity.clearPin(subject).catch(() => undefined);
      if (isCodeExhausted(error)) throw activationInvalid();
      throw error;
    }
  }
}
