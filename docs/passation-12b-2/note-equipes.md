# Note aux équipes et au porteur : autorité des terminaux et signataire des jetons d'appareil (mission 12b-2)

Version du 30 novembre 2026. Ce document dit ce qui change pour les équipes clientes et ce qu'il
reste à faire au porteur. Le contrat (`packages/contracts/openapi.yaml`) fait foi. Décisions :
ADR-241 ; limites : ADR-242 ; points ouverts : `docs/POINTS_OUVERTS.md` §17. **Aucun service n'est
encore essayé contre AWS et aucun n'est autorisé en production** : tant que `device-ca` et
`device-token-signer` ne sont pas dans `PRODUCTION_ENABLED_SERVICES` (vide), aucun terminal ne peut
être mis en service réel.

## 1. Équipe de l'app terminal (déléguée)

- **Un seul changement de contrat, rétrocompatible (D5).** `enrollDevice` (`POST
  /v1/device-enrollments`) et `refreshDeviceToken` (`POST /v1/device-tokens/refresh`) peuvent
  répondre **`503 SERVICE_UNAVAILABLE`**, avec l'en-tête `Retry-After`, quand les clés de signature
  sont momentanément indisponibles : KMS injoignable ou trop lent (au-delà de 5 s par défaut), ou
  clés en cours de vérification ou en discordance (le serveur répond 503 tant que la vérification
  n'a pas réussi). Les autres réponses, les corps et `x-roles` ne changent pas. La description des
  deux opérations dit déjà quoi représenter (le contrat parle de « jeton de rafraîchissement » pour
  ce que cette note appelle jeton de renouvellement).
- **Conduite à tenir : réessayer, avec un délai croissant** (respecter `Retry-After` comme
  plancher).
  - **À l'enrôlement** : le code d'enrôlement **n'est pas consommé** par un échec de ce type.
    Réessayer avec **le même code d'enrôlement**.
  - **Au renouvellement** : le jeton de renouvellement **n'est pas consommé** non plus, mais **le
    nonce l'est** (consommé dans sa propre transaction, comme pour tout autre échec postérieur).
    Réessayer avec **le même jeton de renouvellement et un nouveau nonce** (`interfaces.md` §6 de la
    mission : en demander un autre).
  - Le texte générique de la réponse commune `ServiceUnavailable` du contrat parle de réessayer avec
    « la **MÊME** clé » (clé d'idempotence). **Cette formulation est imprécise pour ces deux
    opérations** : il n'y a pas de clé d'idempotence à reprendre, c'est le code d'enrôlement ou le
    jeton de renouvellement, avec un nouveau nonce au renouvellement, qu'il faut représenter. Le
    texte du contrat est volontairement resté inchangé (ajout rétrocompatible limité à la réponse
    `503` et à une phrase finale des deux descriptions) ; il n'a pas été réécrit ici.
- **Une erreur interne `500` n'est pas à réessayer en boucle** : elle signale une clé refusée par
  KMS (désactivée ou d'un autre type). Rien ne change pour le terminal, c'est une alerte pour
  l'exploitation.
- **Rien d'autre ne change** : même certificat client (mêmes règles d'émission), mêmes jetons
  d'appareil (ES256, mêmes claims), même durée de vie ; les terminaux déjà enrôlés en test sous
  l'autorité factice ne sont pas migrés (aucun terminal n'est encore enrôlé en production).

## 2. Équipes du back-office et de l'app festivalier

Rien ne change : aucune route nouvelle, aucun code d'erreur nouveau, aucune règle d'accès modifiée.

## 3. Étapes du porteur (`docs/SERVICES-EXTERNES.md` §2.3 et §5 ; `quickstart.md` de la mission)

1. **Créer les clés et le matériel public**, hors production : `npm run device-keys -w @cashless/api
   -- create-ca --out <fichier.pem>` puis `npm run device-keys -w @cashless/api -- create-token-key
   --jwks <fichier.json>`. **Une seule personne lance `create-token-key` à la fois** (deux
   exécutions simultanées peuvent perdre une entrée du JWKS, OP-N215). La commande n'écrit jamais de
   clé privée et refuse de tourner en production.
2. **Poser les droits IAM** : `kms:Sign` et `kms:GetPublicKey` du processus public sur les seuls ARN
   des deux clés (actives et retirées) ; aucun droit de `tag-keys` sur ces clés. À faire relire par
   une personne.
3. **Poser les réglages** : `DEVICE_KEYS=real`, `DEVICE_CA_CERT_FILE`,
   `DEVICE_CA_ACTIVE_CERT_SHA256`, `DEVICE_CA_KEY_REF`, `DEVICE_TOKEN_PUBLIC_KEYS_FILE`,
   `DEVICE_TOKEN_ACTIVE_KID`, `DEVICE_TOKEN_KEY_REF`, `DEVICE_KEYS_KMS_TIMEOUT_MS` (facultatif).
   Aucune clé privée, aucun ARN réel dans le dépôt.
4. **Essayer** : `npm run essai -w @cashless/api -- device-ca` puis `-- device-token-signer`, hors
   production, sur un compte AWS de test. Garder les comptes rendus `docs/essais/device-ca.json` et
   `docs/essais/device-token-signer.json`. Les clés KMS de test restent désactivées, jamais
   supprimées.
5. **Lever la garde** : PR relue par une personne qui ajoute `device-ca` et `device-token-signer` à
   `PRODUCTION_ENABLED_SERVICES` et met à jour `production-enabled.spec.ts`. Puis retirer OP-N73.
6. **Rotation** (quand une clé doit changer) : créer la nouvelle clé, l'ajouter au faisceau ou au
   JWKS et à la politique IAM, la désigner active, redémarrer ; retirer l'ancienne après la durée
   d'un jeton plus la tolérance d'horloge (jetons) ou après l'échéance du dernier certificat signé,
   730 jours au plus (autorité).
7. **Décisions du porteur du 01/12/2026** :
   - **OP-N213 (écart C-006)** : ne bloque pas la production ; réexamen à l'audit de sécurité
     externe (mission 13) ;
   - **OP-N214, OP-N215, OP-N216** : ne bloquent pas, mission 13 (OP-N215 point (2),
     `AccessDenied` et limitation de débit qui dégradent : accepté, test à écrire en mission 13) ;
   - **OP-N217 (clé retirée parce que compromise, sans borne codée)** : **bloque la production**,
     mission 13 ; levée par une borne codée ou par la procédure de retrait (`quickstart.md`,
     « Clé compromise ») testée en recette ;
   - **numérotation** : ADR-241 et ADR-242 gardés ; les ADR de la SPEC 2.0 (PR #31, brouillon) se
     décalent ensuite (ADR-233 à ADR-296 prévus en ADR-243 à ADR-306) ;
   - **restent à décider** : choix de la région (OP-N11, `eu-west-3` provisoire) et politique IAM, avant le premier essai.
8. **Faire relire par une personne** les fichiers listés au §17 de `docs/POINTS_OUVERTS.md` et dans
   `docs/passation-12b-2/preuves.md` (clés, cryptographie, droits).
