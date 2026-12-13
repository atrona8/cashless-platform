// Vérification du numéro d'une personne du personnel par code (mission K, WP07 ; FR-005, E4, E5,
// E9). Tout passe par les fonctions `staff_phone_challenge_*` (SECURITY DEFINER) appelées sans
// prestataire de transaction : l'identité vient du jeton (`userId`, `operatorId`), jamais du corps.
// Le défi du personnel n'est pas dans `otp_challenge`.
import { createHmac, randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../config/config';
import { CustomerAuthService, OTP_TTL_SECONDS } from '../../customer-auth/customer-auth.service';
import type { OtpChannel } from '../../customer-auth/otp-sender';
import { deriveCustomerKey } from '../../customer-identity/customer-keys';
import { TenantTx } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';

/** Préfixe de domaine de l'empreinte : une empreinte de connexion ne vaut jamais ici. */
export const STAFF_PHONE_DOMAIN = 'staff-phone:';
/** Secondes avant de redemander un code quand la limite (3 par 15 min) est atteinte. */
export const STAFF_PHONE_RETRY_AFTER = 900;

export interface StaffPhoneSubject {
  userId: string;
  operatorId: string | null;
}

@Injectable()
export class StaffPhoneVerificationService {
  private readonly otpKey: Buffer;

  constructor(
    private readonly tx: TenantTx,
    private readonly auth: CustomerAuthService,
    @Inject(APP_CONFIG) config: Pick<AppConfig, 'customerAuthHmacKey'>,
  ) {
    this.otpKey = deriveCustomerKey(config.customerAuthHmacKey, 'otpCode');
  }

  get senderIsFake(): boolean {
    return this.auth.senderIsFake;
  }

  /**
   * Empreinte HMAC du code, liée à la personne et au domaine (le défi n'a pas encore
   * d'identifiant).
   */
  codeHash(userId: string, code: string): Buffer {
    return createHmac('sha256', this.otpKey)
      .update(`${STAFF_PHONE_DOMAIN}${userId}:${code}`, 'utf8')
      .digest();
  }

  /**
   * Même réponse que le numéro soit libre ou déjà pris (E9) ; l'envoi a lieu APRÈS l'enregistrement
   * du défi.
   */
  async request(subject: StaffPhoneSubject, input: { phone: string; channel: OtpChannel }) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const challengeId = await this.tx.withoutTenant(async (client) => {
      const { rows } = await client.query<{ id: string | null }>(
        'SELECT staff_phone_challenge_create($1, $2, $3, $4, $5, $6) AS id',
        [
          subject.userId,
          subject.operatorId,
          input.phone,
          input.channel,
          this.codeHash(subject.userId, code),
          OTP_TTL_SECONDS,
        ],
      );
      return rows[0]?.id ?? null;
    });
    if (challengeId === null)
      throw new ProblemException('OTP_RATE_LIMITED', {
        status: 429,
        headers: { 'Retry-After': String(STAFF_PHONE_RETRY_AFTER) },
      });
    await this.auth.sendCode(input.phone, code, input.channel);
    return { code, body: { challenge_id: challengeId, expires_in: OTP_TTL_SECONDS } };
  }

  /**
   * Vérification dans une transaction PROPRE de la base (`withoutTenant` valide ce que la
   * fonction a écrit, dont l'essai faux compté) ; le refus est levé APRÈS. `CL084` (numéro pris
   * depuis) annule la transaction : le code bon n'a pas été consommé et aucun essai n'est à
   * compter.
   */
  async confirm(
    subject: StaffPhoneSubject,
    input: { challengeId: string; code: string },
  ): Promise<void> {
    const outcome = await this.tx.withoutTenant(async (client) => {
      try {
        const { rows } = await client.query<{ r: string }>(
          'SELECT staff_phone_challenge_check($1, $2, $3, $4) AS r',
          [
            subject.userId,
            subject.operatorId,
            input.challengeId,
            this.codeHash(subject.userId, input.code),
          ],
        );
        return rows[0]?.r ?? 'INVALID';
      } catch (error) {
        if ((error as { code?: string }).code === 'CL084') return 'UNAVAILABLE';
        throw error;
      }
    });
    if (outcome === 'UNAVAILABLE') throw new ProblemException('PHONE_UNAVAILABLE');
    if (outcome === 'BLOCKED')
      throw new ProblemException('OTP_RATE_LIMITED', {
        status: 429,
        headers: { 'Retry-After': String(STAFF_PHONE_RETRY_AFTER) },
      });
    if (outcome !== 'OK') throw new ProblemException('OTP_INVALID', { status: 422 });
  }
}
