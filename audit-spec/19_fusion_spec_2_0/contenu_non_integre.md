# Contenu de la SPEC 2.0 cible absent de SPECIFICATION.md

Date : 21/12/2026. Méthode : comparaison automatique par blocs de texte (paragraphes, lignes de tableau groupées, listes) entre `docs/SPECIFICATION-2.0-CIBLE.md` (1 944 lignes) et `docs/SPECIFICATION.md` (1 651 lignes). Un bloc est « présent » si au moins 80 % de ses suites de quatre mots se retrouvent dans `SPECIFICATION.md`, « partiel » entre 20 et 80 %, « absent » en dessous de 20 %. Les numéros d'ADR, d'OP et les dates sont ignorés (la cible renumérote ses ADR de 233-296 en 243-306). Aucun fichier source n'a été modifié.

**Limites.** C'est une mesure textuelle : un bloc reformulé peut sortir « partiel » ou « absent » alors que l'idée est déjà dans la SPEC ; un bloc « présent » peut cacher un changement de chiffre. Chaque bloc listé doit donc être relu par une personne, ou par l'IA de la phase 3 avec la SPEC ouverte à côté. Le code n'a pas été lu : on ne sait pas ici ce qui est livré.

**Indice indépendant.** Les ADR de la SPEC 2.0 (numérotés 243 à 306) sont cités sur 29 lignes de `SPECIFICATION.md` contre 155 lignes de la cible : la SPEC en vigueur n'a repris qu'une part des décisions de la 2.0.

## Résultat global (43168 mots comparés)

| Statut | Mots | Part |
|---|---|---|
| ABSENT | 7679 | 18 % |
| PARTIEL | 22298 | 52 % |
| PRÉSENT | 13191 | 31 % |

## Par section

| Section de la cible | Mots | Absent | Partiel | Présent |
|---|---|---|---|---|
| (en-tête) | 927 | 151 | 776 | 0 |
| 0. Comment utiliser ce document | 1259 | 201 | 1012 | 46 |
| 1. Périmètre de la V1 | 842 | 105 | 737 | 0 |
| 2. Architecture et organisation du code | 1104 | 447 | 630 | 27 |
| 3. Acteurs, entités et droits | 3286 | 101 | 1198 | 1987 |
| 4. Configuration | 2505 | 635 | 1706 | 164 |
| 5. Grand livre et moteur d'écritures | 7274 | 264 | 5018 | 1992 |
| 6. Portefeuilles | 2480 | 1206 | 764 | 510 |
| 7. Bracelets NFC | 5414 | 624 | 2316 | 2474 |
| 8. Terminaux et encaissement | 2801 | 506 | 2005 | 290 |
| 9. En ligne et hors ligne | 3627 | 135 | 1910 | 1582 |
| 10. API | 847 | 0 | 673 | 174 |
| 11. Argent réel : encaissements, caisses, rapprochements, ve | 2586 | 1674 | 619 | 293 |
| 12. Cycle de l'événement, clôture et contrôles | 3023 | 49 | 1281 | 1693 |
| 13. Sécurité et données personnelles | 1108 | 0 | 153 | 955 |
| 14. Schéma : existant, ajouts et retraits | 2075 | 1581 | 0 | 494 |
| 15. Exigences non fonctionnelles | 471 | 0 | 0 | 471 |
| 16. Critères d'acceptation | 358 | 0 | 358 | 0 |
| 17. Valeurs par défaut | 726 | 0 | 687 | 39 |
| Annexe A — Glossaire | 455 | 0 | 455 | 0 |

## Blocs absents ou partiels, par section

Ligne = ligne du bloc dans la cible. Mots = taille du bloc. Couverture = part retrouvée dans la SPEC.


### (en-tête)

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1 | 114 | 2 % | ABSENT | <!--   SPEC 2.0 — CIBLE, SANS VALEUR NORMATIVE (ADR-307, décision du porteur du 01/12/2026).   La SPEC en vigueur reste docs/SPECIFICATION.m |
| 10 | 37 | 0 % | ABSENT | > **Cible, sans valeur normative (ADR-307).** La SPEC en vigueur est [`SPECIFICATION.md`](SPECIFICATION.md). Ce > document décrit le produit |
| 15 | 137 | 34 % | PARTIEL | / / / /---/---/ / Statut / Normatif. Ce document dit ce que l'agent DOIT implémenter. Il ne contient ni historique ni justification : les ra |
| 23 | 639 | 34 % | PARTIEL | / Version / Date / Changements / /---/---/---/ / 1.0 / Septembre 2026 / Première version normative : grand livre, bracelets, hors ligne, pas |

### 0. Comment utiliser ce document

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 44 | 49 | 37 % | PARTIEL | L'agent DOIT traiter les fichiers normatifs comme faisant partie de la spécification. Ils sont exécutables ou vérifiables automatiquement, e |
| 46 | 701 | 35 % | PARTIEL | / Fichier / Emplacement / Rôle / Statut / /---/---/---/---/ / `schema_grand_livre_cashless.sql` / `packages/ledger-sql/` / Schéma PostgreSQL |
| 71 | 118 | 9 % | ABSENT | 1. Ce document fait foi (ADR-305, décision R1 du 30/11/2026 ; remplace l'ordre de la décision Q4). 2. Puis les tests exécutables (pgTAP, cas |
| 77 | 83 | 5 % | ABSENT | Un fichier des règles 2 et 3 qui contredit ce document est en défaut : il est aligné par une migration, une modification du contrat, du prot |
| 79 | 76 | 26 % | PARTIEL | L'agent qui constate une contradiction NE DOIT PAS choisir en silence. Il DOIT la signaler (issue, commentaire de PR ou question au porteur) |
| 85 | 186 | 30 % | PARTIEL | - **OP-Bn** : bloque le code d'un module. L'agent DOIT coder l'interface (port) et un faux pour les tests, mais NE DOIT PAS coder l'adaptate |

### 1. Périmètre de la V1

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 94 | 107 | 34 % | PARTIEL | Un système de paiement fermé (cashless) pour des événements datés (festivals, concerts ; les lieux permanents sont hors V1, ADR-304). Un fes |
| 96 | 105 | 9 % | ABSENT | Les UV d'un bracelet ne servent que dans le réseau de l'organisateur de l'événement ; celles du portefeuille de l'app, là où le pays le perm |
| 100 | 251 | 34 % | PARTIEL | / Composant / Technologie / Contenu / /---/---/---/ / API centrale / TypeScript, NestJS (Express) ; un seul code, plusieurs processus à droi |
| 113 | 379 | 35 % | PARTIEL | - **Caisses tierces** (cinémas, hôtels, supermarchés équipés) : intentions de paiement, TPE associé (`PAIRED_TPE`), webhooks sortants et SDK |

### 2. Architecture et organisation du code

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 133 | 27 | 12 % | ABSENT | Le dépôt DOIT suivre cette arborescence (npm workspaces). Les dossiers marqués « à créer » sont livrés par les missions qui les introduisent |
| 135 | 191 | 34 % | PARTIEL | ```text /apps/api              NestJS : API publique, API terminaux, moteur d'écritures, synchronisation, tâches,                        et  |
| 162 | 439 | 53 % | PARTIEL | 1. **Point d'écriture unique.** Seule la fonction SQL `post_transaction` écrit dans `journal_transaction`, `posting` et `account_balance`. L |
| 173 | 67 | 0 % | ABSENT | Un seul code, plusieurs processus. Chaque processus a son point d'entrée, ses seuls modules, ses seuls ports de clés et son propre rôle de b |
| 175 | 340 | 7 % | ABSENT | / Processus (point d'entrée) / Rôle de base / Droits sur les clés et secrets / Rôle / /---/---/---/---/ / API publique (`main.ts`) / `cashle |
| 190 | 13 | 0 % | ABSENT | L'aiguillage d'une route vers son processus relève de l'exploitation (OP-N45). |

### 3. Acteurs, entités et droits

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 196 | 34 | 52 % | PARTIEL | ```mermaid flowchart TD   P[Plateforme] --> O1[Prestataire cashless<br/>tenant]   P --> O2[Prestataire cashless<br/>tenant]   O1 --> G1[Orga |
| 209 | 279 | 39 % | PARTIEL | / Entité / Table / Rattachement / Rôle / /---/---/---/---/ / Plateforme / `party` (`PLATFORM`) / Racine / Éditeur du logiciel ; perçoit une  |
| 223 | 28 | 76 % | PARTIEL | Chaque ligne métier DOIT porter `operator_id`. Les conditions d'un commerçant (commission, droit de place `pitch_fee`) sont portées par sa p |
| 225 | 73 | 4 % | ABSENT | **Commerçant interne et externe** (ADR-284). Interne (`INTERNAL`) : recettes à l'organisateur, pas d'administrateur propre ; l'`ORGANIZER_AD |
| 243 | 145 | 79 % | PARTIEL | **Qui attribue quoi** (`grantRole`, `revokeRole`). `PLATFORM_ADMIN` → `OPERATOR_ADMIN` ; `OPERATOR_ADMIN` → `OPERATOR_ADMIN`, `ORGANIZER_ADM |
| 268 | 270 | 38 % | PARTIEL | - versement : validation d'un versement préparé par le système, puis confirmation par une ou deux personnes selon `payout_confirmation_mode` |
| 299 | 442 | 21 % | PARTIEL | / Action / Opération / Rôle exigé (auteur et valideur) / /---/---/---/ / `PAYOUT` / Versement : validation d'un versement préparé par le sys |
| 322 | 28 | 12 % | ABSENT | Le changement de plafond hors ligne suit le même flux : action `OFFLINE_LIMITS_CHANGE` (à ajouter par migration), opérations `setOfflineCeil |

### 4. Configuration

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 328 | 65 | 65 % | PARTIEL | La configuration se résout du plus général au plus précis : **plateforme → prestataire → organisateur → événement → participation du commerç |
| 330 | 81 | 0 % | ABSENT | Un réglage est stocké soit dans une colonne de `event` (bornée aussi par un `CHECK` de la base), soit dans `config_version.settings`. Le **c |
| 332 | 193 | 7 % | ABSENT | - un réglage n'est modifiable que par le rôle qui le règle ; un rôle englobant ne s'y substitue pas (`403 FORBIDDEN`) ; une requête qui mêle |
| 338 | 124 | 30 % | PARTIEL | Le **profil de législation** (`jurisdiction_profile`, par pays, versionné, de niveau plateforme : écrit par le `PLATFORM_ADMIN`, lu par les  |
| 340 | 65 | 74 % | PARTIEL | Chaque transaction DOIT enregistrer la version de configuration qui a servi à la calculer (paramètre `p_config_version` de `post_transaction |
| 344 | 31 | 7 % | ABSENT | « Réglé par » désigne le rôle du catalogue des réglages (§4.1). Les réglages de fonctionnement des terminaux (délais, signal de vie, fenêtre |
| 346 | 1228 | 22 % | PARTIEL | / Paramètre / Niveau (stockage) / Réglé par / Valeurs / Défaut / Effet / /---/---/---/---/---/---/ / `customer_app_mode` / Prestataire (casc |
| 384 | 87 | 4 % | ABSENT | Les montants par défaut sont donnés en XOF ; pour une autre devise, la plateforme fixe le défaut dans le profil de législation. `wallet_scop |
| 388 | 139 | 60 % | PARTIEL | / Contrat (`contract.kind`) / Champs obligatoires / Effet / /---/---/---/ / `PLATFORM_OPERATOR` / `platform_fee_mode` (`IN_POOL` : prélevée  |
| 393 | 44 | 27 % | PARTIEL | Les contrats sont versionnés (`version`, `valid_from`). Un contrat ne se modifie pas, pour aucun rôle de base : on en crée une nouvelle vers |
| 409 | 9 | 0 % | ABSENT | Deux détenteurs d'argent par événement (ADR-292, ADR-294, ADR-302) : |
| 411 | 68 | 18 % | ABSENT | / Argent / Détenteur / Comptes / /---/---/---/ / UV payées ou envoyées depuis le portefeuille de l'app / **Le prestataire**, toujours. L'arg |
| 416 | 41 | 34 % | PARTIEL | / `event.funds_holder` / Détenteur de l'argent du guichet / /---/---/ / `OPERATOR` / Prestataire : les deux détenteurs se confondent, aucune |
| 422 | 97 | 15 % | ABSENT | `event.funds_holder` fait foi ; aucune configuration de la cascade ne la remplace, et elle ne change plus après `DRAFT`. Le modèle comptable |
| 424 | 69 | 8 % | ABSENT | La plateforme n'accède jamais aux comptes Wave ou bancaires des détenteurs (ADR-302). Elle contrôle chaque achat « Autre » contre le relevé  |

### 5. Grand livre et moteur d'écritures

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 430 | 73 | 51 % | PARTIEL | Le système tient un grand livre en partie double par **pool de fonds** : une réserve d'argent réel dans une seule devise, avec la liste de t |
| 432 | 56 | 8 % | ABSENT | Deux sortes de grands livres (`ledger.kind`, ADR-302) : un par **événement** (`EVENT`), et un par prestataire et par devise pour le **portef |
| 434 | 303 | 63 % | PARTIEL | / # / Invariant / Garanti par / /---/---/---/ / G1 / Chaque transaction a au moins deux lignes et la somme de ses lignes signées vaut zéro ( |
| 453 | 127 | 37 % | PARTIEL | Chaque compte est une ligne `account` : `code`, `family`, `purpose`, `owner_party_id`, `wallet_id` (portefeuilles), `participation_id` (comm |
| 455 | 924 | 56 % | PARTIEL | / Code (modèle) / `family` / `purpose` / Titulaire / Granularité / Solde normal / Négatif permis / Chaud / /---/---/---/---/---/---/---/---/ |
| 496 | 116 | 38 % | PARTIEL | `allow_negative` des comptes `PSP` est posé à la création des comptes PSP (migration `0037`). `allow_negative` des comptes `MERCHANT` est po |
| 498 | 62 | 3 % | ABSENT | **Caisse et point de vente.** Dans cette spécification, une **caisse** est toujours un poste du guichet tenu par un caissier (`CASHIER`) ; s |
| 506 | 1723 | 39 % | PARTIEL | / Type / Quand / Débit / Crédit / Règles / /---/---/---/---/---/ / `TOPUP` / Achat d'UV dans l'app festivalier, confirmé par le PSP (ADR-292 |
| 569 | 60 | 72 % | PARTIEL | Exceptions : des fonctions SQL construisent elles-mêmes leurs lignes et appellent `post_transaction`. Elles sont les constructeurs de leurs  |
| 571 | 86 | 36 % | PARTIEL | / Fonction / Type / Clé interne / /---/---/---/ / `take_deposit` / `DEPOSIT_TAKEN` / `deposit:<bracelet>:<n° de rattachement>` / / `refund_d |
| 658 | 122 | 5 % | ABSENT | L'assiette `TOPUP_AMOUNT` d'un événement compte l'argent payé qui y entre (`TOPUP_CASH`, `TOPUP_OTHER`, et les UV venues de l'app : `APP_LOA |
| 660 | 24 | 0 % | ABSENT | Frais d'activation : une seule règle en vigueur par événement, de portée `EVENT`, base `PER_MEDIA`, bénéficiaire `ORG_FFEST` (comportement d |
| 666 | 83 | 42 % | PARTIEL | Chaque refus de la base a un SQLSTATE propre. L'API DOIT traduire le SQLSTATE (jamais le texte du message) en code stable `ProblemCode` (RFC |
| 668 | 1421 | 47 % | PARTIEL | / Situation / SQLSTATE / `ProblemCode` / Effet / /---/---/---/---/ / Même clé, même contenu / aucun / aucun / Renvoie la transaction existan |
| 742 | 102 | 40 % | PARTIEL | L'API DOIT le rejouer par ses propres endpoints ou constructeurs, dans un test d'intégration, et obtenir exactement ces soldes. Le rejouer u |

### 6. Portefeuilles

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 750 | 76 | 52 % | PARTIEL | Un portefeuille de bracelet (`wallet.kind = MEDIA`) a deux comptes : `WALLET_PAID` (crédits payés) et `WALLET_PROMO` (crédits offerts) ; le  |
| 752 | 68 | 2 % | ABSENT | **Causes de blocage** (ADR-134). Un portefeuille bloqué après une contestation carte porte le marqueur `psp_chargeback.wallet_blocked` ; un  |
| 771 | 55 | 75 % | PARTIEL | **Plafonds au guichet** (ADR-302, ADR-304, remplacent ADR-163). Une recharge en espèces ou en « Autre » n'est écrite qu'au central, qui refu |
| 777 | 311 | 79 % | PARTIEL | 1. Le festivalier a un compte avec un numéro de téléphone vérifié. 2. Un agent (`CASHIER` ou `ORGANIZER_ADMIN`) contrôle une pièce d'identit |
| 788 | 71 | 10 % | ABSENT | Un bracelet porte un seul portefeuille, celui d'un événement, dans la devise de son grand livre (ADR-304, remplace ADR-15). Un organisateur  |
| 794 | 322 | 51 % | PARTIEL | 1. **Un réseau = un émetteur.** Les UV d'un bracelet ne paient que les commerçants de l'événement du bracelet (un grand livre par événement, |
| 807 | 75 | 7 % | ABSENT | **Avis du juriste exigé** (ADR-302). Les exceptions aux règles 1 et 5 font sortir le portefeuille de l'app des conditions retenues pour l'in |
| 811 | 380 | 4 % | ABSENT | - **Titulaire** : le compte du festivalier (numéro vérifié, §8.5) ; un portefeuille par prestataire et par devise (`wallet.kind = APP`, comp |
| 824 | 26 | 0 % | ABSENT | Ce que l'app festivalier peut faire dépend du pays du prestataire, parce que la loi diffère d'un pays à l'autre. Trois niveaux décident : |
| 826 | 143 | 3 % | ABSENT | 1. **Le pays** : le profil de législation liste les modes permis (`jurisdiction_profile.app_modes_allowed`). Tant que l'avis écrit du jurist |
| 830 | 108 | 2 % | ABSENT | / Mode / Achat d'UV dans l'app / Paiement par QR / Solde dans l'app / /---/---/---/---/ / `NONE` / Aucun : achats au guichet seulement / Ref |
| 837 | 58 | 0 % | ABSENT | Un usage non permis, par le mode ou par l'événement, est refusé (`APP_USE_NOT_ALLOWED`, §5.7). Dans tous les modes, l'app sert à créer un co |
| 839 | 10 | 0 % | ABSENT | **Achat direct sur un bracelet** (`MEDIA_TOPUP`, `MEDIA_TOPUP_QR`) : |
| 841 | 267 | 3 % | ABSENT | - le festivalier choisit un bracelet rattaché à son compte, d'un événement `LIVE` d'un organisateur du prestataire, avec `app_load_allowed`  |

### 7. Bracelets NFC

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 855 | 47 | 14 % | ABSENT | **Plates-formes** (ADR-290 K5). Seuls les terminaux Android lisent et écrivent la puce. Un terminal iOS n'est jamais enrôlé en `TOPUP_DESK`, |
| 902 | 32 | 62 % | PARTIEL | Les terminaux NE DOIVENT JAMAIS détenir de clé maître. Seuls le processus de personnalisation, au service des postes dans un environnement c |
| 904 | 75 | 1 % | ABSENT | **Travaux de clé** (ADR-102). Créer, faire tourner, désactiver ou retirer une clé de bracelet est un travail (`tag_key_job`) qui exige une d |
| 915 | 334 | 54 % | PARTIEL | - La clé de données (DEK, AES-256) est stockée uniquement chiffrée (`tag_data_key.encrypted_dek`). Une seule DEK active par (prestataire, in |
| 929 | 31 | 7 % | ABSENT | La personnalisation est faite par une personne qui a le rôle `PERSONALIZER` (portée prestataire, aucun autre droit), seule à appeler `regist |
| 939 | 55 | 0 % | ABSENT | La lecture complète (`TapInput` : `nfc_uid`, `token_hash`, `counter`, `key_index`, `pack_verified`, signature, `occurred_at`) est envoyée av |
| 983 | 84 | 41 % | PARTIEL | Les bracelets sont commandés, personnalisés et livrés par lots (`media_batch`). Un lot naît `ORDERED` par `create_media_batch` (auteur oblig |
| 1017 | 96 | 65 % | PARTIEL | `close_batch` retire les bracelets encore en circulation et acquiert les cautions non rendues (`DEPOSIT_FORFEITED`). Les soldes restants pas |
| 1023 | 79 | 62 % | PARTIEL | Le diagramme montre les passages usuels. La liste complète est la table `media_transition` du schéma, qui fait foi (elle inclut par exemple  |
| 1025 | 64 | 79 % | PARTIEL | ```mermaid stateDiagram-v2   [*] --> PERSONALIZED   PERSONALIZED --> ISSUED: remis   ISSUED --> ACTIVE: activé (voir « Activation »)   ACTIV |
| 1044 | 57 | 54 % | PARTIEL | / Statut / Réponse à un passage en caisse / /---/---/ / `PERSONALIZED`, `ISSUED` / `NOT_ACTIVATED`. Une recharge au guichet (`TOPUP_CASH`, ` |
| 1055 | 56 | 52 % | PARTIEL | / Politique / Usage / Règles / /---/---/---/ / `SINGLE_USE` (défaut) / Bracelets tissu, lots à clé dédiée / Un événement, une personne ; le  |
| 1062 | 531 | 36 % | PARTIEL | / Fonction / Règle / /---/---/ / `activate_media(bracelet, portefeuille)` / Remise puis rattachement ; ligne dans `media_assignment` (bracel |
| 1073 | 31 | 39 % | PARTIEL | **Activation** (ADR-304, ADR-305 ; remplace les modes `DESK`, `SELF_APP`, `FIRST_TOPUP`). Le bracelet est remis à l'entrée ou au guichet (`I |
| 1075 | 221 | 3 % | ABSENT | - **Cas général** : il s'active seul à son premier crédit payé, achat au guichet ou envoi d'UV depuis l'app vers un bracelet rattaché. - **L |
| 1081 | 41 | 79 % | PARTIEL | **Code de rattachement imprimé** (ADR-36, ADR-56). Chaque bracelet d'un lot `PUBLIC` porte, imprimés (le code sert aussi au rattachement d'u |
| 1088 | 685 | 59 % | PARTIEL | - **Prestataire retrouvé depuis le code** (ADR-244) : l'empreinte du code est unique sur toute la plateforme ; `resolveClaimCode` (fonction  |
| 1099 | 22 | 16 % | ABSENT | Choisie par l'organisateur pour chaque événement (`event.deposit_policy`, ADR-302) ; montant et mode restent définis par lot (`deposit_amoun |
| 1101 | 92 | 7 % | ABSENT | / `deposit_policy` / Effet / /---/---/ / `NONE` / Pas de caution : un lot de l'événement ne peut pas avoir de montant de caution (`CL020`) / |
| 1107 | 81 | 8 % | ABSENT | Sans remboursement de solde, une caution de mode C ne peut plus être rendue : elle n'existe qu'avec `NON_REFUNDABLE` (conséquence d'ADR-302) |
| 1109 | 78 | 24 % | PARTIEL | / Mode / Encaissement / Retour du bracelet / /---/---/---/ / C `FROM_BALANCE` / Prélevée sur le premier crédit payé, avec les frais d'activa |
| 1114 | 77 | 42 % | PARTIEL | **Guichet de retour**, seulement pour une caution rendue (`REFUNDABLE`) ou un bracelet d'un lot `POOL`, ouvert pendant `LIVE`, `CLOSING` et  |
| 1116 | 71 | 75 % | PARTIEL | 1. rendre la caution, si elle est détenue et rendue (`refund_deposit`) ; 2. expirer les crédits offerts restants de ce portefeuille (`PROMO_ |

### 8. Terminaux et encaissement

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1141 | 189 | 48 % | PARTIEL | / Mode (`device.app_mode`) / Usage / Moyens acceptés / Hors ligne / /---/---/---/---/ / `CATALOG_POS` / Caisse à catalogue d'articles / Brac |
| 1148 | 73 | 13 % | ABSENT | Le SDK tiers (`packages/nfc-sdk`) est reporté en V2 (ADR-43). La base impose un type d'appareil cohérent avec le mode (`device_kind_mode_che |
| 1162 | 711 | 46 % | PARTIEL | - **iOS n'encaisse jamais en NFC** (contrainte `device`) : QR uniquement, en `CATALOG_POS` et `KEYPAD_TPE` seulement, toujours en ligne ; ja |
| 1175 | 203 | 47 % | PARTIEL | - **`MERCHANT_QR`** : le terminal affiche un QR dynamique (montant, jeton à usage unique, expiration 60 s). Le festivalier le scanne dans l' |
| 1190 | 376 | 3 % | ABSENT | - **Achats d'UV** (ADR-292, ADR-302). Trois lieux :   - **dans l'app festivalier**, vers le portefeuille de l'app (§6.6) ou directement vers |
| 1195 | 304 | 35 % | PARTIEL |   Une recharge PSP est d'abord une demande (`POST /topups/psp`) ; l'écriture `TOPUP` n'est passée qu'à la réception du webhook du PSP, signé |
| 1201 | 57 | 0 % | ABSENT | **App festivalier** (ADR-42, ADR-243 à 251). Une seule app, publiée par une société de la plateforme, habillée selon l'événement (`branding` |
| 1203 | 598 | 53 % | PARTIEL | - **Compte** : uniquement par numéro de téléphone (format E.164) vérifié par code à usage unique. Envoi (ADR-66) : WhatsApp d'abord ; si la  |

### 9. En ligne et hors ligne

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1213 | 91 | 41 % | PARTIEL | **V1 sans passerelle** (ADR-304) : l'autorité de débit reste toujours au central ; les règles de la passerelle (§9.7, et les passages corres |
| 1215 | 56 | 4 % | ABSENT | **Hors du hors ligne** : un terminal iOS n'est jamais hors ligne et ne reçoit aucun snapshot (ADR-290 K5) ; un téléphone personnel non plus  |
| 1238 | 57 | 35 % | PARTIEL | Réglée par l'organisateur **de manière générale, par événement ou par terminal** (`offline_policy`, portées `ORGANIZER`, `EVENT`, `DEVICE`). |
| 1240 | 74 | 61 % | PARTIEL | / Champ / Valeur si rien n'est réglé / /---/---/ / `offline_enabled` / **Faux** : sans décision explicite, un terminal coupé refuse les vent |
| 1253 | 99 | 35 % | PARTIEL | **Jamais hors ligne** : paiement QR, recharge PSP, **recharge en espèces** (ADR-137) et achat en « Autre » (ADR-293), envoi depuis l'app ver |
| 1259 | 526 | 64 % | PARTIEL | - **Production** (ADR-137) : deux processus aux droits séparés (§2.3). `snapshot-content` prépare un brouillon non signé (déchiffrement des  |
| 1306 | 72 | 38 % | PARTIEL | **Reportée en V2** (ADR-304). En V1, aucune passerelle ne peut être inscrite ; ce qui suit décrit la V2 et le code gardé, désactivé, dans le |
| 1310 | 925 | 43 % | PARTIEL | - **Mêmes modules, pas même moteur** (ADR-164) : la passerelle tient une base PostgreSQL locale au schéma réduit (série de migrations propre |
| 1330 | 66 | 70 % | PARTIEL | Réglages de fonctionnement des terminaux (ADR-61) : colonnes de `event`, bornées par la base, envoyées dans `DeviceConfig.terminal_settings` |
| 1352 | 79 | 3 % | ABSENT | **Verrouillage** (ADR-278). Caisse et TPE : le compte à rebours repart à chaque toucher et à chaque lecture, et il est suspendu pendant une  |

### 10. API

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1369 | 244 | 72 % | PARTIEL | - En-tête `Idempotency-Key` **obligatoire** sur toute opération qui écrit (`IDEMPOTENCY_KEY_REQUIRED` sinon). - Terminaux : clé `<serial>:<s |
| 1378 | 214 | 32 % | PARTIEL | / Appelant / Schéma / /---/---/ / Personnel (back-office, caissiers, superviseurs) / Jeton porteur délivré par le **serveur d'identité** de  |
| 1393 | 215 | 54 % | PARTIEL | / Groupe / Opérations principales / /---/---/ / Terminaux / Codes d'enrôlement, enrôlement, rafraîchissement du jeton, configuration, battem |

### 11. Argent réel : encaissements, caisses, rapprochements, ve

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1420 | 48 | 7 % | ABSENT | **Encaissement** (ADR-292, ADR-302). Tout achat d'UV payé par un PSP se fait dans l'app festivalier, vers le portefeuille de l'app, et est e |
| 1422 | 9 | 0 % | ABSENT | **Configurations** (ADR-300, ADR-303, modifient ADR-70 point 3 et ADR-72) : |
| 1424 | 175 | 8 % | ABSENT | - Le prestataire définit ses moyens de paiement : chaque configuration PSP (`psp_configuration` : moyen, fournisseur, identifiants rangés da |
| 1429 | 64 | 26 % | PARTIEL | **Fournisseurs** (ADR-70) : Wave et Orange Money en direct, sans agrégateur ; carte par un agrégateur local (adaptateur V1 : PayDunya) ou un |
| 1431 | 64 | 36 % | PARTIEL | **Protection contre les contestations carte** (ADR-77) : 3-D Secure obligatoire ; au plus `card_topup_daily_max_per_card` (100 000 par défau |
| 1435 | 246 | 39 % | PARTIEL | - Chaque PSP est un adaptateur derrière une interface commune : initier un paiement, vérifier un webhook, interroger un statut, lire un rele |
| 1444 | 88 | 7 % | ABSENT | Une caisse du guichet (`A-CAISSE-<série>`) existe par terminal `TOPUP_DESK`, créée par la base à la première session (ADR-132). Elle fonctio |
| 1446 | 67 | 38 % | PARTIEL | À la fermeture, `CASH_CLOSE` met le compté et les totaux « Autre » sur `A-DETENTEUR-<détenteur>` et passe l'écart au payeur désigné par `con |
| 1460 | 131 | 21 % | PARTIEL | Chaque relevé PSP (grand livre de l'app) ou d'un compte de réception « Autre » est importé dans `external_statement_line` et rapproché ligne |
| 1462 | 88 | 2 % | ABSENT | **Comptes « Autre »** (ADR-293, ADR-298) : chaque compte `A-AUTRE-<moyen>` se rapproche avec le relevé du compte réel qui a reçu l'argent ;  |
| 1466 | 43 | 3 % | ABSENT | **Principe** (ADR-295, ADR-296). Les versements sont **préparés par le système** à leur date, **validés** par une personne habilitée, **payé |
| 1468 | 74 | 7 % | ABSENT | **Date du versement** : fin de l'événement (`ends_at`) + délai (défaut du profil du pays : 3 jours ouvrés au départ, ADR-306), jamais avant  |
| 1470 | 46 | 0 % | ABSENT | **Calendrier** (ADR-295) : un calendrier par pays, tenu par la plateforme (week-ends, jours fériés fixes, fêtes à date variable saisies chaq |
| 1472 | 151 | 7 % | ABSENT | **Qui valide** (ADR-306, remplace ADR-296 point 2) : **celui qui paie valide tout versement qui sort de chez lui**, et personne ne valide l' |
| 1474 | 6 | 0 % | ABSENT | **Réglages par relation** (cascade, §4.2) : |
| 1476 | 142 | 4 % | ABSENT | / Bénéficiaire / Délai et confirmation réglés par / Validé par (ADR-296, ADR-306) / Bloqué par (ADR-296) / Contestation vers le haut réglée  |
| 1485 | 55 | 2 % | ABSENT | **Commerçant interne** (ADR-295, option C) : l'organisateur choisit, stand par stand, « ajouté à mon versement » (défaut ; le relevé garde l |
| 1487 | 26 | 9 % | ABSENT | **Grand livre de l'app** (ADR-305) : le versement du prestataire à lui-même et celui de la redevance sont préparés à l'arrêté mensuel (§6.6) |
| 1491 | 197 | 9 % | ABSENT | 1. **Préparé** : à sa date, le système prépare le versement du droit disponible du bénéficiaire (`available = party_position`, versements en |
| 1497 | 88 | 8 % | ABSENT | **Contestation vers le haut** (ADR-297) : réglage `upward_dispute_mode`, un par relation, réglé par celui qui reçoit l'argent : `NONE` (le v |
| 1499 | 47 | 43 % | PARTIEL | Table `payout` : bénéficiaire, montant, moyen (`method`, dont `ORANGE_MONEY`), date prévue, statut (préparé, bloqué avec motif, contesté, à  |
| 1513 | 35 | 0 % | ABSENT | Le dépôt sert encore le cycle d'ADR-204 (lot préparé par une personne, `requestPayoutBatch`, validé par une seconde) : préparation automatiq |
| 1517 | 51 | 9 % | ABSENT | > **Remplacé par ADR-313 pour les grands livres `PLATFORM`** : plus de compensation entre détenteurs > ; la plateforme est seule détentrice  |
| 1522 | 68 | 8 % | ABSENT | (ADR-294, ADR-298, ADR-302.) L'argent d'un événement est chez deux détenteurs : le prestataire (UV venues de l'app : `A-LIAISON-APP`, puis ` |
| 1524 | 252 | 6 % | ABSENT | 1. **Règlement de la liaison.** Au début du règlement (`SETTLING`), jamais avant (ADR-305), `LIAISON_SETTLEMENT` fait passer tout le solde d |
| 1533 | 32 | 0 % | ABSENT | Retirés (ADR-302) : aucun solde n'est remboursé, ni d'un bracelet ni de l'app (§6.5). La table `refund_request`, ses canaux et ses écrans so |

### 12. Cycle de l'événement, clôture et contrôles

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1549 | 174 | 33 % | PARTIEL | **Qui applique quoi** (ADR-51, ADR-71). Le statut d'un événement ne change que par la fonction SQL `set_event_status(événement, statut, aute |
| 1561 | 90 | 70 % | PARTIEL | - à partir de `RECONCILING` : l'autorité de débit de chaque grand livre DOIT être `CENTRAL` (une passerelle qui la détient encore doit la re |
| 1604 | 248 | 64 % | PARTIEL | / Statut de l'événement / Grand livre / Types acceptés / Condition pour passer au suivant / /---/---/---/---/ / `DRAFT` / `OPEN` / `PROMO_CR |
| 1613 | 49 | 9 % | ABSENT | Cette matrice ne régit que les grands livres d'événement. Le grand livre de l'app n'a pas de statut d'événement : il accepte tous ses types  |
| 1625 | 43 | 42 % | PARTIEL | **Expiration des crédits offerts** (ADR-49). `PROMO_EXPIRY` (nécessaire à la restitution d'un bracelet) est accepté dans tous les statuts de |
| 1629 | 52 | 41 % | PARTIEL | **Casse définitive** (ADR-302, remplace ADR-67 et ADR-75). La casse est écrite au début du règlement et ne s'annule pas : pas de réclamation |
| 1633 | 63 | 35 % | PARTIEL | Ordre de clôture de référence (ADR-302 ; le scénario est à refaire, §5.8) : fermeture des caisses, rapprochement des achats « Autre », résol |
| 1654 | 64 | 42 % | PARTIEL | **Types d'anomalie** (`anomaly.kind`). Liste fermée, imposée par une contrainte `CHECK` ; ajouter un type exige une migration, une ligne dan |
| 1656 | 547 | 70 % | PARTIEL | / Type / Sens / /---/---/ / `OFFLINE_SHORTFALL` / Vente hors ligne synchronisée dont une part n'est pas couverte par le portefeuille ; la pa |

### 13. Sécurité et données personnelles

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1734 | 102 | 56 % | PARTIEL | - Minimisation : un festivalier anonyme n'a aucune donnée personnelle ; un compte a un numéro de téléphone vérifié. - Durée de conservation  |
| 1749 | 51 | 77 % | PARTIEL | Toutes les 5 minutes, une tâche DOIT parcourir la vue `ledgers_to_seal` (grands livres qui ont des lignes après leur dernier scellement, **q |

### 14. Schéma : existant, ajouts et retraits

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1762 | 121 | 14 % | ABSENT | Le schéma en vigueur est le schéma de référence plus les migrations `0001` à `0099` du commit `4ea39d7` (§0.2). Cette section dit ce qui exi |
| 1786 | 379 | 9 % | ABSENT | / # / Élément (migration) / Contenu au commit `4ea39d7` / Changement exigé par la 2.0 / /---/---/---/---/ / S1 / `app_user`, `role_assignmen |
| 1805 | 749 | 4 % | ABSENT | / # / Élément / Contenu minimal / Utilisé par / /---/---/---/---/ / S26b / `app_psp_selection` (remplace `event_psp_selection`) / Par presta |
| 1824 | 236 | 13 % | ABSENT | / Retrait / Remplacé par / Source / /---/---/---/ / `refund_request` (S16), ses canaux, sa liaison aux versements ; types `WALLET_REFUND`, ` |
| 1840 | 27 | 8 % | ABSENT | Le mode `SELF_TOPUP_KIOSK` n'a jamais été ajouté au schéma du dépôt (`device.app_mode`) : rien à retirer, et il NE DOIT PAS être ajouté. |
| 1844 | 69 | 11 % | ABSENT | - **Passerelle locale** (ADR-304) : S12 (`debit_authority_handover`, colonnes de `edge_gateway`, fonctions de bascule), S13 (`edge_sync_regi |

### 16. Critères d'acceptation

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1866 | 358 | 37 % | PARTIEL | 1. Toutes les suites pgTAP passent en CI sous PostgreSQL 17 : suite de référence et suites du dépôt, alignées sur la 2.0 (§0.3), et tests de |

### 17. Valeurs par défaut

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1883 | 472 | 54 % | PARTIEL | / Point / Valeur à implémenter / Paramètre / /---/---/---/ / OP-B1 Paiements / Décidé (ADR-70, ADR-300, ADR-303) : configurations du prestat |
| 1906 | 215 | 52 % | PARTIEL | / Point / Défaut provisoire / Paramètre / Qui confirme / /---/---/---/---/ / Plafonds réglementaires (ADR-48) / Sénégal : 200 000 XOF par mo |

### Annexe A — Glossaire

| Ligne | Mots | Couverture | Statut | Début du bloc |
|---|---|---|---|---|
| 1919 | 455 | 54 % | PARTIEL | / Terme / Sens / /---/---/ / Pool / Réserve d'argent réel dans une devise, avec la liste des droits sur cet argent ; un grand livre / / Pres |
