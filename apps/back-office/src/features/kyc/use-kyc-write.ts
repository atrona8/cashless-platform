// Enveloppe des deux écritures d'identification. Le corps n'est jamais journalisé ni conservé ici.
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';

export type KycCreated = Ok<'createKycVerification'>;
export type KycRevocationRequest = Ok<'revokeKycVerification'>;

export interface KycCreateBody {
  wallet_id: string;
  id_type: 'NATIONAL_ID' | 'PASSPORT' | 'RESIDENCE_PERMIT' | 'DRIVING_LICENCE' | 'OTHER';
  id_country: string;
  id_last4: string;
  id_expires_on: string;
}

/** `wallet_id` seul (le contrat exige exactement l'un de `wallet_id` ou `customer_id`). */
export function createKyc(body: KycCreateBody, idempotencyKey: string): Promise<KycCreated> {
  return bffPost<KycCreated>('createKycVerification', {}, body, { idempotencyKey });
}

/** `202` : demande à deux personnes (`KYC_REVOCATION`), rien n'est révoqué à ce stade. */
export function revokeKyc(
  kycVerificationId: string,
  reason: string,
  idempotencyKey: string,
): Promise<KycRevocationRequest> {
  return bffPost<KycRevocationRequest>(
    'revokeKycVerification',
    { kyc_verification_id: kycVerificationId },
    { reason },
    { idempotencyKey },
  );
}
