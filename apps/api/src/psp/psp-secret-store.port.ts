// Coffre des secrets PSP : lecture par référence opaque `psp/<holder_party_id>/<nom>`, liée au titulaire
// des fonds (A10). Un coffre ne journalise ni ne renvoie jamais un secret ailleurs que dans `Secret`.
import type { PspProviderName } from './psp.types';
import type { Secret } from './secret';

export interface PspSecretBinding {
  configurationId: string;
  holderPartyId: string;
  secretRef: string;
  /** Fournisseur de la configuration : le coffre rend les identifiants de cette forme. */
  provider: PspProviderName;
}

/** Identifiants d'appel sortant, typés par fournisseur. */
export type PspCredentials =
  | { provider: 'WAVE'; apiKey: Secret; requestSigningSecret: Secret | null }
  | { provider: 'PAYDUNYA'; masterKey: Secret; privateKey: Secret; token: Secret }
  | { provider: 'STRIPE'; secretKey: Secret }
  | { provider: 'FAKE'; key: Secret | null };

export interface PspSecrets {
  credentials: PspCredentials;
  notification: {
    current: Secret;
    previous: Secret | null;
    /** Échéance du précédent ; le contrôle est fait par `verifyHmacSignature`. */
    previousValidUntil: Date | null;
  };
}

export type PspSecretErrorCode =
  | 'NOT_FOUND'
  | 'HOLDER_MISMATCH'
  | 'REF_INVALID'
  | 'UNAVAILABLE'
  | 'EXISTS';

const MESSAGES: Record<PspSecretErrorCode, string> = {
  NOT_FOUND: 'secret PSP introuvable',
  HOLDER_MISMATCH: 'référence de secret PSP refusée',
  REF_INVALID: 'référence de secret PSP invalide',
  UNAVAILABLE: 'coffre des secrets PSP indisponible',
  EXISTS: 'référence de secret PSP déjà utilisée',
};

/** Le message ne contient ni valeur, ni référence, ni titulaire attendu. */
export class PspSecretError extends Error {
  constructor(readonly code: PspSecretErrorCode) {
    super(MESSAGES[code]);
    this.name = 'PspSecretError';
  }
}

/**
 * Document déposé dans le coffre (forme de `docs/SERVICES-EXTERNES.md` § 2.4) : identifiants du fournisseur et secret
 * de signature des notifications. ADR-348 : dépôt en ÉCRITURE SEULE depuis le back-office (`storePspSecret`).
 */
export interface PspSecretDocument {
  provider: 'WAVE' | 'STRIPE' | 'PAYDUNYA';
  credentials: Record<string, string>;
  notification: string;
}

export interface PspSecretStore {
  readonly isFake?: boolean;
  get(binding: PspSecretBinding): Promise<PspSecrets>;
  /**
   * Dépose un NOUVEAU secret sous `binding.secretRef` (jamais d'écrasement : `EXISTS`). Absent : le coffre ne reçoit
   * pas de dépôt (`UNAVAILABLE` côté appelant). Aucune valeur dans une erreur ni un journal.
   */
  store?(
    binding: Omit<PspSecretBinding, 'configurationId'>,
    document: PspSecretDocument,
  ): Promise<void>;
}
