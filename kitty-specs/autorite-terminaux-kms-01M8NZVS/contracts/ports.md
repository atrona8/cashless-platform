# Contrat interne — ports de l'autorité et du signataire

Les signatures TypeScript ci-dessous font foi pour les lots. Les noms existants sont gardés.

## `DeviceSigningKeys` (`apps/api/src/device-keys/device-signing-keys.ts`, nouveau)

```ts
export type DeviceKeyUsage = 'ca' | 'token';

export interface DeviceSigningKeys {
  readonly isFake: boolean;
  /** Signe par la clé ACTIVE de l'usage (ECDSA P-256 / SHA-256 sur le message brut). Rend du DER. */
  sign(usage: DeviceKeyUsage, message: Uint8Array): Promise<Buffer>;
  /** SPKI DER de la clé ACTIVE de l'usage (vérification de démarrage). */
  activePublicKey(usage: DeviceKeyUsage): Promise<Buffer>;
  status(): 'READY' | 'UNVERIFIED' | 'MISMATCH';
}
export const DEVICE_SIGNING_KEYS = Symbol('DEVICE_SIGNING_KEYS');
export class DeviceKeysUnavailableError extends Error {} // → 503 SERVICE_UNAVAILABLE
```

- Aucune méthode ne prend de référence de clé en argument : les références viennent de la configuration, liées à la
  construction (C-006).
- Les erreurs de KMS sont traduites ainsi :
  - `KmsUnavailableError` donne `DeviceKeysUnavailableError` ;
  - `KmsKeyError` donne une erreur interne avec une alarme.

## `DeviceCaPort` (révisé)

```ts
export interface DeviceCaPort {
  readonly isFake?: boolean;
  readonly service?: 'device-ca';
  issue(csr: Pkcs10, subject: DeviceSubject, notAfter: Date): Promise<IssuedDeviceCertificate>;
  /** Faisceau de confiance du TLS mutuel : autorité active ET retirées. */
  caCertificatesPem(): string[];
  /** Autorité active seulement : borne `certificateNotAfter` (FR-012). */
  activeCaCertificatePem(): string;
}

/** Émission commune (règles R-09 inchangées) ; seule la signature est abstraite. */
export function issueDeviceCertificate(
  authority: { cert: x509.X509Certificate; sign: (tbs: Uint8Array) => Promise<Uint8Array /* DER */> },
  csr: Pkcs10, subject: DeviceSubject, notAfter: Date, now?: Date, random?: RandomBytes,
): Promise<IssuedDeviceCertificate>;
```

## `TokenSignerPort` (révisé) et vérificateur

```ts
export interface TokenVerificationKeys {
  /** Clés publiques acceptées, par `kid` (active et retirées). */
  publicJwks(): ReadonlyMap<string, JWK>;
}
export interface TokenSignerPort extends TokenVerificationKeys {
  readonly isFake?: boolean;
  readonly service?: 'device-token-signer';
  readonly kid: string;                 // kid ACTIF
  sign(claims: JWTPayload): Promise<string>;
  publicJwk(): JWK;                     // clé active (compatibilité)
}
export const TOKEN_VERIFICATION_KEYS = Symbol('TOKEN_VERIFICATION_KEYS');
```

- `DeviceTokenService.verify` refuse, avant toute cryptographie, un `kid` absent de `publicJwks()`. Il vérifie ensuite
  avec la clé de ce `kid`. Le reste des contrôles ne change pas.
- Le processus `tag-keys` ne reçoit que `TOKEN_VERIFICATION_KEYS`, construit à partir du JWKS. `TOKEN_SIGNER` n'y est
  pas résolvable en mode `real`.
- Le faux garde son comportement et rend une table d'un seul `kid`.

## Contrat d'API (D5)

`packages/contracts/openapi.yaml` reçoit un ajout rétrocompatible : la réponse `'503'` (problème `SERVICE_UNAVAILABLE`,
« réessayer avec la même clé ») sur `enrollDevice` et `refreshDeviceToken`. Les fichiers générés (TS, Dart) et
`contract-baseline.json` sont mis à jour, et le contrôle de stabilité doit passer. Aucune autre modification.
