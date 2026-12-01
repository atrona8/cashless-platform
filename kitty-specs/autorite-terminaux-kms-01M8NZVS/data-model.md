# Data model — mission 12b-2

Aucune table ni migration : tout est dans la configuration, et rien n'est persisté par la mission.

## Entités

### Autorité des terminaux (`DeviceAuthority`)

| Champ | Source | Règle |
|---|---|---|
| `certificate` | une entrée du faisceau `DEVICE_CA_CERT_FILE` | auto-signé, clé P-256, `basicConstraints cA=true`, `keyCertSign` |
| `sha256` | calculé (DER) | identifiant de l'autorité |
| `state` | `ACTIVE` si `sha256 = DEVICE_CA_ACTIVE_CERT_SHA256`, sinon `RETIRED` | exactement une `ACTIVE` |
| `kmsKeyRef` | `DEVICE_CA_KEY_REF` (active seulement) | jamais lue pour une autorité retirée |
| `notAfter` | certificat | borne l'échéance des certificats émis (FR-012) |

### Clé de jetons (`DeviceTokenKey`)

| Champ | Source | Règle |
|---|---|---|
| `jwk` | une entrée `keys[]` de `DEVICE_TOKEN_PUBLIC_KEYS_FILE` | `kty=EC`, `crv=P-256`, `alg=ES256`, `use=sig`, jamais `d` |
| `kid` | entrée | égal à l'empreinte RFC 7638 de la clé, refus sinon |
| `state` | `ACTIVE` si `kid = DEVICE_TOKEN_ACTIVE_KID`, sinon `RETIRED` | exactement une `ACTIVE` |
| `kmsKeyRef` | `DEVICE_TOKEN_KEY_REF` (active seulement) | — |

### État de vérification des clés (`DeviceKeysStatus`, processus public seulement)

```mermaid
stateDiagram-v2
  [*] --> UNVERIFIED: démarrage (mode real)
  [*] --> READY: démarrage (mode fake)
  UNVERIFIED --> READY: GetPublicKey concordant (deux clés)
  UNVERIFIED --> [*]: clé inconnue, désactivée, autre type ou discordante au démarrage (refus)
  UNVERIFIED --> UNVERIFIED: KMS injoignable (nouvel essai, alarme)
  READY --> MISMATCH: discordance trouvée en fond
  MISMATCH --> READY: concordance retrouvée
```

- Hors de `READY`, l'enrôlement et le renouvellement répondent `503 SERVICE_UNAVAILABLE`. Les autres routes ne changent
  pas.
- La vérification en fond se fait toutes les 10 min, puis 30 s plus tard après un échec, en croissant jusqu'à 5 min.

## Invariants

1. Une signature n'est faite qu'avec la référence KMS **active** de son usage. Toute autre référence est refusée avant
   l'appel (C-006, R-01).
2. Aucune clé privée dans un fichier de configuration : JWK avec `d`, ou PEM `PRIVATE KEY`, entraîne un refus de
   démarrer en mode `real` (C-002).
3. Un jeton ou un certificat n'est remis qu'après vérification locale de sa signature (R-02, R-03).
4. Enrôlement : la signature du certificat précède la transaction. Un échec ne consomme pas le code d'enrôlement (déjà
   le cas aujourd'hui). La signature du jeton se fait dans la transaction, et un échec l'annule (FR-009).
5. Renouvellement : un échec de signature annule la transaction. Le jeton de renouvellement n'est pas consommé (FR-009).
