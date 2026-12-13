// Changement du numéro du festivalier par code (mission K, WP07 ; FR-005). Le code part au NOUVEAU
// numéro ; le numéro ne change qu'à la confirmation, avec le code de CE compte (`subject_id`). Le
// cœur du code (essais, blocage, usage, compte) est celui de la connexion (`CustomerAuthService`),
// constantes comprises.
import { Injectable } from '@nestjs/common';
import { CustomerAuthService, OTP_TTL_SECONDS } from '../../customer-auth/customer-auth.service';
import type { OtpChannel } from '../../customer-auth/otp-sender';
import type { CustomerContext } from '../../customer-identity/customer-identity.port';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import type { IdempotentTx } from '../../idempotency/idempotent.decorator';

@Injectable()
export class CustomerPhoneService {
  constructor(private readonly auth: CustomerAuthService) {}

  get senderIsFake(): boolean {
    return this.auth.senderIsFake;
  }

  /**
   * Même réponse que le numéro soit libre ou déjà pris (E9) : la collision n'est dite qu'à la
   * confirmation. Le défi s'enregistre dans la transaction de l'appelant (celle de l'idempotence) ;
   * le code part APRÈS sa validation, hors transaction (un envoi lent ne tient ni verrou ni
   * connexion).
   */
  async request(
    customer: CustomerContext,
    input: { phone: string; channel: OtpChannel },
    idem: IdempotentTx,
  ) {
    // La valeur rendue par `run` est la réponse ENREGISTRÉE : le code reste hors d'elle (E11).
    let registered: { code: string; send: () => Promise<void> } | undefined;
    const body = await idem.run(async (client) => {
      const challenge = await this.auth.requestPhoneChange(client, {
        operatorId: customer.operatorId,
        customerId: customer.customerId,
        phone: input.phone,
        channel: input.channel,
      });
      registered = challenge;
      return { challenge_id: challenge.challengeId, expires_in: OTP_TTL_SECONDS };
    });
    if (!registered) throw new Error('requestPhoneChange : défi non enregistré');
    await registered.send();
    return { code: registered.code, body };
  }

  /**
   * Vérification dans une transaction PROPRE (l'essai faux compté et le blocage survivent à
   * l'erreur rendue), puis consommation du code et changement du numéro dans la transaction de
   * l'appelant : tout ou rien.
   */
  async confirm(
    customer: CustomerContext,
    input: { challengeId: string; code: string },
    idem: IdempotentTx,
  ): Promise<void> {
    const otpRequestId = `otp_${input.challengeId}`;
    const { operatorId, customerId } = customer;
    const phone = await this.auth.phoneChangeTarget({ operatorId, otpRequestId });
    await this.auth.verifyChallengeOnly({
      otpRequestId,
      code: input.code,
      expectedPhone: phone,
      purpose: 'PHONE_CHANGE',
      operatorId,
      subjectId: customerId,
    });
    await idem.run(async (client) => {
      await this.auth.consumeChallenge(client, {
        otpRequestId,
        expectedPhone: phone,
        purpose: 'PHONE_CHANGE',
        operatorId,
        subjectId: customerId,
      });
      await this.apply(client, operatorId, customerId, phone);
    });
  }

  /**
   * `cashless_app` n'a aucun UPDATE sur `customer_identity` : le numéro est posé par la fonction
   * `customer_phone_apply` (DEFINER), qui lève CL084 (numéro déjà pris dans le prestataire, sans
   * titulaire).
   */
  private async apply(client: TxClient, operatorId: string, customerId: string, phone: string) {
    try {
      await client.query('SELECT customer_phone_apply($1, $2, $3)', [
        operatorId,
        customerId,
        phone,
      ]);
    } catch (error) {
      if ((error as { code?: string }).code === 'CL084')
        throw new ProblemException('PHONE_UNAVAILABLE');
      throw error;
    }
  }
}
