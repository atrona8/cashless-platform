// Vérification des clés des terminaux contre le matériel public configuré (mission 12b-2, D4, research R-05 ;
// `data-model.md`, machine d'états `DeviceKeysStatus`). Au démarrage : la SPKI de KMS doit être celle du certificat
// actif et du JWK actif ; en fond : toutes les 10 min, avec reprise croissante après un échec. Travailleur du
// processus (`ProcessWorker`) : aucun `setInterval` propre, horloge injectée. Aucun journal ne porte une référence de
// clé ni une clé publique (NFR-005).
import { createPublicKey } from 'node:crypto';
import type { ProcessWorker } from '../processes/worker';
import {
  DeviceKeyError,
  DeviceKeysUnavailableError,
  type DeviceKeysState,
  type DeviceKeyUsage,
  type DeviceSigningKeys,
} from './device-signing-keys';
import type { DeviceAuthority, DeviceTokenPublicKey } from './public-keys';

/** Codes d'alarme du processus public : 2 à 11 sont pris ailleurs (poller, snapshots, ops-alerts). */
export const ALARM_DEVICE_KEYS_UNVERIFIED = 12;
export const ALARM_DEVICE_KEYS_MISMATCH = 13;

export const KEY_CHECK_INTERVAL_MS = 10 * 60_000;
export const KEY_CHECK_RETRY_FIRST_MS = 30_000;
export const KEY_CHECK_RETRY_MAX_MS = 300_000;

export interface ExpectedPublicKeys {
  ca: Buffer;
  token: Buffer;
}

/** SPKI DER attendues : certificat actif de l'autorité, JWK actif des jetons (octets, jamais des chaînes). */
export function expectedPublicKeys(
  authorities: readonly DeviceAuthority[],
  tokenKeys: readonly DeviceTokenPublicKey[],
): ExpectedPublicKeys {
  const ca = authorities.find((authority) => authority.active);
  const token = tokenKeys.find((key) => key.active);
  if (ca === undefined || token === undefined)
    throw new Error('Clés des terminaux : entrée active absente');
  return {
    ca: Buffer.from(ca.cert.publicKey.rawData),
    token: createPublicKey({ key: token.jwk, format: 'jwk' }).export({
      type: 'spki',
      format: 'der',
    }),
  };
}

const SETTING: Record<DeviceKeyUsage, string> = {
  ca: 'DEVICE_CA_KEY_REF',
  token: 'DEVICE_TOKEN_KEY_REF',
};
const USAGES: readonly DeviceKeyUsage[] = ['ca', 'token'];
type Probe = 'match' | 'mismatch' | 'unavailable' | 'key';

export interface KeyCheckOptions {
  keys: Pick<DeviceSigningKeys, 'activePublicKey'>;
  state: DeviceKeysState;
  expected: ExpectedPublicKeys;
  now?: () => number;
  /** Une ligne JSON par changement d'état (pas par répétition : `AlarmLog` borne déjà le code d'alarme). */
  log?: (line: string) => void;
}

export class DeviceKeysChecker implements ProcessWorker {
  readonly name = 'device-keys-check';
  private readonly now: () => number;
  private readonly log: (line: string) => void;
  private nextAt = 0;
  private failures = 0;
  private running = false;
  private keyFault = false;

  constructor(private readonly options: KeyCheckOptions) {
    this.now = options.now ?? Date.now;
    this.log = options.log ?? ((line) => console.error(line));
  }

  /** Appelé quand `sign` ou `activePublicKey` a reçu un refus de clé de KMS : alarme jusqu'à une vérification réussie. */
  reportKeyError(): void {
    if (!this.keyFault) this.emit('DEVICE_KEYS_UNVERIFIED');
    this.keyFault = true;
  }

  /** `READY` si les deux clés concordent ; échec de démarrage sur discordance ou refus de clé ; sinon `UNVERIFIED`. */
  async startupCheck(): Promise<void> {
    this.running = true;
    try {
      const results = await this.probeBoth();
      const bad = USAGES.filter((usage) => ['mismatch', 'key'].includes(results[usage]));
      if (bad.length > 0)
        throw new Error(
          `Clés des terminaux : ${bad.map((usage) => SETTING[usage]).join(', ')} ne désigne pas ` +
            'la clé du matériel public configuré (clé absente, désactivée, d’un autre type ou discordante)',
        );
      if (USAGES.every((usage) => results[usage] === 'match')) {
        this.succeed();
      } else {
        this.options.state.status = 'UNVERIFIED';
        this.emit('DEVICE_KEYS_UNVERIFIED');
        this.fail();
      }
    } finally {
      this.running = false;
    }
  }

  async runOnce(): Promise<number> {
    if (this.running || this.now() < this.nextAt) return 0;
    this.running = true;
    try {
      const results = await this.probeBoth();
      const state = this.options.state;
      if (USAGES.some((usage) => results[usage] === 'mismatch')) {
        if (state.status !== 'MISMATCH') this.emit('DEVICE_KEYS_MISMATCH');
        state.status = 'MISMATCH';
        this.fail();
      } else if (USAGES.every((usage) => results[usage] === 'match')) {
        this.succeed();
      } else {
        if (USAGES.some((usage) => results[usage] === 'key')) this.reportKeyError();
        this.fail();
      }
      return 1;
    } finally {
      this.running = false;
    }
  }

  alarm(): number {
    const status = this.options.state.status;
    if (status === 'MISMATCH') return ALARM_DEVICE_KEYS_MISMATCH;
    if (status === 'UNVERIFIED' || this.keyFault) return ALARM_DEVICE_KEYS_UNVERIFIED;
    return 0;
  }

  private succeed(): void {
    this.options.state.status = 'READY';
    this.keyFault = false;
    this.failures = 0;
    this.nextAt = this.now() + KEY_CHECK_INTERVAL_MS;
  }

  private fail(): void {
    this.failures += 1;
    const delay = KEY_CHECK_RETRY_FIRST_MS * 2 ** (this.failures - 1);
    this.nextAt = this.now() + Math.min(delay, KEY_CHECK_RETRY_MAX_MS);
  }

  private emit(event: 'DEVICE_KEYS_UNVERIFIED' | 'DEVICE_KEYS_MISMATCH'): void {
    this.log(JSON.stringify({ level: 'ALERT', event }));
  }

  private async probeBoth(): Promise<Record<DeviceKeyUsage, Probe>> {
    const [ca, token] = await Promise.all(USAGES.map((usage) => this.probe(usage)));
    return { ca: ca!, token: token! };
  }

  private async probe(usage: DeviceKeyUsage): Promise<Probe> {
    try {
      const actual = await this.options.keys.activePublicKey(usage);
      return Buffer.compare(actual, this.options.expected[usage]) === 0 ? 'match' : 'mismatch';
    } catch (error) {
      if (error instanceof DeviceKeysUnavailableError) return 'unavailable';
      if (error instanceof DeviceKeyError) return 'key';
      return 'unavailable'; // erreur inattendue : jamais `READY`, nouvel essai plus tard
    }
  }
}
