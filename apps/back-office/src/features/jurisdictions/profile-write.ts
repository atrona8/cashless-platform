// Corps des deux écritures de profil et lecture de leur réponse. `rules` n'est jamais saisi : repris tel quel
// de la version en vigueur (nouvelle version) ou `{}` (nouveau pays). Aucune transformation.
import { bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import type { components } from '@cashless/contracts';

export type Profile = components['schemas']['JurisdictionProfile'];
export type ProfileBody = components['schemas']['JurisdictionProfileCreate'];
export type WriteResult =
  | { kind: 'created'; profile: Profile }
  | { kind: 'pending'; approvalRequestId: string };

export const LIMIT_FIELDS = [
  'max_wallet_balance',
  'kyc_threshold',
  'unidentified_max_balance',
  'unidentified_monthly_limit',
  'identified_monthly_limit',
] as const;
export type LimitField = (typeof LIMIT_FIELDS)[number];

/** 201 = profil rendu ; 202 = demande à deux personnes (`approval_request_id`, pas de `profile_id`). */
export function toResult(r: Profile | { approval_request_id: string }): WriteResult {
  if ('approval_request_id' in r && !('profile_id' in r)) {
    return { kind: 'pending', approvalRequestId: r.approval_request_id };
  }
  return { kind: 'created', profile: r as Profile };
}

export async function createVersion(
  profileId: string,
  body: ProfileBody,
  idempotencyKey: string,
): Promise<WriteResult> {
  const r = await bffPost<Ok<'createJurisdictionProfileVersion'>>(
    'createJurisdictionProfileVersion',
    { profile_id: profileId },
    body,
    { idempotencyKey },
  );
  return toResult(r as Profile | { approval_request_id: string });
}

export async function createProfile(
  body: ProfileBody,
  idempotencyKey: string,
): Promise<WriteResult> {
  const r = await bffPost<Ok<'createJurisdictionProfile'>>('createJurisdictionProfile', {}, body, {
    idempotencyKey,
  });
  return toResult(r as Profile | { approval_request_id: string });
}
