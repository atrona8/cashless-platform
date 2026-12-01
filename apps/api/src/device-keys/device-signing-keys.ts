// Signataire lié aux deux seules clés des terminaux (mission 12b-2, écart C-006 accepté par le porteur ; interfaces.md
// §4). Ce fichier ne touche JAMAIS le service de clés : il ne l'importe pas (test d'architecture). Il reçoit un
// signataire de clés (`SigningKms`), une table FIGÉE `{ ca, token }` de références, et une fonction qui classe les
// erreurs de KMS ; la construction depuis la configuration est dans `device-keys.module.ts`.
// Aucune méthode ne prend une référence de clé : la référence est celle de l'usage, résolue dans la table figée.
// NFR-005 : ni la référence, ni les octets de la signature, ni le message de KMS dans une erreur ou un journal.

export type DeviceKeyUsage = 'ca' | 'token';
export type DeviceKeysStatus = 'READY' | 'UNVERIFIED' | 'MISMATCH';

export interface DeviceSigningKeys {
  readonly isFake: boolean;
  /** Signature DER (X9.62) par la clé ACTIVE de l'usage. */
  sign(usage: DeviceKeyUsage, message: Uint8Array): Promise<Buffer>;
  /** SPKI DER de la clé active de l'usage (sert à la vérification : appelable hors de `READY`). */
  activePublicKey(usage: DeviceKeyUsage): Promise<Buffer>;
  status(): DeviceKeysStatus;
}

export const DEVICE_SIGNING_KEYS = Symbol('DEVICE_SIGNING_KEYS');

/** Service de clés indisponible ou état non vérifié : refus temporaire (503 `SERVICE_UNAVAILABLE`, Retry-After 5). */
export class DeviceKeysUnavailableError extends Error {
  constructor() {
    super('Clés des terminaux indisponibles');
    this.name = 'DeviceKeysUnavailableError';
  }
}

/** La clé configurée est refusée par KMS (inconnue, désactivée, autre type) : erreur interne (500), pas 503. */
export class DeviceKeyError extends Error {
  constructor() {
    super('Clé des terminaux refusée par le service de clés');
    this.name = 'DeviceKeyError';
  }
}

/** Forme minimale du service de clés dont ce fichier a besoin (structurellement `Pick<SignPort, …>`). */
export interface SigningKms {
  sign(kmsKeyRef: string, message: Uint8Array): Promise<Buffer>;
  publicKey(kmsKeyRef: string): Promise<Buffer>;
}

export type KmsFailure = 'unavailable' | 'key' | 'other';

/** État de vérification partagé par le signataire et le contrôle de clés (une seule instance par processus). */
export class DeviceKeysState {
  constructor(public status: DeviceKeysStatus) {}
}

/** Même borne que `KMS_MAX_MESSAGE_BYTES` (aws-kms.ts) : appliquée aussi avec le faux. */
export const DEVICE_SIGN_MAX_MESSAGE_BYTES = 4096;
const USAGES: readonly DeviceKeyUsage[] = ['ca', 'token'];

export interface BindOptions {
  kms: SigningKms;
  /** Références des deux usages ; copiée et gelée à la construction. */
  refs: Readonly<Record<DeviceKeyUsage, string>>;
  timeoutMs: number;
  state: DeviceKeysState;
  isFake: boolean;
  classify(error: unknown): KmsFailure;
  /** Rappel d'alarme (un `KmsKeyError` a été vu). */
  onKeyError(usage: DeviceKeyUsage): void;
}

/** Appel borné : le minuteur est toujours annulé, un rejet tardif de la promesse perdante est absorbé. */
async function bounded<T>(call: () => Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const work = (async () => call())();
  work.catch(() => undefined);
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new DeviceKeysUnavailableError()), timeoutMs);
  });
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

export function bindDeviceSigningKeys(options: BindOptions): DeviceSigningKeys {
  const refs: Readonly<Record<DeviceKeyUsage, string>> = Object.freeze({
    ca: options.refs.ca,
    token: options.refs.token,
  });
  const { kms, state, timeoutMs } = options;

  const refOf = (usage: DeviceKeyUsage): string => {
    if (!USAGES.includes(usage)) throw new Error('Usage de clé des terminaux inconnu');
    return refs[usage];
  };

  async function viaKms<T>(usage: DeviceKeyUsage, call: (ref: string) => Promise<T>): Promise<T> {
    const ref = refOf(usage);
    try {
      return await bounded(() => call(ref), timeoutMs);
    } catch (error) {
      if (error instanceof DeviceKeysUnavailableError) throw error;
      const kind = options.classify(error);
      if (kind === 'unavailable') throw new DeviceKeysUnavailableError();
      if (kind === 'key') {
        options.onKeyError(usage);
        throw new DeviceKeyError();
      }
      throw new Error('Erreur interne du signataire des clés des terminaux');
    }
  }

  return Object.freeze({
    isFake: options.isFake,
    async sign(usage: DeviceKeyUsage, message: Uint8Array): Promise<Buffer> {
      refOf(usage);
      if (message.length > DEVICE_SIGN_MAX_MESSAGE_BYTES)
        throw new Error('Message à signer trop long');
      if (state.status !== 'READY') throw new DeviceKeysUnavailableError();
      return viaKms(usage, (ref) => kms.sign(ref, message));
    },
    activePublicKey: (usage: DeviceKeyUsage): Promise<Buffer> =>
      viaKms(usage, (ref) => kms.publicKey(ref)),
    status: (): DeviceKeysStatus => state.status,
  });
}
