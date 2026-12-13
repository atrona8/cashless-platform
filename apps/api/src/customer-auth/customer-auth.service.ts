// Authentification des festivaliers par code à usage unique (SPECIFICATION §8.5, ADR-66 ; hors Spec Kitty, porteur,
// 10/11/2026). Trois opérations : demander un code, l'échanger contre des jetons, renouveler les jetons.
//
// Le prestataire est connu par le code public (demande) ou retrouvé par une fonction SECURITY DEFINER qui ne rend que
// son identifiant (défi, jeton de renouvellement) ; tout le reste se lit et s'écrit sous la RLS du prestataire.
// `TenantTx.run` annule sur exception : les opérations dont l'effet doit survivre à l'erreur rendue (essai faux
// compté, blocage du numéro, famille révoquée) RENDENT un résultat et lèvent l'erreur après la transaction.
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config';
import {
  CustomerAccessTokens,
  CUSTOMER_TOKEN_TTL_SECONDS,
} from '../customer-identity/customer-access-token';
import { deriveCustomerKey } from '../customer-identity/customer-keys';
import { TenantTx, type TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { OTP_SENDER, type OtpChannel, type OtpSender } from './otp-sender';

export const OTP_TTL_SECONDS = 300;
export const OTP_PHONE_MAX = 3;
export const OTP_PHONE_WINDOW_MINUTES = 15;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_BLOCK_MINUTES = 30;
export const REFRESH_TTL_DAYS = 30;
const REQUEST_ID = /^otp_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const REFRESH_TOKEN = /^crt_[A-Za-z0-9_-]{43}$/;

export interface TokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
}

const rateLimited = (retryAfter: number) =>
  new ProblemException('OTP_RATE_LIMITED', {
    status: 429,
    headers: { 'Retry-After': String(Math.max(1, retryAfter)) },
  });
const otpInvalid = () => new ProblemException('OTP_INVALID', { status: 422 });
const unauthenticated = () => new ProblemException('UNAUTHENTICATED');

type Exchange =
  | { kind: 'OK'; tokens: TokenResponse }
  | { kind: 'INVALID' }
  | { kind: 'BLOCKED'; retryAfter: number };
/**
 * Usage d'un code à usage unique : la connexion, ou le changement de numéro d'un compte connecté (mission K, WP07 ;
 * le code part au NOUVEAU numéro et ne vaut que pour le compte (`subject_id`) qui l'a demandé).
 */
export type ChallengePurpose = 'LOGIN' | 'PHONE_CHANGE';
/** Issue du cœur de vérification : le code est consommé (`CONSUMED`), refusé, ou le numéro est bloqué. */
type Check =
  | { kind: 'CONSUMED'; phone: string }
  | { kind: 'INVALID' }
  | { kind: 'BLOCKED'; retryAfter: number };
/** Liaison exigée du défi, vérifiée AVANT la comparaison du code et sans compter d'essai. */
interface Binding {
  purpose: ChallengePurpose;
  expectedPhone: string | null;
  /** Compte demandeur : exigé pour `PHONE_CHANGE`, comparé AVANT le code et sans compter d'essai. */
  subjectId?: string;
  /** `false` : le code est vérifié (essais comptés) mais pas consommé ; la consommation vient après. */
  consume?: boolean;
}
/** Un code de changement de numéro ne vaut que pour le compte qui l'a demandé ; la connexion n'a pas de compte. */
const subjectMatches = (purpose: string, stored: string | null, expected: string | undefined) =>
  purpose !== 'PHONE_CHANGE' || (expected !== undefined && stored === expected);
type Renewal = { kind: 'OK'; tokens: TokenResponse } | { kind: 'REFUSED' };

@Injectable()
export class CustomerAuthService {
  private readonly otpKey: Buffer;
  private readonly clientKey: Buffer;

  constructor(
    private readonly tx: TenantTx,
    private readonly tokens: CustomerAccessTokens,
    @Inject(OTP_SENDER) private readonly sender: OtpSender,
    @Inject(APP_CONFIG)
    private readonly config: Pick<AppConfig, 'customerAuthHmacKey' | 'customerOtpIpHourlyMax'>,
  ) {
    this.otpKey = deriveCustomerKey(config.customerAuthHmacKey, 'otpCode');
    this.clientKey = deriveCustomerKey(config.customerAuthHmacKey, 'clientRef');
  }

  /** Vrai si l'envoyeur est un faux : la route rend alors le code en en-tête de test (jamais en production). */
  get senderIsFake(): boolean {
    return this.sender.isFake === true;
  }

  private codeHash(challengeId: string, code: string): Buffer {
    return createHmac('sha256', this.otpKey).update(`${challengeId}:${code}`, 'utf8').digest();
  }

  /** Verrou de transaction par numéro : deux demandes ou échanges du même numéro se suivent. */
  private async lockPhone(client: TxClient, operatorId: string, phone: string): Promise<void> {
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
      `customer-otp:${operatorId}:${phone}`,
    ]);
  }

  // ----- Demande de code ---------------------------------------------------------------------------------------

  async requestOtp(
    input: { phone: string; operatorCode: string; channel: OtpChannel },
    address: string,
  ): Promise<{ otp_request_id: string; expires_in: number; code: string }> {
    const operatorId = await this.tx.withoutTenant(async (client) => {
      const { rows } = await client.query<{ id: string | null }>(
        'SELECT operator_by_public_code($1) AS id',
        [input.operatorCode],
      );
      return rows[0]?.id ?? null;
    });
    if (!operatorId)
      throw new ProblemException('VALIDATION_FAILED', {
        status: 400,
        detail: 'operator_code : code de prestataire inconnu.',
      });
    const clientRef = createHmac('sha256', this.clientKey).update(address, 'utf8').digest('hex');
    const { challengeId, code } = await this.createChallenge({
      operatorId,
      phone: input.phone,
      channel: input.channel,
      clientRef,
      purpose: 'LOGIN',
      perAddressLimit: true,
    });
    return { otp_request_id: `otp_${challengeId}`, expires_in: OTP_TTL_SECONDS, code };
  }

  /** Création d'un défi (verrou du numéro, attente, remplacement du code vivant, insertion), puis envoi. */
  private async createChallenge(input: {
    operatorId: string;
    phone: string;
    channel: OtpChannel;
    clientRef: string;
    purpose: ChallengePurpose;
    perAddressLimit: boolean;
    /** Compte demandeur : requis pour `PHONE_CHANGE`, interdit pour `LOGIN`. */
    subjectId?: string;
  }): Promise<{ challengeId: string; code: string }> {
    const { operatorId, phone } = input;
    const subjectId = input.subjectId ?? null;
    if ((input.purpose === 'PHONE_CHANGE') !== (subjectId !== null))
      throw new Error(
        'createChallenge : subjectId requis pour PHONE_CHANGE et interdit pour LOGIN',
      );
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const challengeId = randomUUID();
    await this.tx.run(operatorId, (client) =>
      this.registerChallenge(client, { ...input, challengeId, code, subjectId }),
    );
    // Après validation du défi : l'envoi n'a lieu que pour un défi enregistré. Même chemin, numéro connu ou non.
    await this.sender.send(phone, code, input.channel, { challengeId, operatorId });
    return { challengeId, code };
  }

  /** Enregistrement du défi dans la transaction de l'appelant (verrou du numéro, attente, remplacement, insertion). */
  private async registerChallenge(
    client: TxClient,
    input: {
      operatorId: string;
      phone: string;
      channel: OtpChannel;
      clientRef: string;
      purpose: ChallengePurpose;
      perAddressLimit: boolean;
      challengeId: string;
      code: string;
      subjectId: string | null;
    },
  ): Promise<void> {
    const { operatorId, phone, clientRef, challengeId, code, subjectId } = input;
    await this.lockPhone(client, operatorId, phone);
    if (input.perAddressLimit)
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
        `customer-otp-client:${operatorId}:${clientRef}`,
      ]);
    const wait = await this.waitBeforeRequest(
      client,
      operatorId,
      phone,
      input.perAddressLimit ? clientRef : null,
    );
    if (wait !== null) throw rateLimited(wait);
    // Un seul code vivant par (numéro, usage, compte demandeur) : le nouveau remplace les précédents (moins de
    // codes à deviner). Pour la connexion le compte est toujours NULL : comportement inchangé.
    await client.query(
      `UPDATE otp_challenge SET invalidated_at = clock_timestamp()
        WHERE operator_id = $1 AND phone = $2 AND purpose = $3
          AND subject_id IS NOT DISTINCT FROM $4
          AND consumed_at IS NULL AND invalidated_at IS NULL`,
      [operatorId, phone, input.purpose, subjectId],
    );
    await client.query(
      `INSERT INTO otp_challenge (id, operator_id, phone, channel, code_hash, client_ref, expires_at, purpose,
                                  subject_id)
       VALUES ($1, $2, $3, $4, $5, $6, clock_timestamp() + make_interval(secs => $7), $8, $9)`,
      [
        challengeId,
        operatorId,
        phone,
        input.channel,
        this.codeHash(challengeId, code),
        clientRef,
        OTP_TTL_SECONDS,
        input.purpose,
        subjectId,
      ],
    );
  }

  /** Secondes à attendre avant une nouvelle demande (numéro bloqué, 3 par 15 min, adresse par heure), sinon `null`. */
  private async waitBeforeRequest(
    client: TxClient,
    operatorId: string,
    phone: string,
    clientRef: string | null,
  ): Promise<number | null> {
    const waits: number[] = [];
    const blocked = await client.query<{ wait: number }>(
      `SELECT ceil(extract(epoch FROM blocked_until - clock_timestamp()))::int AS wait
         FROM otp_phone_block
        WHERE operator_id = $1 AND phone = $2 AND blocked_until > clock_timestamp()`,
      [operatorId, phone],
    );
    if (blocked.rows[0]) waits.push(blocked.rows[0].wait);
    // Fenêtre glissante : la demande suivante passe quand la n-ième plus récente sort de la fenêtre.
    const slot = async (
      column: 'phone' | 'client_ref',
      value: string,
      max: number,
      window: string,
    ) => {
      const { rows } = await client.query<{ wait: number }>(
        `SELECT ceil(extract(epoch FROM created_at + $4::interval - clock_timestamp()))::int AS wait
           FROM otp_challenge
          WHERE operator_id = $1 AND ${column} = $2 AND created_at > clock_timestamp() - $4::interval
          ORDER BY created_at DESC OFFSET $3 LIMIT 1`,
        [operatorId, value, max - 1, window],
      );
      if (rows[0]) waits.push(rows[0].wait);
    };
    await slot('phone', phone, OTP_PHONE_MAX, `${OTP_PHONE_WINDOW_MINUTES} minutes`);
    if (clientRef !== null)
      await slot('client_ref', clientRef, this.config.customerOtpIpHourlyMax, '1 hour');
    return waits.length > 0 ? Math.max(...waits) : null;
  }

  // ----- Changement de numéro (mission K, WP07) -----------------------------------------------------------------

  /**
   * Envoie un code au NOUVEAU numéro d'un compte connecté. Le code part que le numéro soit libre ou déjà pris (E9) :
   * `PHONE_UNAVAILABLE` n'est rendu qu'à la confirmation, à qui a reçu le code. Numéro identique au sien : `422`.
   * Mêmes limites que la connexion (3 par 15 min et par numéro, blocage du numéro), sans limite par adresse.
   */
  async requestPhoneChange(
    client: TxClient,
    input: { operatorId: string; customerId: string; phone: string; channel: OtpChannel },
  ): Promise<{ challengeId: string; code: string; send: () => Promise<void> }> {
    const { rowCount } = await client.query(
      'SELECT 1 FROM customer_identity WHERE operator_id = $1 AND customer_id = $2 AND phone = $3',
      [input.operatorId, input.customerId, input.phone],
    );
    if (rowCount === 1) throw new ProblemException('VALIDATION_FAILED', { status: 422 });
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const challengeId = randomUUID();
    await this.registerChallenge(client, {
      operatorId: input.operatorId,
      phone: input.phone,
      channel: input.channel,
      clientRef: 'phone-change',
      purpose: 'PHONE_CHANGE',
      perAddressLimit: false,
      challengeId,
      code,
      subjectId: input.customerId,
    });
    // L'envoi a lieu APRÈS la validation du défi (l'appelant l'appelle une fois la transaction close).
    return {
      challengeId,
      code,
      send: () =>
        this.sender.send(input.phone, code, input.channel, {
          challengeId,
          operatorId: input.operatorId,
        }),
    };
  }

  /**
   * Numéro auquel un défi de changement de numéro a été envoyé (usage `PHONE_CHANGE`, ce prestataire) ; `422
   * OTP_INVALID` sans compter d'essai sinon. Il ne rend rien au client : le compte demandeur est contrôlé ensuite,
   * par `verifyChallengeOnly` puis `consumeChallenge` (`subjectId`).
   */
  async phoneChangeTarget(input: { operatorId: string; otpRequestId: string }): Promise<string> {
    const challengeId = this.parseRequestId(input.otpRequestId);
    const phone = await this.tx.run(input.operatorId, async (client) => {
      const { rows } = await client.query<{ phone: string }>(
        `SELECT phone FROM otp_challenge
          WHERE id = $1 AND operator_id = $2 AND purpose = 'PHONE_CHANGE'`,
        [challengeId, input.operatorId],
      );
      return rows[0]?.phone ?? null;
    });
    if (phone === null) throw otpInvalid();
    return phone;
  }

  /** Envoi d'un code par la chaîne de canaux, pour les codes qui n'ont pas de défi dans `otp_challenge` (personnel). */
  sendCode(phone: string, code: string, channel: OtpChannel): Promise<void> {
    return this.sender.send(phone, code, channel);
  }

  // ----- Échange du code ---------------------------------------------------------------------------------------

  async exchange(input: { requestId: string; code: string }): Promise<TokenResponse> {
    const challengeId = this.parseRequestId(input.requestId);
    const operatorId = await this.challengeOperator(challengeId);
    const outcome = await this.tx.run(operatorId, (client) =>
      this.exchangeIn(client, operatorId, challengeId, input.code),
    );
    // Le résultat est validé (essai compté, blocage posé) AVANT que l'erreur soit levée.
    if (outcome.kind === 'BLOCKED') throw rateLimited(outcome.retryAfter);
    if (outcome.kind === 'INVALID') throw otpInvalid();
    return outcome.tokens;
  }

  /**
   * Vérifie et CONSOMME un code à usage unique sans émettre de jeton ni créer de compte (mission 9a, WP03). Le défi
   * doit avoir l'usage et le numéro attendus (et le prestataire, s'il est donné) : sinon `422 OTP_INVALID`
   * sans compter d'essai. Transaction PROPRE (`TenantTx.run` annule sur exception) : l'essai faux compté et le
   * blocage survivent à l'erreur levée après elle. Ne jamais l'appeler en comptant sur la transaction de l'appelant.
   */
  async verifyChallenge(input: {
    otpRequestId: string;
    code: string;
    expectedPhone: string;
    purpose: ChallengePurpose;
    operatorId?: string;
    subjectId?: string;
  }): Promise<void> {
    const challengeId = this.parseRequestId(input.otpRequestId);
    const operatorId = await this.challengeOperator(challengeId);
    if (input.operatorId !== undefined && input.operatorId !== operatorId) throw otpInvalid();
    const outcome = await this.tx.run(operatorId, (client) =>
      this.checkCode(client, operatorId, challengeId, input.code, {
        purpose: input.purpose,
        expectedPhone: input.expectedPhone,
        subjectId: input.subjectId,
      }),
    );
    if (outcome.kind === 'BLOCKED') throw rateLimited(outcome.retryAfter);
    if (outcome.kind === 'INVALID') throw otpInvalid();
  }

  /**
   * Vérifie un code SANS le consommer (OP-N124, mission 9b). Transaction propre : l'essai faux compté et le blocage
   * survivent à l'erreur. La consommation se fait ensuite par `consumeChallenge`, dans la transaction de l'appelant.
   */
  async verifyChallengeOnly(input: {
    otpRequestId: string;
    code: string;
    expectedPhone: string;
    purpose: ChallengePurpose;
    operatorId?: string;
    subjectId?: string;
  }): Promise<void> {
    const challengeId = this.parseRequestId(input.otpRequestId);
    const operatorId = await this.challengeOperator(challengeId);
    if (input.operatorId !== undefined && input.operatorId !== operatorId) throw otpInvalid();
    const outcome = await this.tx.run(operatorId, (client) =>
      this.checkCode(client, operatorId, challengeId, input.code, {
        purpose: input.purpose,
        expectedPhone: input.expectedPhone,
        subjectId: input.subjectId,
        consume: false,
      }),
    );
    if (outcome.kind === 'BLOCKED') throw rateLimited(outcome.retryAfter);
    if (outcome.kind === 'INVALID') throw otpInvalid();
  }

  /**
   * Consomme un code déjà vérifié, dans la transaction de l'appelant (client). Verrou `FOR UPDATE` du défi, relecture
   * « utilisable » (non consommé, non invalidé, non expiré), liaison usage + sujet + numéro revérifiée, puis
   * `consumed_at`. Un défi déjà consommé ou invalidé entre-temps : `422 OTP_INVALID`.
   */
  async consumeChallenge(
    client: TxClient,
    input: {
      otpRequestId: string;
      expectedPhone: string;
      purpose: ChallengePurpose;
      operatorId: string;
      subjectId?: string;
    },
  ): Promise<void> {
    const challengeId = this.parseRequestId(input.otpRequestId);
    const { rows } = await client.query<{
      phone: string;
      purpose: string;
      subject_id: string | null;
    }>(
      `SELECT phone, purpose, subject_id FROM otp_challenge
        WHERE id = $1 AND operator_id = $2
          AND consumed_at IS NULL AND invalidated_at IS NULL AND expires_at > clock_timestamp()
        FOR UPDATE`,
      [challengeId, input.operatorId],
    );
    const challenge = rows[0];
    if (
      !challenge ||
      challenge.purpose !== input.purpose ||
      challenge.phone !== input.expectedPhone ||
      !subjectMatches(challenge.purpose, challenge.subject_id, input.subjectId)
    )
      throw otpInvalid();
    await client.query('UPDATE otp_challenge SET consumed_at = clock_timestamp() WHERE id = $1', [
      challengeId,
    ]);
  }

  private parseRequestId(requestId: string): string {
    const match = REQUEST_ID.exec(requestId);
    if (!match) throw otpInvalid();
    return match[1]!.toLowerCase();
  }

  /** Prestataire du défi (fonction SECURITY DEFINER qui ne rend que l'identifiant) ; `422` s'il est inconnu. */
  private async challengeOperator(challengeId: string): Promise<string> {
    const operatorId = await this.tx.withoutTenant(async (client) => {
      const { rows } = await client.query<{ id: string | null }>(
        'SELECT otp_challenge_operator($1) AS id',
        [challengeId],
      );
      return rows[0]?.id ?? null;
    });
    if (!operatorId) throw otpInvalid();
    return operatorId;
  }

  private async exchangeIn(
    client: TxClient,
    operatorId: string,
    challengeId: string,
    code: string,
  ): Promise<Exchange> {
    // Seul un code de CONNEXION ouvre une session : tout autre usage de défi ne doit jamais en ouvrir une.
    const checked = await this.checkCode(client, operatorId, challengeId, code, {
      purpose: 'LOGIN',
      expectedPhone: null,
    });
    if (checked.kind !== 'CONSUMED') return checked;
    const customerId = await this.customerFor(client, operatorId, checked.phone);
    return { kind: 'OK', tokens: await this.issue(client, operatorId, customerId, randomUUID()) };
  }

  /**
   * Cœur commun : verrou du numéro, ligne verrouillée, blocage, liaison, défi utilisable, comparaison en temps
   * constant, essais cumulés, consommation. Les écritures sont celles de la transaction de l'appelant.
   */
  private async checkCode(
    client: TxClient,
    operatorId: string,
    challengeId: string,
    code: string,
    binding: Binding,
  ): Promise<Check> {
    const peek = await client.query<{ phone: string }>(
      'SELECT phone FROM otp_challenge WHERE id = $1',
      [challengeId],
    );
    if (!peek.rows[0]) return { kind: 'INVALID' };
    const phone = peek.rows[0].phone;
    await this.lockPhone(client, operatorId, phone);
    const { rows } = await client.query<{
      code_hash: Buffer;
      attempts: number;
      usable: boolean;
      purpose: string;
      subject_id: string | null;
    }>(
      `SELECT code_hash, attempts, purpose, subject_id,
              (consumed_at IS NULL AND invalidated_at IS NULL AND expires_at > clock_timestamp()) AS usable
         FROM otp_challenge WHERE id = $1 FOR UPDATE`,
      [challengeId],
    );
    const challenge = rows[0];
    if (!challenge) return { kind: 'INVALID' };
    const block = await client.query<{ wait: number }>(
      `SELECT ceil(extract(epoch FROM blocked_until - clock_timestamp()))::int AS wait
         FROM otp_phone_block WHERE operator_id = $1 AND phone = $2 AND blocked_until > clock_timestamp()`,
      [operatorId, phone],
    );
    if (block.rows[0]) return { kind: 'BLOCKED', retryAfter: block.rows[0].wait };
    // Liaison : usage et numéro du défi, avant toute comparaison du code, sans essai compté.
    if (
      challenge.purpose !== binding.purpose ||
      (binding.expectedPhone !== null && binding.expectedPhone !== phone) ||
      !subjectMatches(challenge.purpose, challenge.subject_id, binding.subjectId)
    )
      return { kind: 'INVALID' };
    if (!challenge.usable) return { kind: 'INVALID' };

    const expected = this.codeHash(challengeId, code);
    // Comparaison en temps constant des deux empreintes (32 octets chacune).
    if (!timingSafeEqual(expected, challenge.code_hash)) {
      const attempts = challenge.attempts + 1;
      await client.query('UPDATE otp_challenge SET attempts = $2 WHERE id = $1', [
        challengeId,
        attempts,
      ]);
      // Essais faux CUMULÉS du numéro sur la fenêtre glissante, tous défis confondus : demander un nouveau code
      // ne remet pas le compte à zéro (ADR-180).
      const total = await client.query<{ n: number }>(
        `SELECT coalesce(sum(attempts), 0)::int AS n FROM otp_challenge
          WHERE operator_id = $1 AND phone = $2 AND created_at > clock_timestamp() - make_interval(mins => $3)`,
        [operatorId, phone, OTP_BLOCK_MINUTES],
      );
      if (total.rows[0]!.n < OTP_MAX_ATTEMPTS && attempts < OTP_MAX_ATTEMPTS)
        return { kind: 'INVALID' };
      // 5e essai faux cumulé : défi invalidé, numéro bloqué.
      await client.query(
        'UPDATE otp_challenge SET invalidated_at = clock_timestamp() WHERE id = $1',
        [challengeId],
      );
      await client.query(
        `INSERT INTO otp_phone_block (operator_id, phone, blocked_until)
         VALUES ($1, $2, clock_timestamp() + make_interval(mins => $3))
         ON CONFLICT (operator_id, phone) DO UPDATE SET blocked_until = EXCLUDED.blocked_until`,
        [operatorId, phone, OTP_BLOCK_MINUTES],
      );
      return { kind: 'BLOCKED', retryAfter: OTP_BLOCK_MINUTES * 60 };
    }

    if (binding.consume === false) return { kind: 'CONSUMED', phone };
    await client.query('UPDATE otp_challenge SET consumed_at = clock_timestamp() WHERE id = $1', [
      challengeId,
    ]);
    return { kind: 'CONSUMED', phone };
  }

  /** Compte du numéro dans ce prestataire ; créé au premier passage (nom neutre, jamais le numéro). */
  private async customerFor(client: TxClient, operatorId: string, phone: string): Promise<string> {
    const known = await client.query<{ customer_id: string }>(
      'SELECT customer_id FROM customer_identity WHERE operator_id = $1 AND phone = $2',
      [operatorId, phone],
    );
    if (known.rows[0]) return known.rows[0].customer_id;
    const customerId = randomUUID();
    await client.query(
      "INSERT INTO party (id, kind, operator_id, legal_name) VALUES ($1, 'CUSTOMER', $2, $3)",
      [customerId, operatorId, `Festivalier ${customerId.slice(0, 8)}`],
    );
    await client.query(
      'INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)',
      [customerId, operatorId, phone],
    );
    return customerId;
  }

  // ----- Renouvellement ----------------------------------------------------------------------------------------

  async refresh(refreshToken: string): Promise<TokenResponse> {
    if (!REFRESH_TOKEN.test(refreshToken)) throw unauthenticated();
    const hash = createHash('sha256').update(refreshToken, 'utf8').digest();
    const operatorId = await this.tx.withoutTenant(async (client) => {
      const { rows } = await client.query<{ id: string | null }>(
        'SELECT customer_refresh_operator($1) AS id',
        [hash],
      );
      return rows[0]?.id ?? null;
    });
    if (!operatorId) throw unauthenticated();
    const outcome = await this.tx.run(operatorId, (client) =>
      this.refreshIn(client, operatorId, hash),
    );
    // La révocation de la famille (réemploi) est validée avant le refus.
    if (outcome.kind === 'REFUSED') throw unauthenticated();
    return outcome.tokens;
  }

  private async refreshIn(client: TxClient, operatorId: string, hash: Buffer): Promise<Renewal> {
    const { rows } = await client.query<{
      id: string;
      customer_id: string;
      family_id: string;
      used: boolean;
      revoked: boolean;
      expired: boolean;
    }>(
      `SELECT id, customer_id, family_id, used_at IS NOT NULL AS used, revoked_at IS NOT NULL AS revoked,
              expires_at <= clock_timestamp() AS expired
         FROM customer_refresh_token WHERE token_hash = $1 FOR UPDATE`,
      [hash],
    );
    const token = rows[0];
    if (!token || token.revoked) return { kind: 'REFUSED' };
    if (token.used) {
      // Jeton déjà utilisé présenté de nouveau : le jeton a pu être volé, toute la famille est révoquée.
      await client.query(
        `UPDATE customer_refresh_token SET revoked_at = clock_timestamp()
          WHERE family_id = $1 AND revoked_at IS NULL`,
        [token.family_id],
      );
      return { kind: 'REFUSED' };
    }
    if (token.expired) return { kind: 'REFUSED' };
    await client.query(
      'UPDATE customer_refresh_token SET used_at = clock_timestamp() WHERE id = $1',
      [token.id],
    );
    return {
      kind: 'OK',
      tokens: await this.issue(client, operatorId, token.customer_id, token.family_id),
    };
  }

  // ----- Émission ----------------------------------------------------------------------------------------------

  /** Jeton d'accès et jeton de renouvellement neuf (gardé en SHA-256, 256 bits d'aléa), dans la famille donnée. */
  private async issue(
    client: TxClient,
    operatorId: string,
    customerId: string,
    familyId: string,
  ): Promise<TokenResponse> {
    const refresh = `crt_${randomBytes(32).toString('base64url')}`;
    await client.query(
      `INSERT INTO customer_refresh_token (operator_id, customer_id, family_id, token_hash, expires_at)
       VALUES ($1, $2, $3, $4, clock_timestamp() + make_interval(days => $5))`,
      [
        operatorId,
        customerId,
        familyId,
        createHash('sha256').update(refresh, 'utf8').digest(),
        REFRESH_TTL_DAYS,
      ],
    );
    return {
      access_token: await this.tokens.sign({ customerId, operatorId, familyId }),
      token_type: 'Bearer',
      expires_in: CUSTOMER_TOKEN_TTL_SECONDS,
      refresh_token: refresh,
    };
  }
}
