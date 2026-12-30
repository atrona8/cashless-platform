# Services externes à gérer

État au 27/11/2026 (missions 1 à 10a, 11a et 9c livrées ; 11b consolidée, pas encore dans `main` ; **mission 12b-1 : adaptateurs écrits (lots WP01 à WP12), consignation par WP13 ; état « adaptateur conforme, à essayer » : aucun service n'est encore essayé contre le vrai service, aucun n'est autorisé en production** ; **mission 12b-2 (30/11/2026) : autorité des terminaux (`device-ca`) et signataire des jetons d'appareil (`device-token-signer`) écrits sur AWS KMS, état « adaptateur conforme, à essayer », aucun essai contre AWS, aucun autorisé en production**). Liste de tout ce qui vient de l'extérieur du dépôt : comptes à ouvrir, accès à obtenir, et comment
chaque service se branche dans le code. Sources : `docs/POINTS_OUVERTS.md` (§ 7, actions du porteur),
`docs/SPECIFICATION.md` (§ 10.3, § 11.1, § 13.2, § 13.7), `docs/08-pile-logicielle.md`, `PROMPTS-A-ENVOYER.md`
(missions 11b, 12b-1 et 12b). Ce fichier résume, il ne remplace pas ces sources : en cas d'écart, elles font foi.

**Règle commune à tous les services** (CLAUDE.md, règle 2) : tant que l'adaptateur réel n'est pas écrit et essayé
contre le vrai service, le code utilise un faux, et la configuration de production **refuse de démarrer** avec ce
faux. **Depuis la mission 12b-1 (« 12b-1 » : les six services ci-dessous marqués ainsi), l'adaptateur réel existe mais
reste refusé en production tant que son service n'est pas dans `PRODUCTION_ENABLED_SERVICES`**
(`apps/api/src/external-services/production-enabled.ts`, vide ; OP-N209). « 12b » (sans suffixe) désigne ce que la
12b-1 ne livre pas : Orange Money, OTP, OIDC, signature NXP, matériel de la passerelle, banque ;
l'autorité des terminaux et le signataire des jetons d'appareil (OP-N73), nommés « 12b » avant, sont
livrés par la **12b-2** (même règle : adaptateurs réels, refusés en production tant que `device-ca`
et `device-token-signer` ne sont pas dans la liste). Aucun secret (clé, identifiant, mot de passe)
n'entre dans le dépôt, une variable d'environnement en clair ou un
message : les clés vont dans AWS KMS, les secrets applicatifs dans AWS Secrets Manager (SPEC § 13.2).

## 1. Vue d'ensemble

| # | Service | Sert à | État dans le code | Qui agit | Délai à prévoir | Débloque |
|---|---|---|---|---|---|---|
| 1 | Compte AWS (région) | Héberger tout le reste | Région `eu-west-3` provisoire (OP-N11, ADR-65) | Porteur | Après mesure de latence (action 3) et avis du juriste | Tous les services AWS |
| 2 | AWS RDS PostgreSQL 17 | Base centrale | PostgreSQL 17 local en Docker | Porteur + nous | Quelques jours | Mise en ligne |
| 3 | AWS KMS | Clés des bracelets, snapshots, autorité des terminaux, jetons d'appareil | Faux (`fake-kms`), refusés en production ; **12b-1 : adaptateur `AwsKms` conforme, à essayer** (`-- kms`) ; autorité des terminaux et signataire des jetons d'appareil : faux en 12b-1 (OP-N73) ; **12b-2 : deux services de plus, `device-ca` et `device-token-signer`, adaptateurs conformes, à essayer** (`-- device-ca`, `-- device-token-signer`) | Porteur (compte, clés, IAM, essais) + nous (12b-1 et 12b-2 livrées côté code) | Après le compte AWS | Bracelets, hors ligne, terminaux en production |
| 4 | AWS Secrets Manager | Identifiants PSP et secrets de webhooks, par détenteur des fonds | Faux coffre, refusé en production ; **12b-1 : adaptateur `AwsSecretsManagerStore` conforme, à essayer** (`-- psp.secrets`) ; secrets applicatifs (PIN, HMAC, IBAN) : 12b | Porteur (secrets, essai) + nous (12b-1 livrée côté code) | Après le compte AWS | Paiements réels |
| 5 | AWS S3 Object Lock (compte distinct) | Copie du scellement du journal, en écriture unique | Faux (`sealing/fake-seal-copy.ts`), refusé en production ; **12b-1 : adaptateur `S3SealCopy` conforme, à essayer** (`-- seal-copy`) | Porteur (second compte, essai) + nous | Après le compte AWS | Scellement hors base (SPEC § 13.7) |
| 6 | AWS CloudWatch (+ OpenTelemetry) | Journaux et mesures | Journal JSON local | Nous | À la mise en ligne | Exploitation |
| 7 | Wave Business | Recharges mobile money | Faux adaptateur ; **12b-1 : adaptateur conforme, à essayer** (`-- psp.wave`) | Porteur (compte, essai) + nous | Quelques semaines | Recharges Wave |
| 8 | Orange Money (marchand) | Recharges mobile money | Faux adaptateur ; **documentation non publique, portail Sonatel par compte : hors périmètre de la mission 12b-1 (D1)** | Porteur (compte) + nous | **Plusieurs semaines** : à lancer maintenant | Recharges Orange Money |
| 9 | PayDunya | Carte, agrégateur local | Faux adaptateur ; **12b-1 : adaptateur conforme, à essayer** (`-- psp.paydunya`) ; notification traitée comme un signal (OP-N199), carte non créditée (OP-N200) | Porteur (accès de test, essai) + nous | Quelques jours à semaines | Carte via agrégateur |
| 10 | Stripe | Carte, PSP international | Faux adaptateur ; **12b-1 : adaptateur conforme, à essayer** (`-- psp.stripe`) | Porteur (vérifier XOF et Sénégal, essai) + nous | Incertain : éligibilité à vérifier | Carte internationale |
| 11 | SMS principal local | Codes à usage unique (Orange, Free, Expresso) | Chaîne livrée (mission 10a) avec faux fournisseurs, refusés en production | Porteur (devis, nom d'expéditeur) + nous | 5 à 10 jours pour le nom d'expéditeur (RCCM) | Connexion festivalier |
| 12 | SMS de repli international | Repli des codes | Idem (mission 10a) | Porteur (devis) + nous | Quelques jours | Fiabilité des codes |
| 13 | WhatsApp (fournisseur agréé Meta) | Premier canal des codes | Idem (mission 10a) | Porteur (devis, modèle de message) + nous | Validation du modèle par Meta | Codes par WhatsApp |
| 14 | Serveur d'identité OIDC | Connexion des personnes (back-office, approbations), invitation du personnel | Faux serveur en test seulement ; rien en local (`ACCES-API.md` § 3) | Porteur (choix) + nous | Selon le choix | Back-office, approbations réelles (OP-N56), invitation (OP-N171) |
| 15 | NXP (puce des bracelets) | Signature d'originalité des puces | Vérifiée par le poste seulement (OP-N46) | Porteur (bracelets réels, action 1) | Demi-journée de tests | Personnalisation et lecture réelles |
| 16 | Google, attestation Android (Key Attestation) | Prouver qu'un terminal Android est authentique | Branché, racines en configuration ; **12b-1 : comparé à la documentation de Google, exception des certificats d'usine expirés sous la racine `f92009e853b6b045` (OP-N202)** | Nous (configuration) | Aucun compte | Enrôlement Android |
| 17 | Apple App Attest | Prouver qu'un terminal iOS est authentique | Branché, racine en configuration ; **12b-1 : comparé à la documentation d'Apple, contrôle des extensions `apple_validation_category_01` et `apple_bundle_version_01` reporté en mission 12 (OP-N203)** | Porteur (compte développeur Apple) | Ouverture du compte | Enrôlement iOS |
| 18 | Matériel de clés de la passerelle | Clés non exportables du mini-PC | Faux en mémoire ; `hardware` refuse de démarrer faute d'adaptateur | Porteur (choix du matériel) + nous | Selon le matériel | Passerelle en production |
| 19 | Banque du détenteur des fonds | Versements (virements) et relevés à rapprocher | Import de relevés CSV et confirmation des versements livrés (mission 9b) ; aucun lien direct avec la banque | Porteur (banque, exemple de relevé) | Quelques jours | Rapprochement, versements réels |
| 20 | GitHub | Dépôt et intégration continue | En place (`.github/workflows/ledger-tests.yml`) | — | — | — |
| 21 | jsDelivr (CDN) | Page `/docs` (Swagger UI) | En place, hors production seulement | — | — | — |
| 22 | ngrok | Partager l'API locale de test | En place (`demarrer-local.sh`) | Porteur (jeton ngrok) | — | Intégration par une équipe cliente |
| 23 | Serveur SMTP du partenaire (`mail.smtp`) | E-mail d'essai du compte d'envoi des e-mails (OPE-11, mission 14f) | Faux par défaut ; réel avec `MAIL_SMTP_REAL=1` (hors production) ; **jamais essayé contre un vrai serveur**, hors `PRODUCTION_ENABLED_SERVICES` donc refusé en production (OP-N279) ; mot de passe scellé par `SMTP_KEYRING` sans KMS (OP-N271) ; garde anti-SSRF incomplète (OP-N278) | Porteur (essai réel, anneau de clés) + nous | Après l'essai et la relecture humaine | E-mails du partenaire en production |

## 2. Détail, service par service

### 2.1 AWS : compte, région, droits

- **À faire (porteur)** : ouvrir le compte AWS de production ; confirmer la région (`eu-west-3` provisoire) après la
  mesure de latence depuis Dakar (action 3 : Orange, Free, Expresso) et l'avis du juriste sur la localisation des
  données (action 8). Ouvrir un **second compte AWS** pour le stockage du scellement (§ 2.5).
- **Comment** : un rôle IAM **par processus** (SPEC § 3.2, § 13.2) : API publique (sans `kms:Decrypt` ni
  `kms:GenerateMac` sur les clés des bracelets), service des clés de bracelet, personnalisation, contrôle quotidien,
  signature des snapshots (`snapshot-signer` : `kms:Sign` seul), contenu des snapshots (`snapshot-content`). Aucune
  clé d'accès AWS longue durée sur un poste ; les processus prennent leur rôle. **Mission 12b-2
  (écart C-006, OP-N213)** : le rôle de l'API publique porte `kms:Sign` et `kms:GetPublicKey` sur
  les deux clés des terminaux (autorité et jetons), actives et retirées, et sur aucune autre ;
  `tag-keys` n'a aucun droit sur ces clés (§ 2.3).
- **Mission** : 12b (« Intégrations réelles »). La 12b-1 ne crée aucun compte ni rôle : elle lit la région par `AWS_REGION` (`eu-west-3` par défaut, OP-N11) et prend les identifiants dans la chaîne par défaut du SDK (rôle du processus), jamais une clé d'accès en configuration ; `AWS_ENDPOINT_URL` (adresse de service de test) est refusée en production.

### 2.2 RDS PostgreSQL 17

- **À faire** : vérifier que PostgreSQL 17 est disponible sur RDS dans la région retenue (ADR-55, ADR-78) ; instance
  chiffrée, sauvegardes automatiques, accès réseau privé seulement.
- **Comment** : une URL de connexion par rôle de base (`DATABASE_URL_APP`, `_PLATFORM`, `_TAGKEYS`, `_PERSO`,
  `_TAGCHECK`, `_KEYADMIN`, `_MAINT`, `_SNAPCONTENT`, `_SNAPSIGN`, `_PIN` (rôle `cashless_pin`, processus `vendor-pin`), `_CLAIMADMIN` (rôle `cashless_claimadmin`, commande `reissue-claim-codes`), `_OWNER` pour les migrations). Les mots de passe des
  rôles vont dans Secrets Manager, jamais les valeurs de test de `tools/dev-db/env.sh`. Migrations :
  `npm run migrate -w @cashless/ledger-sql`.

### 2.3 AWS KMS

- **Sert à** : clés maîtres des bracelets (`MacPort`, `DataKeyPort`, `DecryptPort`, `KeyAdminPort`, OP-N41) ;
  signature des snapshots (`SignPort`, ECDSA P-256, signature DER) et chiffrement de leur contenu (OP-N89, ADR-138) ;
  autorité des terminaux et signataire des jetons d'appareil (OP-N73).
- **Aujourd'hui** : faux (`apps/api/src/kms/fake-kms.ts`, clés dérivées d'une graine écrite dans le code). La garde de
  démarrage refuse ce faux en production (`production-guard.spec.ts`).
- **Mission 12b-1 (27/11/2026) : adaptateur écrit (`apps/api/src/kms/aws/aws-kms.ts`), état « conforme à la documentation, à essayer ».** Cinq ports (MAC `HMAC_SHA_256`, clé de données `AES_256`, déchiffrement, signature `ECDSA_SHA_256` en DER, administration), un client par processus qui n'expose que les ports de son rôle ; message de plus de 4 096 octets refusé avant l'appel. **À poser (rien à coder)** : un rôle IAM par processus avec les seuls droits de son rôle (`kms:GenerateMac`, `kms:GenerateDataKey`, `kms:Decrypt`, `kms:Sign`, `kms:GetPublicKey`, `kms:CreateKey`, `kms:DisableKey` selon le processus), les clés créées par `key-admin`, `AWS_REGION`, et `KMS_BACKEND=real` (absent en production = `real`). **Essai** : `npm run essai -w @cashless/api -- kms` (crée des clés de test, MAC, clé de données aller-retour, signature vérifiée, désactive les clés ; les clés de test restent désactivées, jamais supprimées : décision humaine). **Levée de la garde (D6)** : ajouter `'kms'` à `PRODUCTION_ENABLED_SERVICES`, avec `docs/essais/kms.json`, dans une PR relue. Le faux reste refusé en production ; l'adaptateur aussi tant que `kms` n'est pas listé. Autorité des terminaux et signataire des jetons d'appareil (OP-N73) : mission 12b-2, ci-dessous.
- **Mission 12b-2 (30/11/2026) : deux services de plus, `device-ca` (autorité des terminaux) et
  `device-token-signer` (signataire des jetons d'appareil), état « adaptateur conforme, à essayer
  ».** Clés P-256 dans KMS, qui n'en sortent jamais ; autorité auto-signée (pas d'AWS Private CA) ;
  révocation inchangée (statut du terminal et empreinte du certificat en base) ; vérification des
  jetons et des certificats **en local**, avec le faisceau d'autorités et le JWKS, sans appel à KMS.
  Adaptateurs : `apps/api/src/device-ca/kms-device-ca.ts`,
  `apps/api/src/device-tokens/kms-token-signer.ts`, clés liées par `apps/api/src/device-keys/`.
  Décisions : ADR-241 ; limites : OP-N213 à OP-N217 (OP-N217 bloque la production : clé retirée parce que compromise, voir « Clé compromise » du `quickstart.md` de la mission). **Aucun essai n'a eu lieu contre AWS.**
  - **Étape 1, créer les clés et le matériel public** (hors production, processus d'administration
    des clés, droits `kms:CreateKey`, `kms:GetPublicKey` et `kms:Sign` sur la clé d'autorité pour
    l'auto-signature seulement) : `npm run device-keys -w @cashless/api -- create-ca --out
    <fichier.pem> [--validity-days N]` (défaut 1 825 jours ; refus si N ≤
    `DEVICE_CERT_VALIDITY_DAYS`) puis `npm run device-keys -w @cashless/api -- create-token-key
    --jwks <fichier.json>` (le fichier est créé, ou complété jusqu'à quatre clés). La commande
    affiche la référence de la clé, l'empreinte du certificat et le `kid`, n'écrit **jamais** de clé
    privée, n'écrase jamais un fichier existant et **refuse de tourner si `NODE_ENV=production`**.
    **Une seule personne lance `create-token-key` à la fois** : deux exécutions simultanées peuvent
    perdre une entrée du JWKS (clé KMS restée active sans entrée au fichier ; OP-N215).
  - **Étape 2, droits IAM du processus public (écart C-006)** : `Allow` sur les actions `kms:Sign`
    et `kms:GetPublicKey`, ressources = les ARN de la clé d'autorité (active et retirées) et de la
    clé de jetons (active et retirées), et aucun autre droit KMS. Le processus `tag-keys` ne reçoit
    **aucun** droit sur ces clés. Aucun ARN réel dans le dépôt. Politique à faire relire par une
    personne avant le premier essai.
  - **Étape 3, réglages** (`contracts/configuration.md` de la mission) : `DEVICE_KEYS=real` (défaut
    en production ; `fake` refusé en production), `DEVICE_CA_CERT_FILE` (faisceau PEM de 1 à 4
    autorités), `DEVICE_CA_ACTIVE_CERT_SHA256` (empreinte hexadécimale de l'autorité active),
    `DEVICE_CA_KEY_REF` (ARN ou alias de sa clé), `DEVICE_TOKEN_PUBLIC_KEYS_FILE` (JWKS de 1 à 4
    clés publiques, jamais de champ privé), `DEVICE_TOKEN_ACTIVE_KID`, `DEVICE_TOKEN_KEY_REF`,
    `DEVICE_KEYS_KMS_TIMEOUT_MS` (500 à 30 000, défaut 5 000). `DEVICE_CA_FAKE_KEY_FILE` est refusé
    en mode `real`. Les réglages AWS existants (`AWS_REGION`) sont réutilisés. Au démarrage, le
    processus public confronte les deux clés actives à KMS : clé absente, désactivée, d'un autre
    type ou discordante, refus de démarrer ; KMS injoignable, démarrage dégradé (`503` à
    l'enrôlement et au renouvellement, alarme, reprise en fond).
  - **Étape 4, essai** (hors production) : `npm run essai -w @cashless/api -- device-ca` puis `npm
    run essai -w @cashless/api -- device-token-signer`. L'essai crée deux clés de test, émet un
    certificat ou un jeton jetable, le vérifie, puis **désactive** les clés (jamais supprimées :
    décision humaine). Le compte rendu ne porte que des étapes et deux repères tronqués à 16
    caractères. Il exige `kms:CreateKey`, `kms:Sign`, `kms:GetPublicKey` et `kms:DisableKey` dans le
    compte de l'essai.
  - **Étape 5, levée (par service)** : commiter `docs/essais/device-ca.json` et
    `docs/essais/device-token-signer.json`, ajouter les deux services à
    `PRODUCTION_ENABLED_SERVICES` dans la **même PR**, mettre à jour `production-enabled.spec.ts`,
    faire relire la PR par une personne. Sans cela, l'adaptateur réel est refusé en production
    (`UntriedInProductionError` nommant le service) ; le faux l'est toujours.
  - **Rotation (recouvrement)** : créer la nouvelle clé (étape 1) ; ajouter son certificat au
    faisceau ou sa clé publique au JWKS ; ajouter son ARN à la politique IAM ; désigner la nouvelle
    clé active (`DEVICE_CA_ACTIVE_CERT_SHA256` et `DEVICE_CA_KEY_REF`, ou `DEVICE_TOKEN_ACTIVE_KID`
    et `DEVICE_TOKEN_KEY_REF`) puis redémarrer : l'ancienne ne signe plus mais reste acceptée. Fin
    du recouvrement : pour les jetons, après la durée d'un jeton plus la tolérance d'horloge,
    retirer l'ancienne clé du JWKS et de la politique IAM ; pour l'autorité, après l'échéance du
    dernier certificat qu'elle a signé (730 jours au plus), la retirer du faisceau. Le code n'impose
    aucune durée au recouvrement (OP-N217, bloque la production) ; pour une clé compromise, suivre « Clé compromise » du `quickstart.md` de la mission.
  - **À confirmer à l'essai** (avec OP-N206) : `GetPublicKey` sur une clé réelle, clé utilisable
    aussitôt après sa création, nom exact de l'erreur `AccessDenied`, valeur de la région (OP-N11,
    provisoire).
- **Comment** : créer les clés dans KMS, donner leur référence à l'API (par exemple `SNAPSHOT_SIGNING_KEY_REF`), écrire
  les adaptateurs AWS derrière les ports existants (écrits par la mission 12b-1), puis lever la garde de production
  **service par service** (`kms`), seulement pour un adaptateur essayé contre le vrai KMS.
- **Exception** : la clé de signature des snapshots de la passerelle n'est pas dans KMS (SPEC § 9.4) ; voir § 2.18.

### 2.4 AWS Secrets Manager

- **Sert à** : identifiants PSP et secrets de webhooks, **rangés par détenteur des fonds**, jamais partagés entre
  détenteurs (SPEC § 11.1) ; secrets applicatifs (`VENDOR_PIN_SECRET`, `VENDOR_PIN_IDEMPOTENCY_SECRET`,
  `VENDOR_PIN_CALL_KEY`, `IDEMPOTENCY_HMAC_KEY`, `CLAIM_CODE_HMAC_KEY` et sa version `CLAIM_CODE_HMAC_KEY_VERSION`,
  `CASHIER_CODE_HMAC_KEY` (mission 14m, code d'activation du caissier),
  `ENROLLMENT_CODE_HMAC_KEY`, `CUSTOMER_AUTH_HMAC_KEY` (mission 10a), trousseau de chiffrement des IBAN
  `IBAN_KEYRING` / `IBAN_ACTIVE_KID` (mission 9b)…) et mots de passe des rôles de base.
- **Mission 12b-1 (27/11/2026) : adaptateur écrit (`AwsSecretsManagerStore`, `apps/api/src/psp/aws/secrets-manager-store.ts`) pour les secrets des PSP, état « conforme à la documentation, à essayer ».** Un secret JSON par configuration PSP, **nom `psp/<holder_party_id>/<nom>`** (le segment après `psp/` est le détenteur des fonds ; un autre détenteur est refusé avant tout appel), valeur :
  `{ "provider": "WAVE" | "PAYDUNYA" | "STRIPE", "credentials": { … }, "notification": "<secret de notification>", "previous_valid_until": null | "<date ISO>" }`.
  `credentials` : Wave `{ "api_key", "request_signing_secret" (facultatif) }` ; PayDunya `{ "master_key", "private_key", "token" }` ; Stripe `{ "secret_key" }`. **PayDunya : `notification` doit être identique à `credentials.master_key`** (sinon `REF_INVALID`). Rotation : la version `AWSPREVIOUS` fournit le secret de notification précédent, valable jusqu'à `previous_valid_until` de la version courante (jamais pour PayDunya). Cache de 60 s en mémoire. **À poser** : ces secrets, un rôle IAM de lecture (`secretsmanager:GetSecretValue` sur `psp/*`), `PSP_SECRET_STORE=real` (absent en production = `real`). **Essai** : `npm run essai -w @cashless/api -- psp.secrets --secret-ref <référence> --provider <WAVE|PAYDUNYA|STRIPE>`. **Levée de la garde (D6)** : `'psp.secrets'` dans `PRODUCTION_ENABLED_SERVICES`.
- **Dépôt depuis le back-office (`storePspSecret`, ADR-348, 11/12/2026)** : l'administrateur du partenaire saisit les
  identifiants ; l'API les dépose dans le coffre sous un nom tiré au hasard (`psp/<titulaire>/<fournisseur>-<12 hex>`) et
  rend la référence. AWS : `CreateSecret` seul (jamais de nouvelle valeur sur un secret existant) ; **à poser** : droit IAM
  `secretsmanager:CreateSecret` sur `psp/*`. Coffre « fichier » (démo) : fichier 0600 créé en exclusif sous
  `PSP_SECRET_FILE_DIR`. Aucune opération ne relit un secret.
- **Comment** : adaptateur AWS derrière le port du coffre (`PSP_SECRET_STORE`) ; dépendance épinglée (`@aws-sdk/client-secrets-manager` 3.1172.0, `docs/08-pile-logicielle.md`). Les secrets applicatifs listés ci-dessus restent à la 12b.

### 2.5 S3 Object Lock (compte distinct)

- **Sert à** : copier chaque scellement du journal (`ledger_seal`) hors de la base, en écriture unique (mode
  conformité), sous un compte AWS distinct de celui de la base (SPEC § 13.7).
- **Aujourd'hui** : port `SealExternalCopy` ; faux `sealing/fake-seal-copy.ts`, refusé en production ; le travailleur
  de scellement recopie les scellements manquants (`sealing/audit-seal.worker.ts`).
- **Comment** : bucket avec Object Lock activé à la création ; un rôle qui peut seulement écrire ; adaptateur S3
  derrière le port, **mission 12b-1 (27/11/2026) : écrit (`S3SealCopy`, `apps/api/src/sealing/s3-seal-copy.ts`), état « conforme à la documentation, à essayer »** : écriture en mode conformité (COMPLIANCE), rétention de 10 ans réglable (`SEAL_COPY_RETENTION_DAYS`, 3 650 par défaut), jamais d'écrasement (`If-None-Match: *` ; un 412 relit l'objet et compare l'empreinte) ; **à poser par le porteur** : `SEAL_COPY_BUCKET` (compartiment créé avec Object Lock, compte distinct), `AWS_REGION`, `SEAL_COPY=real` (absent en production = `real`), rôle d'écriture sans `s3:DeleteObject` ni `s3:BypassGovernanceRetention` ; **essai** : `npm run essai -w @cashless/api -- seal-copy [--retention-days N]` (l'objet de test reste verrouillé pour la rétention choisie : irrévocable, OP-N210) ; **levée de la garde (D6)** : `'seal-copy'` dans `PRODUCTION_ENABLED_SERVICES`.

### 2.6 Observabilité (CloudWatch, OpenTelemetry)

- **Comment** : `pino` / `nestjs-pino` puis export vers CloudWatch ; OpenTelemetry à fixer à l'introduction
  (`docs/08-pile-logicielle.md` § 1). Aucun secret ni donnée personnelle dans les journaux.

### 2.7 à 2.10 Prestataires de paiement (Wave, Orange Money, PayDunya, Stripe)

**Mission 12b-1 (27/11/2026) : état « adaptateur conforme à la documentation, à essayer » pour Wave, PayDunya et Stripe** (adaptateurs écrits ; aucun essai réel n'a eu lieu). Orange Money : documentation non publique (portail Sonatel par compte), hors périmètre jusqu'à ce que le porteur la fournisse (« 12b »). Chaque adaptateur reste refusé en production jusqu'à un essai réel réussi, puis levé service par service par une PR relue qui ajoute le service à la liste du code (`external-services/production-enabled.ts`, vide) avec son compte rendu `docs/essais/<service>.json`. **Rien d'autre à coder** : le porteur pose les identifiants dans le coffre (forme du secret : § 2.4) et déclare l'adresse de notification.

| Service | À poser (identifiants et clés, jamais dans le dépôt) | Particularité | Essai |
|---|---|---|---|
| Wave | clé d'API (`api_key`, `wave_sn_prod_…`), secret de webhook (`notification`, `wave_sn_WHS_…`), facultatif secret de signature des requêtes (`request_signing_secret`) ; adresses de retour par défaut `WAVE_DEFAULT_SUCCESS_URL` et `WAVE_DEFAULT_ERROR_URL` (https) ; déclarer chez Wave l'URL `https://<api>/v1/webhooks/wave/<psp_config_id>` | notification signée (`Wave-Signature`, `t=…,v1=…`, HMAC de `t` + corps sans séparateur, ±300 s) ; aucune clé d'idempotence : reprise par recherche (OP-N204) | `-- psp.wave` |
| PayDunya | clé maître (`master_key`, rangée aussi comme `notification`), clé privée (`private_key`), jeton (`token`) ; URL de notification transmise à chaque facture (rien à déclarer) ; bac à sable : `--sandbox` à l'essai (base bac à sable si `PAYDUNYA_API_BASE` n'est pas posée) | notification = signal (D2, OP-N199) : crédit seulement après relecture authentifiée ; carte sans preuve 3-D Secure : reçue, non créditée (D7, OP-N200) ; ni relevé ni annulation documentés (OP-N201) | `-- psp.paydunya` |
| Stripe | clé secrète (`secret_key`, `sk_…`), secret de webhook (`notification`, `whsec_…`) ; déclarer `https://<api>/v1/webhooks/stripe/<psp_config_id>` pour `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` et `charge.dispute.created` | éligibilité d'un marchand établi au Sénégal et devise XOF sans décimale à vérifier par le porteur (D4, OP-N206) ; seul `authenticated` vaut un succès 3-D Secure | `-- psp.stripe` |

Commande d'essai : `npm run essai -w @cashless/api -- <service>` (hors production ; refus si `NODE_ENV=production`). Pour un PSP : `--secret-ref <référence du coffre>` **ou** `--credentials <fichier JSON local>` (l'un des deux), et facultativement `--return-url`, `--notification-url`, `--sandbox` (PayDunya). Aucun paiement n'est conclu : la session créée est relue puis expirée. Réglages communs (aucun secret) : `PSP_ADAPTERS` (`fake`, `real`), `PSP_HTTP_TIMEOUT_MS` (10 000 par défaut), `WAVE_API_BASE`, `PAYDUNYA_API_BASE`, `STRIPE_API_BASE` (adresses `https` ; `http://127.0.0.1` seulement hors production). Le compte rendu est gardé sous `docs/essais/<service>.json` (forme : `docs/essais/README.md`). Le remboursement d'un paiement non crédité reste hors plateforme (D5, OP-N82).

**Mode démo, un mode par PSP (mission 14n, décision du porteur du 10/12/2026), HORS PRODUCTION seulement.**

- `PSP_ADAPTER_MODES=STRIPE:real,WAVE:fake,ORANGE_MONEY:fake` : mode `fake` ou `real` par fournisseur (`WAVE`, `ORANGE_MONEY`, `PAYDUNYA`, `STRIPE`) ; il l'emporte sur `PSP_ADAPTERS` pour les fournisseurs listés, les autres suivent `PSP_ADAPTERS`. Orange Money n'a pas d'adaptateur réel : `real` le laisse absent (503), jamais remplacé par un faux. **En production : la variable refuse le démarrage** (`loadConfig`, et `createPspAdapters`) ; en production tout est réel, refusé sans essai consigné, comme avant. Tests : `apps/api/test/unit/psp/provider-modes.spec.ts`.
- **Wave et Orange Money n'ont pas de bac à sable utilisable : simulés en démo** (`fake`, références de coffre `demo-wave`, `demo-om`).
- **PayDunya : non utilisé pour cette version (décision du porteur du 10/12/2026).** Pas de bac à sable, pas de logo, pas d'exemple de démo ; l'adaptateur et sa valeur dans le contrat sont conservés, simplement non configurés.
- **Stripe en mode test** : créer un compte Stripe, copier la clé secrète de test `sk_test_…` (tableau de bord, mode test) et le secret de webhook `whsec_…` (écouteur `stripe listen` ou point de terminaison de test). Cartes de test (aucun débit) : `4242 4242 4242 4242` (succès), `4000 0000 0000 9995` (refus, fonds insuffisants), `4000 0025 0000 3155` (3-D Secure exigé) ; date future et CVC quelconques. Montant minimal : 0,50 USD, soit **500 XOF au plus bas** (100 XOF refusé le 10/12/2026) ; l'application impose la même borne : **recharge minimale par carte de 500 XOF** (`PSP_CARD_MIN_TOPUP_XOF`, défaut 500, même règle en production ; refus 422 `VALIDATION_FAILED` avant tout appel au PSP) ; l'essai (`psp-trial.ts`) crée donc une session de 500 XOF pour Stripe (100 XOF pour Wave).
- **Coffre « fichier »** (démo locale sans AWS) : `PSP_SECRET_STORE=file` et `PSP_SECRET_FILE_DIR=<dossier absolu hors dépôt>` (par exemple sous `~/.cashless-secrets/`). Un JSON par référence : le fichier `<dossier>/<détenteur>/<nom>.json` répond à la référence `psp/<détenteur>/<nom>`, au format du § 2.4 (par exemple `{ "provider": "STRIPE", "credentials": { "secret_key": "sk_test_…" }, "notification": "whsec_…" }`). Une référence sans fichier retombe sur le faux coffre (références `demo-*` des fournisseurs simulés). Même contrôle du détenteur que le coffre AWS ; aucune valeur lue n'est journalisée ni reprise dans une erreur. **Refusé en production** : `PSP_SECRET_STORE=file` et `PSP_SECRET_FILE_DIR` font échouer `loadConfig`, `createPspSecretStore` refuse, et le coffre est un faux (`isFake`) pour la garde de production. Sur AWS (démo en ligne), les mêmes clés de test vont dans Secrets Manager (§ 2.4), sans ce coffre.
- Exemple de démonstration : `PSP_ADAPTER_MODES=STRIPE:real,WAVE:fake,ORANGE_MONEY:fake PSP_SECRET_STORE=file PSP_SECRET_FILE_DIR=$HOME/.cashless-secrets/psp-demo`, la configuration PSP de la carte pointant vers `psp/<détenteur>/stripe-test`. Aucun paiement réel.

- **À faire (porteur, action 11, ADR-70)** : ouvrir un compte **Wave Business** et un compte **marchand Orange
  Money** (accès de test et documentation des API ; Orange Money prend plusieurs semaines) ; obtenir les accès de test
  **PayDunya** et **Stripe** ; vérifier pour Stripe l'ouverture de compte et le versement en XOF pour un marchand
  établi au Sénégal. Avant d'activer un PSP pour un organisateur : agrément BCEAO pour un acteur local (SPEC § 11.1).
- **Titulaire** : le **détenteur des fonds** de l'événement, pas la plateforme ; ses identifiants vont dans Secrets
  Manager sous son nom.
- **Comment** : un adaptateur par PSP derrière l'interface commune (`PspAdapter` : initier un paiement, vérifier une notification
  selon le mécanisme du fournisseur, interroger un statut, annuler, lire un relevé). Webhooks entrants vérifiés par signature avant tout traitement,
  stockés bruts, traités de façon idempotente ; carte : 3-D Secure obligatoire (ADR-77). Configuration par organisateur
  (`psp_configuration`, `event_psp_selection`). Mission 12b-1 pour Wave, PayDunya et Stripe (adaptateurs écrits, OP-N81 levé
  côté code) ; mission 12b pour Orange Money et le remboursement des paiements non crédités (OP-N82). Tant qu'aucun
  service n'est essayé et listé : **aucune recharge en ligne en production**.
- **À transmettre à l'équipe** : seulement l'existence des accès de test ; les identifiants eux-mêmes sont posés
  directement dans Secrets Manager par le porteur.

### 2.11 à 2.13 Codes à usage unique (SMS principal, SMS de repli, WhatsApp) ; WhatsApp réel : mission W (`whatsapp`)

- **À faire (porteur, action 10, ADR-66)** : demander les devis d'un **SMS principal local** couvrant Orange, Free et
  Expresso, d'un **SMS de repli international** et d'un **fournisseur WhatsApp agréé Meta** ; lancer la validation du
  **nom d'expéditeur SMS** (RCCM, 5 à 10 jours) et du **modèle de message WhatsApp**.
- **Comment** : port `OtpSender`, chaîne WhatsApp, puis SMS principal (bascule à 10 s, `otp_whatsapp_timeout_seconds`),
  puis SMS de repli ; attentes réglables `OTP_WHATSAPP_TIMEOUT_MS` (10 s par défaut) et `OTP_SMS_PRIMARY_TIMEOUT_MS`
  (20 s par défaut), code gardé 35 s au plus (ADR-225) ; limites `429 OTP_RATE_LIMITED`, `CUSTOMER_OTP_IP_HOURLY_MAX`.
  Routes `/customer-auth/*` **livrées** par la mission 10a (dans `main` le 23/11/2026) avec de faux fournisseurs
  (`customer-auth/otp-providers.ts`), refusés en production ; fournisseurs réels en mission 12b.

#### 2.13 WhatsApp : API Cloud de Meta (mission W, décision du porteur du 10/12/2026)

**WhatsApp est choisi** (compte développeur Meta du porteur), **un compte unique pour toute la plateforme**, pour deux usages :
les codes du festivalier (place WhatsApp de la chaîne, modèle d'**authentification**) et les notifications COM-08 (canal
`WHATSAPP` du `notifier`, modèle « utility »). Les SMS (principal, repli, SMS du partenaire PLT-09) restent **factices** :
**OP-N313 n'est pas levé** (OP-N320).

| Variable | Rôle | Particularité |
|---|---|---|
| `WHATSAPP` | `fake` ou `real` | absent : `fake` hors production, `real` en production ; `fake` posé en production : démarrage refusé |
| `WHATSAPP_ACCESS_TOKEN` | jeton d'utilisateur système (`whatsapp_business_messaging`, `whatsapp_business_management`) | secret ; jamais journalisé ni renvoyé (OP-N317) |
| `WHATSAPP_PHONE_NUMBER_ID` | identifiant du numéro d'envoi | numérique |
| `WHATSAPP_WABA_ID`, `WHATSAPP_APP_ID` | compte WhatsApp Business ; app Meta | facultatifs : essai seulement (modèles ; `debug_token`) |
| `WHATSAPP_API_VERSION` | version de la Graph API | défaut épinglé `v20.0` (forme `vNN.N`) ; la documentation lue le 10/12/2026 cite `v27.0` : à confirmer à l'essai |
| `WHATSAPP_API_BASE` | adresse de base | défaut `https://graph.facebook.com` ; https seulement, `http://127.0.0.1` ou `localhost` hors production (essais) |
| `WHATSAPP_APP_SECRET` | secret de l'app : signe les webhooks | secret ; sans lui le webhook répond `404` |
| `WHATSAPP_VERIFY_TOKEN` | jeton de vérification de l'abonnement (GET) | secret |
| `WHATSAPP_OTP_TEMPLATE_NAME`, `WHATSAPP_OTP_TEMPLATE_LANG` | modèle du code | langue `fr` par défaut ; **nom exigé** pour le réel (démarrage refusé sinon) |
| `WHATSAPP_NOTIFY_TEMPLATE_NAME`, `WHATSAPP_NOTIFY_TEMPLATE_LANG` | modèle des notifications | sans nom : livraisons `SKIPPED` (`NOT_CONFIGURED`) |
| `WHATSAPP_CORRECTION_TEMPLATE_NAME`, `WHATSAPP_CORRECTION_TEMPLATE_LANG` | modèle « correction d'une recharge en espèces » (mission RE) | langue `fr` par défaut ; sans nom : SMS à la place |
| `WHATSAPP_HTTP_TIMEOUT_MS` | délai d'un appel sortant | 1 000 à 15 000, défaut 5 000 |

- **Envoi** : `POST <base>/<version>/<PHONE_NUMBER_ID>/messages`, `Authorization: Bearer`. Code : modèle d'authentification
  (composant `body` avec le code, composant `button` `sub_type: url` d'`index: "0"` avec le même code ; 15 caractères au plus).
  Un seul nouvel essai (réseau coupé, 429, 5xx), jamais après un délai dépassé (le message a pu partir). Réponse `131026`
  (pas de WhatsApp) : bascule immédiate au SMS principal ; autre refus : `accepted: false` ; `deliveryRef` = `messages[0].id`.
  Aucun numéro ni code ni texte de Meta dans les journaux, seulement le code d'erreur.
- **Webhook à déclarer chez Meta** : `https://<hôte public de l'API>/v1/webhooks/whatsapp`, jeton de vérification =
  `WHATSAPP_VERIFY_TOKEN`, champ abonné `messages`. Le POST doit porter `X-Hub-Signature-256` (secret de l'app) : sinon `401`
  sans lecture du corps. `delivered` et `read` arrêtent la bascule SMS du code ; `failed` est consigné par son code d'erreur.
  **Plusieurs processus** : la chaîne garde son état en mémoire (ADR-229) ; un accusé reçu par un autre processus n'arrête pas
  la minuterie : la bascule SMS à 10 s se fait quand même (OP-N316). Les corps reçus sont conservés 30 jours (OP-N319).
- **Modèles à faire approuver par Meta** (le texte exact dépend de la catégorie ; le code est ≤ 15 caractères) :
  1. `cashless_code` (catégorie **Authentication**, langue `fr`) : corps imposé par Meta (« *<code> est votre code de
     vérification.* »), bouton « Copier le code » ; validité 10 minutes par défaut.
  2. `cashless_rappel` (catégorie **Utility**, langue `fr`), variables **nommées** `kind_label`, `event_name`, `step_label` :
     « *Cashless : {{kind_label}}. L'événement « {{event_name}} » attend {{step_label}}. Ouvrez le back-office pour poursuivre.* »
     Aucune autre donnée (ni prénom, ni festivalier). Les noms ci-dessus sont les défauts proposés, à poser dans les variables.
- **Essai** : `npm run essai -w @cashless/api -- whatsapp` : **sans envoi** (état du numéro, validité du jeton par
  `debug_token`, existence et approbation des modèles si `WHATSAPP_WABA_ID` est posé). `--send-to +221…` envoie **un** code
  (avertissement « message facturé » ; destinataire à déclarer chez Meta tant que le numéro est un numéro de test, OP-N318).
  Compte rendu JSON sans secret, jeton, numéro ni identifiant.
- **Levée de la garde de production** : réglages posés, essai réussi (`docs/essais/whatsapp.json`), puis `whatsapp` ajouté à
  `PRODUCTION_ENABLED_SERVICES` par une PR relue par une personne (§ 5). Tant que ce n'est pas fait, le réel et le faux sont
  refusés en production (règle 2).
- **Écart de sécurité** : aucun codé ; limites OP-N316 à OP-N320 (ADR-342).


### 2.14 Serveur d'identité OIDC

- **Sert à** : connexion des personnes (back-office, app festivalier pour les jetons), authentification renforcée et
  jeton d'approbation de la seconde personne (SPEC § 3.2, § 10.3).
- **À faire (porteur)** : choisir le fournisseur (géré ou hébergé), l'ouvrir dans la région retenue.
- **Comment** : l'API vérifie les jetons (bibliothèque `jose`) avec `OIDC_ISSUER`, `OIDC_JWKS_URI`, `OIDC_AUDIENCE`,
  `OIDC_APPROVAL_AUDIENCE`. Aujourd'hui, seul un faux serveur existe dans les tests (`apps/api/test/support/fake-idp.ts`).
  Mission 12b (OP-N56 : preuve de la personne qui décide une approbation ; OP-N171 : créer une personne exige
  aujourd'hui son `issuer` et son `subject`, le serveur retenu doit permettre un parcours d'invitation). Le back-office
  lit le profil et les rôles de la personne connectée par `GET /staff/me` (mission 11b).
- **Création des comptes du personnel (`identity.keycloak-admin`, ADR-346, 11/12/2026)** : `createStaffAccount` crée le
  compte Keycloak (mot de passe provisoire, `UPDATE_PASSWORD` exigé) par l'API d'administration REST, avec un compte de
  service `client_credentials` réduit au rôle `manage-users` de `realm-management`. Variables : `IDENTITY_ADMIN`
  (`fake` hors production par défaut ; `fake` refusé en production), `IDENTITY_ADMIN_CLIENT_ID`,
  `IDENTITY_ADMIN_CLIENT_SECRET` (secret, jamais journalisé), `IDENTITY_ADMIN_BASE` (facultatif : remplace l'adresse
  tirée de `OIDC_ISSUER`, https hors machine locale), `IDENTITY_ADMIN_HTTP_TIMEOUT_MS` (1 000 à 15 000, défaut 5 000).
  Royaume tiré de `OIDC_ISSUER` (`<base>/realms/<royaume>`). Hors `PRODUCTION_ENABLED_SERVICES` : le réel est refusé au
  démarrage en production tant qu'un essai n'est pas consigné (aucun essai livré, OP-N322). Montage de démo :
  `tools/keycloak/README.md`.

### 2.15 NXP (signature d'originalité des puces)

- **À faire (porteur, action 1)** : validation de la puce sur de vrais bracelets (demi-journée) ; fournir la **clé
  publique NXP** et des **signatures réelles** pour les vecteurs de test ; demander au fournisseur de bracelets le
  surcoût d'un QR différent par bracelet (action 4).
- **Comment** : le poste lit `READ_SIG` à chaque passage et vérifie la signature (clé NXP embarquée) ; vérification
  serveur à la personnalisation en mission 12b (OP-N46).

### 2.16 Attestation Android (Google)

- **Comment** : aucun compte ; configuration `ANDROID_ATTESTATION_ROOTS` (racines Google publiées),
  `ANDROID_APP_PACKAGE`, `ANDROID_APP_SIGNING_DIGESTS` (empreinte du certificat de signature de l'app terminal). Limite
  acceptée : OP-N67 (ADR-110). Play Integrity : décision en recette. **12b-1** : comparé à la documentation de Google
  (`docs/passation-12b-1/attestations-comparaison.md`) ; exception limitée aux certificats d'usine expirés sous la racine
  `f92009e853b6b045` (OP-N202, ADR-239) ; à poser : les **deux** racines Google publiées dans `ANDROID_ATTESTATION_ROOTS`.

### 2.17 Apple App Attest

- **À faire (porteur)** : compte développeur Apple (identifiant d'équipe et identifiant d'app).
- **Comment** : `IOS_TEAM_ID`, `IOS_BUNDLE_ID`, `IOS_APP_ATTEST_ROOT`. Limite acceptée : OP-N64 (ADR-106), réexaminée
  par la mission 12. **12b-1** : comparé à la documentation d'Apple ; les extensions `apple_validation_category_01` et
  `apple_bundle_version_01` ne sont pas contrôlées, contrôle en mission 12 avec un vecteur réel (OP-N203, ADR-239).

### 2.18 Matériel de clés de la passerelle

- **Sert à** : garder les clés du mini-PC de la passerelle sans jamais pouvoir les exporter (R-27), et les détruire à
  la révocation (OP-N106).
- **Aujourd'hui** : port `HARDWARE_KEYSTORE` ; le faux garde les clés en mémoire ; `HARDWARE_KEYSTORE=hardware` refuse
  de démarrer faute d'adaptateur (WP16 de la mission 8). La passerelle ne peut donc pas tourner en production tant que
  l'adaptateur n'existe pas.
- **À faire (porteur)** : choisir le matériel (puce TPM du mini-PC ou clé matérielle) ; mission de l'adaptateur **à
  fixer** (proposée : 12b).

### 2.19 Banque du détenteur des fonds

- **Sert à** : recevoir les versements (organisateur, commerçants, partenaire, plateforme) et fournir les relevés
  rapprochés avec le grand livre (SPEC § 12.1, mission 9b).
- **Aujourd'hui** : aucun lien direct avec la banque. Les relevés s'importent en CSV (`importAccountStatement`) puis se
  rapprochent (`matchStatementLine`) ; un lot de versements validé à deux est payé par virement hors du système, puis
  confirmé (`confirmPayout`). Les IBAN des bénéficiaires sont chiffrés (trousseau `IBAN_KEYRING`, § 2.4).
- **À faire (porteur)** : banque retenue par détenteur des fonds ; un **exemple réel de relevé exporté** (format, séparateur,
  colonnes) pour caler l'import ; procédure de virement et délai de valeur.

### 2.20 à 2.22 Outils de développement

- **GitHub** : dépôt et intégration continue (`ledger-tests.yml`) ; aucune clé de service en clair dans les workflows.
- **jsDelivr** : Swagger UI 5.34.0, version épinglée avec intégrité SRI, page `/docs` absente en production (ADR-153).
- **ngrok** : `demarrer-local.sh` (archive « API ») expose l'API locale de test sur Internet. Elle tourne avec des
  faux et des valeurs de test publiques : URL limitée à l'équipe qui intègre ; jamais pour des données réelles.
  Jeton personnel du porteur (`ngrok config add-authtoken …`), jamais dans le dépôt.

### 2.23 Serveur SMTP du partenaire (`mail.smtp`, mission 14f)

Le partenaire règle son compte d'envoi (OPE-11) : adresse, nom affiché, serveur, port (25, 465, 587 ou 2525), identifiant et
mot de passe. L'API ne s'en sert que pour l'e-mail d'essai (`sendOperatorTestEmail`, vers l'adresse de la personne connectée).

| Réglage | Rôle | Particularité |
|---|---|---|
| `SMTP_KEYRING` | anneau de clés (`kid:base64(32 octets)[,…]`) qui scelle le mot de passe SMTP en base (AES-256-GCM, AAD par partenaire) | **obligatoire en production**, démarrage refusé sans anneau valide ni avec une clé de test ; aucun droit KMS (écart accepté, OP-N271, ADR-322) ; à lever par la mission d'hébergement |
| `SMTP_ACTIVE_KID` | `kid` de l'anneau qui scelle les nouveaux mots de passe | doit désigner un `kid` de l'anneau |
| `MAIL_SMTP_REAL` | `1` : adaptateur réel (`nodemailer`) au lieu du faux | **hors production seulement** ; en production, `mail.smtp` n'est admis que s'il figure dans `PRODUCTION_ENABLED_SERVICES` (liste vide aujourd'hui) |

- **Essai réel (porteur, OP-N279)** : poser un anneau, régler un compte d'envoi vers un serveur de test, lancer l'e-mail
  d'essai avec `MAIL_SMTP_REAL=1`, garder le compte rendu sous `docs/essais/mail.smtp.json`, puis une PR relue par une
  personne qui ajoute `mail.smtp` à `PRODUCTION_ENABLED_SERVICES` (et met à jour `production-enabled.spec.ts`).
- **Garde anti-SSRF** : l'hôte est résolu, la connexion se fait à l'adresse admise (nom gardé pour SNI) ; adresses privées,
  de bouclage, lien local, CGNAT, multidiffusion, ULA refusées. Reste ouvert : SIIT, `64:ff9b:1::/48`, `fec0::/10` (OP-N278).
- **Limite d'essais** : 5 par 10 minutes et par partenaire, en mémoire du processus (OP-N275).
- **Réauthentification** : `setOperatorEmailSettings` et `sendOperatorTestEmail` exigent un jeton d'accès avec `auth_time`
  de moins de 300 s (`401 REAUTH_REQUIRED` sinon, ADR-321) ; vérification réelle avec le Keycloak de démo : OP-N285.

**Modèle à faire accepter par Meta (mission RE, ADR-475)**, catégorie « utility », nom à reporter dans
`WHATSAPP_CORRECTION_TEMPLATE_NAME`, trois paramètres nommés `event_name`, `old_amount`, `outcome`. Texte proposé (français,
seule langue tant qu'OP-N455 est ouvert) :

> « À {{event_name}}, votre recharge en espèces de {{old_amount}} a été {{outcome}}. »

`outcome` vaut « annulée » ou « corrigée à 10 000 FCFA ». Ni solde, ni nom, ni lien, ni numéro. Aucun envoi réel à ce jour.

### 2.24 Processus d'envoi `notifier` et SMS du partenaire (`sms.operator`, mission 14m)

Le processus `notifier` envoie les rappels de clôture et les escalades par e-mail (réglages SMTP du partenaire, § 2.23) et par
SMS (compte SMS réglé par la plateforme, PLT-09). Contenu minimal, sans donnée de festivalier.

| Réglage | Rôle | Particularité |
|---|---|---|
| `CASHLESS_NOTIFIER_PASSWORD` | mot de passe du rôle de base `cashless_notifier`, posé par `migrate` | **obligatoire en production** : `migrate` refusé sans lui |
| `DATABASE_URL_NOTIFIER` | chaîne de connexion du processus `notifier` (jamais celle de l'API ni de la plateforme) | **obligatoire en production** ; défaut local hors production |
| `NOTIFIER_BACKOFFICE_URL` | adresse du back-office, base du lien des messages (`<url>/<langue>/notifications`) | https seulement ; http local hors production ; sans identifiant |
| `CASHIER_CODE_HMAC_KEY` | clé de l'empreinte du code d'activation du caissier (HMAC-SHA256 sur `<user_id>:<code>`) | **obligatoire en production**, 32 octets au moins, distincte de la clé de test et des autres secrets HMAC ; lue par l'API (`cashier-code.ts`) |
| `SMTP_KEYRING`, `SMTP_ACTIVE_KID` | scellent aussi le secret SMS (AAD distincte, ADR-336) ; anneau copié dans le `notifier` (ADR-335) | écart accepté, OP-N305 et OP-N306 ; à lever par la mission d'hébergement |

- **Aucun adaptateur SMS réel (OP-N313, bloque la production)** : seul le faux existe ; en production, tout processus qui charge
  `SmsModule` (le `notifier` et l'API publique) refuse de démarrer tant que `sms.operator` n'a pas d'essai consigné dans
  `docs/essais/` et ne figure pas dans `PRODUCTION_ENABLED_SERVICES`. Le fournisseur reste à choisir (porteur).
- **Livraison « au moins une fois »** (OP-N312), 5 tentatives, langue `fr` seule, lien vers l'écran des notifications (OP-N315).

### 2.25 Alertes sur le téléphone : Firebase Cloud Messaging (`push.fcm`, mission RE, ADR-476)

Alerte au texte général (ni montant, ni événement, ni nom) après la correction ou l'annulation d'une recharge ; la liste dans
l'application fait foi et marche sans elle. API HTTP v1 (`fcm.googleapis.com`), jeton d'accès du compte de service
(`oauth2.googleapis.com`) ; les iPhone passent par Firebase, qui exige la clé APNs d'Apple dans le projet.

| Variable | Rôle | Particularité |
|---|---|---|
| `FCM_PROJECT_ID` | identifiant du projet Firebase | les trois variables, ou aucune (démarrage refusé sinon) |
| `FCM_CLIENT_EMAIL` | adresse du compte de service | rôle limité à l'envoi (Firebase Cloud Messaging) |
| `FCM_PRIVATE_KEY` | clé privée PEM du compte de service | secret ; `\n` littéraux admis ; jamais dans le dépôt ni un journal ; lue par le `notifier` seul |

Sans clés, en production, l'envoi est éteint (alertes écartées, `NOT_CONFIGURED`) ; hors production, faux. Avec des clés, la
production refuse de démarrer tant que `push.fcm` n'a pas d'essai consigné et ne figure pas dans
`PRODUCTION_ENABLED_SERVICES`. **À faire (porteur, OP-N457)** : comptes Firebase et Apple, clé APNs, essai réel (commande
d'essai à écrire), avis du juriste sur la transmission du jeton et du texte à un tiers.

## 3. Intervenants externes (pas des services techniques, mais bloquants)

| Action | Qui | Échéance | Débloque |
|---|---|---|---|
| 6, 7 | Auditeur de sécurité : revue de conception, puis test d'intrusion | Choix maintenant ; intrusion avant le premier pilote | Mise en production (ADR-44) |
| 8 | Juriste (droit bancaire UEMOA) : régime, plafonds, pièces KYC, conservation, localisation | Choix maintenant ; réponse écrite avant le premier événement réel | Région (OP-N11), plafonds, OP-N12, OP-N108 |
| 9 | Expert-comptable SYSCOHADA | Maintenant ; réponse avant la production | OP-N3 (casse, taxes, caution) |
| 1, 2, 4 | Fournisseur de bracelets, campagne de mesure des téléphones | Avant le code de l'app terminal | Lecture NFC, liste des modèles et de leur niveau (saisie par l'administrateur plateforme, mission 11b) |

## 4. Ordre conseillé

1. **Maintenant** : Orange Money et Wave (délais longs), devis OTP et nom d'expéditeur SMS, choix de l'auditeur et du
   juriste, questions à l'expert-comptable.
2. **Puis** : mesure de latence, confirmation de la région, compte AWS (et second compte pour le scellement), compte
   développeur Apple, choix du serveur d'identité (avec invitation du personnel) et du matériel de clés de la
   passerelle, banque et exemple de relevé de chaque détenteur des fonds.
3. **Mission 12b-1 (adaptateurs écrits le 27/11/2026)** : adaptateurs conformes de Wave, PayDunya, Stripe, Secrets Manager, KMS et S3, **à essayer par le porteur** (§ 5) ; puis, hors de cette mission, les fournisseurs non décidés (Orange Money, SMS, WhatsApp, OIDC, matériel de la passerelle, banque : « 12b »). Chaque adaptateur réel est essayé contre le bac à sable du service, puis la garde
   de production est levée service par service.

## 5. Passer un service de la 12b-1 ou de la 12b-2 en production (porteur, FR-015)

Pour chacun des huit services (`psp.wave`, `psp.paydunya`, `psp.stripe`, `psp.secrets`, `kms`,
`seal-copy` pour la 12b-1 ; `device-ca`, `device-token-signer` pour la 12b-2), il ne reste que des
identifiants, des clés et des références : aucune étape de code. Les deux services de la 12b-2 se
lèvent **séparément** ; leur procédure complète est au § 2.3 (créer les clés par la commande
`device-keys`, droits IAM, réglages, essai, levée, rotation).

1. **Poser** les identifiants et les clés (§ 2.3 à 2.10) dans AWS Secrets Manager (PSP) ou le compte AWS (KMS, S3), un rôle
   IAM par processus.
2. **Essayer**, hors production : `npm run essai -w @cashless/api -- <service> …` (arguments : § 2.7 à 2.10, § 2.4, § 2.5).
   Garder le compte rendu sous `docs/essais/<service>.json`.
3. **Confirmer** les points « à confirmer à l'essai » du service (OP-N206) : les lever, ou les consigner dans
   `docs/POINTS_OUVERTS.md`.
4. **Autoriser** : une PR qui ajoute le service à `PRODUCTION_ENABLED_SERVICES`, avec le compte rendu, relue par une
   personne (D6) ; mettre à jour `production-enabled.spec.ts` dans la même PR.
5. **Déployer** : en production, un réglage absent vaut `real` ; `fake` est refusé. Un PSP ou le coffre non autorisés restent
   indisponibles (503 aux recharges, 404 aux notifications) ; le service de clés et la copie des scellements non autorisés
   refusent de démarrer.

Orange Money, SMS, WhatsApp, OIDC, matériel de la passerelle et banque ne figurent pas à cette liste : leurs faux restent
tels quels (D1, SC-004).
