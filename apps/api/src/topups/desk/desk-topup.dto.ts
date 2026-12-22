// Corps de `POST /topups/desk` (contrat `DeskTopupRequest` ; mission 6, puis RS WP08). Aucun champ ne désigne un
// compte, un portefeuille ni le caissier : le portefeuille se déduit du bracelet, la caisse de la session ouverte du
// terminal, l'auteur de la personne authentifiée. `source` n'est pas lu (fixée par le serveur) ; tout champ inconnu
// est refusé. Aucun message ne reprend une valeur reçue dans `proof` (photo comprise).
import type { components } from '@cashless/contracts';
import { ProblemException } from '../../errors/problem';
import {
  amountField,
  dateTimeField,
  intField,
  invalid,
  objectBody,
} from '../../organization/platform/platform.dto';
import { parseCashSessionId } from '../../media/lifecycle/lifecycle.dto';
import { parseTap, type TapInput } from '../../media/taps/taps.dto';
import { OTHER_METHOD_SUFFIXES, type OtherMethod } from '../../ledger/builders/festival/topup';

const FIELDS = new Set([
  'amount',
  'currency',
  'occurred_at',
  'tap',
  'tap_id',
  'method',
  'other_method',
  'proof',
  'cash_tendered',
  'cash_session_id',
]);
const REFERENCE_SUFFIX = /^[A-Za-z0-9]{4}$/;

type PhotoMediaType = Extract<
  components['schemas']['OtherPaymentProof'],
  { kind: 'PHOTO' }
>['media_type'];

export type DeskProof =
  | { kind: 'REFERENCE_SUFFIX'; referenceSuffix: string }
  | { kind: 'PHOTO'; mediaType: PhotoMediaType; base64: string };

interface CommonInput {
  amount: bigint;
  currency: string;
  /** Heure du terminal : informative (`metadata.device_occurred_at`), jamais l'heure d'écriture. */
  occurredAt: Date;
  tap: TapInput | null;
  tapId: number | null;
  cashSessionId: string | null;
}

export type DeskTopupInput = CommonInput &
  ({ method: 'CASH' } | { method: 'OTHER'; otherMethod: OtherMethod; proof: DeskProof | null });

function parseProof(raw: unknown): DeskProof | null {
  if (raw === undefined) return null;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw invalid('proof : objet attendu.');
  const proof = raw as Record<string, unknown>;
  const only = (...names: string[]) => {
    if (Object.keys(proof).some((key) => !names.includes(key)))
      throw invalid('proof : champ inconnu.');
  };
  if (proof.kind === 'REFERENCE_SUFFIX') {
    only('kind', 'reference_suffix');
    const suffix = proof.reference_suffix;
    if (typeof suffix !== 'string' || !REFERENCE_SUFFIX.test(suffix))
      throw invalid('proof.reference_suffix : quatre lettres ou chiffres attendus.');
    return { kind: 'REFERENCE_SUFFIX', referenceSuffix: suffix };
  }
  if (proof.kind === 'PHOTO') {
    only('kind', 'media_type', 'content_base64');
    // SPEC §8.5 : la preuve par photo sans photo est une preuve absente.
    if (proof.content_base64 === undefined)
      throw new ProblemException('OTHER_PAYMENT_PROOF_REQUIRED');
    if (proof.media_type !== 'image/jpeg' && proof.media_type !== 'image/png')
      throw invalid('proof.media_type : image/jpeg ou image/png attendu.');
    if (typeof proof.content_base64 !== 'string')
      throw invalid('proof.content_base64 : texte base64 attendu.');
    return { kind: 'PHOTO', mediaType: proof.media_type, base64: proof.content_base64 };
  }
  throw invalid('proof.kind : REFERENCE_SUFFIX ou PHOTO attendu.');
}

export function parseDeskTopup(raw: unknown): DeskTopupInput {
  const body = objectBody(raw);
  const unknown = Object.keys(body).filter((key) => !FIELDS.has(key));
  if (unknown.length > 0) throw invalid(`${unknown.join(', ')} : champ inconnu.`);
  const amount = amountField(body, 'amount', false);
  if (amount === undefined) throw invalid('Champ obligatoire : amount.');
  if (BigInt(amount!) <= 0n) throw invalid('amount : montant strictement positif attendu.');
  if (typeof body.currency !== 'string' || body.currency === '')
    throw invalid('currency : devise attendue.');
  const tapId = intField(body, 'tap_id', 0, Number.MAX_SAFE_INTEGER, 'optional') ?? null;
  const tap: TapInput | null =
    body.tap === undefined || body.tap === null ? null : parseTap(body.tap);
  if ((tap === null) === (tapId === null))
    throw invalid('tap ou tap_id : exactement une lecture du bracelet attendue.');
  const common: CommonInput = {
    amount: BigInt(amount!),
    currency: body.currency,
    occurredAt: dateTimeField(body, 'occurred_at', 'required')!,
    tap,
    tapId,
    cashSessionId: parseCashSessionId(body),
  };
  if (body.method === 'CASH') {
    if (body.other_method !== undefined || body.proof !== undefined)
      throw invalid('other_method et proof : réservés au moyen OTHER.');
    // Espèces remises : informatif, jamais écrit au grand livre.
    const tendered = intField(body, 'cash_tendered', 0, Number.MAX_SAFE_INTEGER, 'optional');
    if (tendered !== undefined && BigInt(tendered) < common.amount)
      throw invalid('cash_tendered : au moins le montant de la recharge.');
    return { ...common, method: 'CASH' };
  }
  if (body.method !== 'OTHER') throw invalid('method : CASH ou OTHER attendu.');
  const other = body.other_method;
  if (typeof other !== 'string' || !Object.hasOwn(OTHER_METHOD_SUFFIXES, other))
    throw invalid('other_method : moyen attendu avec method = OTHER.');
  if (body.cash_tendered !== undefined) throw invalid('cash_tendered : réservé au moyen CASH.');
  return {
    ...common,
    method: 'OTHER',
    otherMethod: other as OtherMethod,
    proof: parseProof(body.proof),
  };
}
