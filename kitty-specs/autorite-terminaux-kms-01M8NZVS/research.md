# Research — mission 12b-2 (autorité des terminaux et signataire des jetons sur AWS KMS)

Lecture du code le 30/11/2026 : `apps/api/src/device-ca/`, `device-tokens/`, `kms/`, `external-services/`,
`processes/bootstrap.ts`, `devices/enrollment/enrollment.service.ts`, `test/unit/architecture.spec.ts`. Aucune source
externe nouvelle : le comportement de KMS (`Sign` en `ECDSA_SHA_256`, `MessageType: RAW`, signature DER, `GetPublicKey`
en SPKI DER) est celui déjà documenté et codé par la 12b-1 (`kitty-specs/adaptateurs-fournisseurs-choisis-01M8BXJA/research.md`).

## R-01 — Où vit le droit de signer dans le processus public

- **Constat** : le public n'a aujourd'hui aucun accès à KMS. Le test d'architecture (b) prouve qu'il n'atteint ni
  `kms/kms.module.ts` ni `kms/aws/`. `KmsModule.forCapabilities` est un module **global** dans le processus qui
  l'importe : y ajouter `sign` rendrait `SIGN_PORT` injectable partout dans le public, donc capable de signer avec
  n'importe quelle référence de clé, dont celle des snapshots, si IAM le laissait faire.
- **Decision** : un module `device-keys/` construit son propre `AwsKms(...).forCapabilities(['sign'])` (ou `FakeKms` hors
  production). Il l'enferme dans `DeviceSigningKeys`, qui n'expose que des signataires liés aux références configurées
  (`signWithCaKey`, `signWithTokenKey`) et `publicKey` sur ces mêmes références. Il n'exporte ni `SIGN_PORT` ni
  `KMS_PROVIDER`. La politique IAM, décrite dans `quickstart.md`, limite `kms:Sign` et `kms:GetPublicKey` aux clés
  actives et retirées de cette mission : deux barrières, code et IAM.
- **Rationale** : c'est l'écart C-006 au plus étroit. Une API compromise signe pour des terminaux, jamais pour les
  snapshots ni pour les bracelets.
- **Alternatives considered** : `KmsModule.forCapabilities(['sign'])` dans le public (trop large) ; processus de
  signature dédié (écarté par le porteur, D3).
- **Test de borne (FR-014)** : le test (b) devient « le public n'atteint KMS que par `device-keys/` ». Il vérifie
  aussi :
  - `SIGN_PORT` n'est pas résolvable dans le public ;
  - une référence non configurée est refusée par `DeviceSigningKeys` avant tout appel ;
  - aucun autre processus que public et key-admin n'importe `device-keys/`.

## R-02 — Signature ES256 par KMS

- **Decision** :
  1. Le jeton est assemblé à la main : `base64url(en-tête) + "." + base64url(contenu)`. L'en-tête est
     `{alg: ES256, kid, typ: device+jwt}` ; le contenu, les claims actuels de `DeviceTokenService.issue`.
  2. Les octets ASCII sont signés par `kms:Sign` (`RAW`, `ECDSA_SHA_256` : KMS calcule le SHA-256).
  3. La signature DER est convertie en `r||s` de 64 octets (RFC 7518 §3.4).
  4. Le jeton produit est vérifié par `jose` avec la clé publique avant d'être rendu. Une vérification qui échoue est
     une erreur interne, et rien n'est remis.
- **Conversion DER** (`ecdsa-der.ts`) :
  - `SEQUENCE { INTEGER r, INTEGER s }`, longueurs DER courtes seulement ;
  - entiers positifs, zéro de tête retiré, chaque composante complétée à gauche à 32 octets ;
  - refus si une composante dépasse 32 octets utiles, si elle est nulle, si la forme n'est pas canonique, ou s'il reste
    des octets.
  - Vecteurs : composantes de 31, 32 et 33 octets (avec le 0x00 de signe), mutations de chaque champ.
- **Limite de taille** : `KMS_MAX_MESSAGE_BYTES` vaut 4 096. Un jeton fait moins de 1 Ko. Le dépassement est refusé avant
  l'appel.
- **Alternatives considered** : `MessageType: DIGEST` avec un hachage local (aucun gain, une erreur de plus possible) ;
  une bibliothèque de conversion (dépendance de plus pour 30 lignes testées).

## R-03 — Certificats signés par KMS

- **Constat** : `issueDeviceCertificate` passe une `CryptoKey` à `X509CertificateGenerator.create`. `@peculiar/x509`
  signe par le fournisseur `webcrypto` global (`x509.cryptoProvider.set`).
- **Decision** :
  - On garde **une seule fonction d'émission** et les mêmes règles : sujet, P-256, série, `notBefore`, extensions,
    CSR vérifié d'abord.
  - Seule l'étape de signature est abstraite : `signer: (tbs: Uint8Array) => Promise<Uint8Array /* DER */>`.
  - Le `TBSCertificate` est construit avec `@peculiar/asn1-x509` (déjà en dépendance), avec les extensions produites
    aujourd'hui. Il est signé par le signataire, puis `Certificate { tbs, ecdsa-with-SHA256, signature }` est assemblé.
  - Le certificat est relu par `@peculiar/x509` et vérifié contre le certificat de l'autorité avant d'être rendu.
  - Le faux passe par le même chemin, avec un signataire WebCrypto qui produit du DER.
  - Un test d'équivalence compare, champ par champ, un certificat émis par l'ancienne voie et par la nouvelle (hors
    série et signature).
- **Rationale** : remplacer le fournisseur `webcrypto` global par un mandataire serait fragile. Le fournisseur est
  partagé par tout le processus, attestation Android comprise.
- **Alternatives considered** : fournisseur `SubtleCrypto` mandataire (portée globale) ; AWS Private CA (écarté, D1).

## R-04 — Recouvrement et matériel public

- **Autorité** :
  - `DEVICE_CA_KEY_REF` désigne la clé active ;
  - `DEVICE_CA_CERT_FILE` devient un **faisceau** PEM qui contient l'autorité active et les retirées ;
  - `DEVICE_CA_ACTIVE_CERT_SHA256` désigne laquelle est active.
  - Le serveur TLS reçoit tout le faisceau en `ca`. `caCertificatesPem()` rend le faisceau ; une nouvelle méthode
    `activeCaCertificatePem()` sert à `certificateNotAfter` (FR-012).
  - Un faisceau d'une seule autorité reste valide, ce qui garde la compatibilité avec les tests actuels.
- **Jetons** :
  - `DEVICE_TOKEN_KEY_REF` désigne la clé active ;
  - `DEVICE_TOKEN_PUBLIC_KEYS_FILE` est un JWKS (`{keys: [...]}`) dont chaque entrée porte `kid` = empreinte RFC 7638,
    `alg: ES256` et `use: sig` ;
  - `DEVICE_TOKEN_ACTIVE_KID` désigne la clé active.
  - `verify` refuse avant la cryptographie un `kid` absent du JWKS.
- **Fin du recouvrement** : sortir l'entrée du fichier, puis redémarrer. Pour les jetons, la durée est celle d'un jeton
  (`DEVICE_TOKEN_TTL_SECONDS`) plus la tolérance d'horloge. Pour l'autorité, c'est l'échéance du dernier certificat
  émis (730 jours au plus). La documentation le dit (`quickstart.md`), et le code n'impose rien de plus.
- **Invariants vérifiés au démarrage** : exactement une entrée active par usage, présente dans son fichier (FR-008) ;
  aucune clé privée dans les fichiers (refus d'un JWK qui porte `d`, d'un PEM `PRIVATE KEY`) ; chaque autorité du
  faisceau est auto-signée, en P-256, avec `cA=true`.

## R-05 — Vérification de démarrage et état dégradé (D4)

- **Decision** : seul le processus public confronte les clés actives à KMS. `GetPublicKey` sur `DEVICE_CA_KEY_REF` doit
  égaler la SPKI du certificat actif ; sur `DEVICE_TOKEN_KEY_REF`, la clé du `kid` actif.
  - **Concordance** : `READY`.
  - **Erreur de clé** (`KmsKeyError` : inconnue, désactivée, autre type) **ou discordance** : refus de démarrer, en
    nommant le réglage.
  - **Panne ou délai** (`KmsUnavailableError`) : démarrage, état `UNVERIFIED`, nouvelle tentative en fond (30 s puis
    croissante jusqu'à 5 min) et code d'alarme du processus (registre `ALARM_LOG_REPEAT_MS`, comme les travailleurs).
  - **Tant que l'état n'est pas `READY`** : l'enrôlement et le renouvellement répondent `503` (problème existant
    `SERVICE_UNAVAILABLE`, sans changer le contrat).
  - **Discordance trouvée en fond** : état `MISMATCH`, `503` et alarme.
- **Le processus `tag-keys`** ne vérifie que des jetons, avec le JWKS, et ne parle jamais à KMS.
- **Hors production**, le mode `fake` ne fait aucune vérification réseau.

## R-06 — Garde de production et essais

- **Decision** :
  - Deux services sont ajoutés à `EXTERNAL_SERVICES` : `device-ca` et `device-token-signer`.
  - En production, la fabrique refuse le faux (`FakeInProductionError`, inchangé) et le réel absent de
    `PRODUCTION_ENABLED_SERVICES` (`UntriedInProductionError`).
  - Le mode est réglé par `DEVICE_KEYS=fake|real` : par défaut `fake` hors production, `real` en production ; `fake`
    est refusé en production, comme `KMS_BACKEND`.
- **Essais** (`npm run essai -w @cashless/api -- device-ca|device-token-signer`), sur le modèle de `aws-trial.ts` :
  - **`device-ca`** : `GetPublicKey`, concordance avec le certificat actif, émission d'un certificat pour un CSR
    jetable, vérification contre l'autorité.
  - **`device-token-signer`** : signature d'un jeton jetable, vérification par `jose` avec le JWKS.
  - Compte rendu sans secret dans `docs/essais/<service>.json` ; refus en production.

## R-07 — Passe contradictoire (C-006 et rotation)

Points soulevés, et ce qui en est fait :

| # | Constat | Disposition |
|---|---|---|
| A1 | Une API compromise peut faire signer des certificats pour un terminal inventé | Accepté (D3, C-006). Réduit : le certificat n'est utile que si le terminal existe en base avec cette empreinte (garde des terminaux), ce qu'une API compromise peut aussi écrire. Risque consigné tel quel, sans minimiser |
| A2 | IAM mal réglé : le public pourrait signer avec la clé des snapshots par une référence forgée | Barrière dans le code (R-01, référence non configurée refusée avant l'appel) et IAM limité aux ARN ; test de borne |
| A3 | Une clé retirée gardée trop longtemps élargit la fenêtre d'une clé fuitée | Recouvrement borné par la documentation ; le démarrage journalise les clés retirées et leur date ; pas de borne codée (consigné en limite) |
| A4 | KMS rend une signature malformée et le terminal reçoit un jeton invalide | Vérification locale avant remise (R-02, R-03) |
| A5 | `GetPublicKey` dans le public donne un droit de lecture de plus | Clé publique seulement, sur les mêmes ARN ; aucun effet de sécurité |
| A6 | Mode dégradé : un attaquant qui bloque KMS au démarrage empêche l'enrôlement | Accepté : c'est un déni de service, sans élargissement de droit ; alarme |
