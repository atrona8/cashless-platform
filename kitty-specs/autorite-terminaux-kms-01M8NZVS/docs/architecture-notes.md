# Notes d'architecture : mission autorite-terminaux-kms-01M8NZVS

> État : **plan du 30/11/2026, non implémenté**. Aucun conteneur nouveau ; aucun diagramme dans ce fichier (routage : prose et tableau seuls). **Aucun essai réel ; `PRODUCTION_ENABLED_SERVICES` reste vide.**

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **API centrale** (NestJS, TypeScript, `apps/api` seulement) :
  - nouveau module `device-keys/` (`device-signing-keys.ts`, `device-keys.module.ts`, `key-check.ts`, `ecdsa-der.ts`, `public-keys.ts`) : seul point par lequel le processus public atteint KMS, par un signataire lié aux seules références de clés configurées ;
  - `device-ca/kms-device-ca.ts` (adaptateur réel de `DeviceCaPort`) et `device-tokens/kms-token-signer.ts` (adaptateur réel de `TokenSignerPort`), `device-tokens/token-verifier.ts` (vérificateur seul, pour `tag-keys`) ;
  - modifiés : ports, modules, `enrollment.service.ts` et renouvellement (indisponibilité des clés : `503`), `config.ts`, `processes/bootstrap.ts` (faisceau d'autorités), `external-services/services.ts` (`device-ca`, `device-token-signer`), `trial/device-keys-trial.ts` (deux essais), `cli/device-keys.ts` (création des clés).
- **KMS** : l'adaptateur `AwsKms` et les ports `SignPort` et `KeyAdminPort` de la mission 12b-1 sont réutilisés ; le processus public reçoit `kms:Sign` et `kms:GetPublicKey` sur les seules clés de la mission (écart C-006).
- **Base** : aucune migration, rien de persisté ; clés publiques dans des fichiers de configuration, références de clés dans l'environnement.
- **Contrat** (`openapi.yaml`, `contract-baseline.json`) : un seul ajout rétrocompatible (D5), réponse `503 SERVICE_UNAVAILABLE` sur `enrollDevice` et `refreshDeviceToken`.
- **Dépendances** : aucune ajoutée (`@aws-sdk/client-kms`, `jose`, `@peculiar/x509` déjà épinglées par la 12b-1).

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| D1 : autorité auto-signée, clé P-256 dans KMS ; révocation inchangée (statut et empreinte en base) | Coût ; aucune clé hors KMS | AWS Private CA (écarté, coût) |
| D2 : rotation par recouvrement, une seule clé active par usage, clés retirées acceptées jusqu'à l'échéance de leurs certificats ou jetons | Aucun terminal coupé | Rotation sèche avec réenrôlement du parc |
| D3 : le processus public détient le droit de signer, limité aux deux clés (écart C-006) ; deux barrières : code (`device-keys/`, `SIGN_PORT` non résolvable) et IAM par ARN | Pas de processus de signature dédié | Processus de signature dédié (écarté par le porteur) ; `KmsModule.forCapabilities(['sign'])` dans le public (trop large) |
| D4 : démarrage dégradé si KMS est injoignable (`503` et alarme), refus de démarrer si clé absente, désactivée, d'un autre type ou discordante | Une panne passagère n'empêche pas le démarrage, une erreur de réglage se voit au démarrage | Refuser le démarrage à toute panne |
| D5 : ajout rétrocompatible de `503 SERVICE_UNAVAILABLE` à `enrollDevice` et `refreshDeviceToken` | Dire au terminal de réessayer ; l'app terminal est prévenue | Réutiliser un code existant sans le déclarer |
| Une seule fonction d'émission de certificat, seule l'étape de signature est abstraite (`TBSCertificate` construit avec `@peculiar/asn1-x509`) | Aucune règle d'émission changée ; test d'équivalence faux/réel | Mandataire du fournisseur `webcrypto` global (portée trop large) |
| Jeton assemblé à la main, signé `RAW` / `ECDSA_SHA_256`, DER converti en `r\|\|s`, vérifié localement avant remise | Réponse malformée de KMS jamais remise | `MessageType: DIGEST`, bibliothèque de conversion |
| Garde : `DEVICE_KEYS=fake\|real`, réel refusé en production tant que le service n'est pas dans `PRODUCTION_ENABLED_SERVICES` ; levée service par service par une PR relue après essai réel | Méthode D6 de la 12b-1 | Réglage d'environnement |

## Écarts de sécurité (règle du porteur du 13/10/2026) prévus par la mission

| Écart | Sens | Consignation prévue |
|---|---|---|
| C-006 : droit de signer détenu par le processus public, borné aux deux clés | affaiblit, borné | point ouvert, ADR, test de borne (`architecture.spec.ts` (b) réécrit, `device-signing-keys.spec.ts`, `public-process-ports.spec.ts`), report PRD et PROMPTS (FR-014) ; consignation par la mission, non faite à ce jour |
| Faux gardé en production | aucun : refusé comme aujourd'hui | `production-guard.spec.ts`, `device-latency.spec.ts` inchangés, deux cas de plus |
| Clé retirée gardée trop longtemps (borne non codée) | limite documentée | `research.md` R-07 (A3) |

À faire relire par une personne (règle 4), à confirmer à la review : `device-keys/` (tout le dossier), `device-ca/kms-device-ca.ts`, `device-tokens/kms-token-signer.ts`, `ecdsa-der.ts`, politique IAM du `quickstart.md`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Détail par mission » et « Décisions d'architecture notables ». Vue C4 inchangée (aucun conteneur nouveau). Contribue aussi à `docs/03-context-diagram.md` (AWS KMS : autorité des terminaux et jetons, à venir) et à `docs/07-api-reference.md` (ajout D5).

## Nécessaire pour cette mission ? Oui : cinq décisions du porteur, écart de sécurité C-006 et fichiers à faire relire à tracer, même sans conteneur nouveau (proposition de l'Agent le 30/11/2026, en attente de confirmation du porteur).
## Complet ? Oui pour le plan : composants, décisions D1 à D5, écarts et relectures listés ; à recaler sur le code à la review (proposition de l'Agent le 30/11/2026, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 30/11/2026, en attente de confirmation du porteur.
