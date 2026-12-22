> **OBSOLÈTE, archivé le 21/12/2026.** La SPEC 2.0 cible est abandonnée (décision du porteur du 17/12/2026, D-003). La SPEC en vigueur est [`SPECIFICATION.md`](../SPECIFICATION.md). Ce qui en est gardé, porté par une mission ou abandonné : `audit-spec/18_D17_synthese/`, tri validé par le porteur (D-045). Ne pas lire pour implémenter.
>
> **Report dans la SPEC 1.4 (mission RS, 21/12/2026, ADR-412).** Les règles gardées de C, D, F et G sont reportées dans [`SPECIFICATION.md`](../SPECIFICATION.md) par la mission RS ; ce fichier reste une archive, sans valeur normative.

<!--
  SPEC 2.0 — CIBLE, SANS VALEUR NORMATIVE (ADR-307, décision du porteur du 01/12/2026).
  La SPEC en vigueur reste docs/SPECIFICATION.md. Ce fichier est la SPEC 2.0 reçue le 30/11/2026 (PR #31),
  ADR des patchs renumérotés de 233-296 en 243-306. Chaque mission de la refonte (A à I, PROMPTS-A-ENVOYER.md)
  reporte ses sections dans SPECIFICATION.md avec les tests, le schéma et le contrat. La règle de priorité du §0.3
  ci-dessous (SPEC au premier rang, ADR-305 R1) et sa règle 4 ne s'appliquent pas avant l'incorporation.
  Les numéros de migration cités (à partir de 0100) sont remplacés par le premier numéro libre à chaque mission.
-->

> **Cible, sans valeur normative (ADR-307).** La SPEC en vigueur est [`SPECIFICATION.md`](../SPECIFICATION.md). Ce
> document décrit le produit visé ; il est incorporé section par section par les missions A à I de la refonte.

# Spécification normative — système cashless multi-tenant (V1)

| | |
|---|---|
| Statut | Normatif. Ce document dit ce que l'agent DOIT implémenter. Il ne contient ni historique ni justification : les raisons sont dans `DECISIONS_ADR.md`, les questions non tranchées dans `POINTS_OUVERTS.md`. Chaque passage modifié en 2.0 cite l'ADR qui le justifie ; `CHANGEMENTS_2.0.md` liste les écarts avec la 1.2, section par section. |
| Version | **2.0 en cours de rédaction** — 24 novembre 2026. Toutes les sections sont en 2.0, avec les simplifications et la revue n° 5 des ADR-302 à 305 (27 au 30 novembre 2026) ; §14 à §17 réécrites le 30 novembre 2026. |
| Langue du code | Identifiants, tables, types et codes d'erreur en anglais. Textes d'interface : back-office en français et en anglais ; app terminal et app festivalier en français, anglais, espagnol, italien et portugais (ADR-249, ADR-276). |

**Journal des modifications.**

| Version | Date | Changements |
|---|---|---|
| 1.0 | Septembre 2026 | Première version normative : grand livre, bracelets, hors ligne, passerelle, API. |
| 1.1 | 30 septembre 2026 | Corrections de la revue de cohérence n° 1. Décisions du 1er et du 2 octobre intégrées ensuite sous le même numéro (ADR-49 à ADR-70 : clôture, remboursements, passerelle, PSP, codes à usage unique, casse réversible). |
| 1.2 | 2 octobre 2026 | Corrections de la revue de cohérence n° 2 (`REVUE_COHERENCE_2.md`, ADR-71) : clôture par partie (§12.1), comptes de casse en négatif permis (§5.2), `consume_tap` et `SIGNATURE_MISSING` (§7.6), rendu des espèces dues (`refund_cash_due`, §8.5), caution qui suit le bracelet remplacé (§7.8), borne des numéros de séquence (§9.5), codes `CL020` à `CL022` (§5.7), scellement étendu (§13.7), §17 en deux tables. Questions Q1 à Q6 en attente (`POINTS_OUVERTS.md` §9). |
| 1.2 | 2 octobre 2026 (suite) | Q1 à Q6 tranchées (ADR-72 à ADR-77). Contestations carte (ADR-77, §11.1, §12.1). Remboursement vers un autre numéro (ADR-76, §8.5). Bornes des réclamations tardives en base (ADR-75, `CL024`). Double validation par l'API (ADR-74) : jeton d'approbation sur place au guichet, demande puis approbation au back-office (§3.2), table `approval_request` (§14.1), code `CL023` (§5.7) ; `approved_by` du corps ignoré. |
| 2.0 | 24 novembre 2026 (en cours) | Version consolidée (réconciliation du 23/11/2026, ADR-290 M1) : la 1.2, plus les décisions des missions 1 à 11a (ADR-78 à 232, amendements de `kitty-specs/*/spec.md`) et les ADR-243 à 290 (app festivalier, terminaux et bornes, vendeurs, caissiers, superviseurs, messagerie, serveur d'identité). Référence du dépôt : `main@4ea39d7`. **Première étape : §0 à §4** (fichiers normatifs, règle de priorité, périmètre iOS et borne, arborescence réelle, processus à droits séparés, rôles et actions à deux, cascade et nouveaux réglages). **Deuxième étape : §5 et §6** (codes d'erreur `CL025` à `CL066`, moyen « Autre », deux détenteurs et compensation, ADR-298 ; ADR des missions sur le grand livre et les portefeuilles). **Troisième étape : §7** (plates-formes, travaux de clé, mot de passe jamais en clair, lecture embarquée, lots par fonctions, remise en stock, liste noire, perte, codes imprimés et rotation, caution de mode D en espèces, ADR-299). **Quatrième étape : §8** (guichet en « Espèces » ou « Autre » sans PSP, borne `SELF_TOPUP_KIOSK`, enrôlement par l'organisateur, verrouillage, authentification, reçus, PIN de paiement, messages, app sans réseau ; seuils « Autre » en §3.4 et §4.2). **Cinquième étape : §9** (recharge espèces hors ligne retirée, production des snapshots en deux processus, exposition, passerelle aux mêmes modules, ventes `EDGE_ONLINE` plafonnées, inscription, purge, réglages de verrouillage en §9.8). **Sixième étape : §10 et §11**, avec §1.3, §3.4 et §4.4 (authentification, idempotence, groupes d'opérations ; PSP du prestataire activés par événement, ADR-300 ; caisses, rapprochements ; versements programmés, compensation, remboursements ; question Q10 en attente ; Q11 tranchée, ADR-301). **Simplification du 27/11/2026 (ADR-302)**, appliquée à §0 à §13 : plus de borne ni de remboursement de solde ; UV d'un bracelet perdues à la fin de l'événement ; portefeuille de l'app permanent, dans un grand livre de l'app relié aux événements par une liaison ; caution au choix de l'organisateur ; argent du détenteur sur un seul compte ; Q10 et Q11 sans objet. Écarts : `CHANGEMENTS_2.0.md`. |
| 2.0 | 30 novembre 2026 (suite) | ADR-303 (moyens de l'app réglés par le prestataire) ; ADR-304 (un bracelet = un événement, activation au premier crédit, passerelle reportée en V2) ; ADR-305 (revue n° 5 : ce document prime sur les fichiers normatifs ; activation, caution, retrait des bracelets, clôture à deux personnes avec rappels, frais et arrêté mensuel du portefeuille de l'app). **Huitième étape : §14 à §17** (schéma existant, ajouts, retraits et objets V2 ; exigences ; critères d'acceptation ; valeurs par défaut). **Questions restantes** (ADR-306) : usages de l'app selon le pays (`customer_app_mode`, P8), `createDeskTopup`, délai par défaut et validation des versements, canaux des rappels. |

## 0. Comment utiliser ce document

### 0.1 Mots normatifs

| Mot | Sens |
|---|---|
| **DOIT** / **NE DOIT PAS** | Exigence absolue. Un écart est un défaut. |
| **DEVRAIT** / **NE DEVRAIT PAS** | Recommandation forte. S'en écarter exige une raison écrite dans le code ou la PR. |
| **PEUT** | Facultatif. |

### 0.2 Fichiers normatifs du dépôt

L'agent DOIT traiter les fichiers normatifs comme faisant partie de la spécification. Ils sont exécutables ou vérifiables automatiquement, et rangés dans le dépôt selon §2.1. (La 1.2 les décrivait dans le kit de départ `kit_agent_cashless.zip` ; le dépôt fait foi depuis la mission 1.)

| Fichier | Emplacement | Rôle | Statut |
|---|---|---|---|
| `schema_grand_livre_cashless.sql` | `packages/ledger-sql/` | Schéma PostgreSQL de référence : tables, contraintes, déclencheurs, fonctions, vues, RLS | Normatif. Point de départ des migrations ; il n'est plus modifié (ADR-81) |
| `migrations/` | `packages/ledger-sql/` | Migrations numérotées appliquées après le schéma de référence (`0001` à `0099` au commit `4ea39d7`) | Normatif. **Le schéma en vigueur est le schéma de référence plus toutes les migrations.** Toute évolution passe par une nouvelle migration et garde les tests verts. Une migration qui s'écarte du schéma de référence est signalée et consignée par une ADR (par exemple ADR-109) |
| `roles.sql`, `post-roles.sql` | `packages/ledger-sql/` | Rôles de base : `cashless_app` et les rôles des processus et des outils (§2.3), droits colonne par colonne, `EXECUTE` accordé rôle par rôle, durées de transaction | Normatif. Exécutés après le schéma et les migrations, en CI comme en production ; rejoués à chaque migration (ADR-84, ADR-111) |
| `tests_grand_livre_cashless.sql` | `packages/ledger-sql/` | Suite de référence : 403 assertions pgTAP sur les règles du schéma de référence | Normatif. DOIT passer en CI à chaque commit. Elle ne vérifie que le schéma de référence (ADR-118) |
| `tests/` | `packages/ledger-sql/` | Suites pgTAP du dépôt (90 fichiers au commit `4ea39d7`) : droits, migrations, bornes des limites consignées | Normatif. DOIVENT passer en CI. Un écart de sécurité accepté a un test qui échoue si la limite s'élargit (règle 3 de `CLAUDE.md`) |
| `scenario_reference.json` | `packages/ledger-sql/` | Scénario de bout en bout : 48 transactions, soldes attendus en fin de festival et en fin de clôture, puis passage de l'événement en `CLOSED` et du grand livre en `LOCKED` | Normatif. **Source** du scénario ; encore au modèle 1.2, à refaire (§5.8) |
| `scenario_reference_test.sql` | `packages/ledger-sql/` | Rejeu pgTAP du scénario (64 assertions, jusqu'à la clôture et au verrouillage), généré depuis le JSON | Normatif. DOIT passer en CI |
| `gen_tests.py`, `gen_golden.py` | `packages/ledger-sql/` | Générateurs des deux suites pgTAP | Modifier le générateur (ou le JSON), jamais le fichier généré ; la CI vérifie que les fichiers générés sont à jour (`check:generated`) |
| `moteur_ecritures_reference.py` | `packages/ledger-sql/` | Calculs de référence : arrondis, frais, taxes, partages (19 cas) | Normatif. Les mêmes cas DOIVENT exister en tests TypeScript |
| `openapi.yaml` | `packages/contracts/` | Contrat de l'API (OpenAPI 3.1 ; opérations V2 et webhooks sortants V2 marqués `x-release: V2` ; processus de chaque opération dans `x-process`, ADR-83) | Normatif. Source des types partagés |
| `scripts/generate.mjs`, `scripts/generate-dart.sh` | `packages/contracts/` | Génération des types TypeScript (`generated/`) et Dart (`dart/`, `swagger_parser` et `json_serializable`) depuis `openapi.yaml` | Normatif. La CI refuse un écart (`npm run check -w @cashless/contracts`, dont `generate-dart.sh --check`) (ADR-290, K11) |
| `contract-baseline.json` et `check.mjs` | `tools/contract-stability/` | Contrôle de stabilité du contrat : un retrait ou un changement incompatible est refusé sans décision consignée | Outil normatif (ADR-215) |
| `sync_protocol.md` | `docs/` | Protocole hors ligne, lots, passerelle locale, bascule d'autorité | Normatif ; à aligner sur les ADR-302 à 305 (§0.3, §9) |
| `vecteurs_test_bracelet.py` | `packages/tag-format/` | Vecteurs du format de bracelet, de la dérivation et du chiffrement | Normatif. Les implémentations TypeScript et Dart DOIVENT les reproduire |
| `ledger-tests.yml` | `.github/workflows/` | CI : migrations, `pg_prove` sur toutes les suites, tests Jest, contrôles du contrat et des fichiers générés | Outil |
| `DECISIONS_ADR.md` | `docs/` | Registre des décisions (ADR-01 à 305 ; 175 à 179 jamais attribués) | Explique ; ne prime pas sur ce document, sauf règle 4 de §0.3 |
| `adr_renumbering.yaml` | `docs/` | Table de renumérotation de la réconciliation du 23/11/2026 (anciens numéros des séries de l'app festivalier, des terminaux et bornes, et des décisions récentes → ADR-243 à 290) | Outil. Un ancien numéro se lit dans sa source : « ADR-90 » du dépôt n'est pas « ADR-90 » de la synthèse des terminaux |
| `CHANGEMENTS_2.0.md` | `docs/` | Écarts entre la 1.2 et la 2.0, section par section, avec l'ADR de chacun ; questions encore à trancher | Non normatif. Sert aux missions Spec-kitty |
| `nfc-bench/` | `tools/` | Banc de mesure NFC (Kotlin, Flutter) et protocole de test terrain | Prototype, non testé sur appareil. DOIT aussi mesurer le coût de la signature des requêtes (ADR-262, ADR-290 K10) |
| `modele_comptable_cashless.xlsx` | `reference/` | Tableur illustratif ; `gen_golden.py --from-xlsx` peut en régénérer le JSON | Non normatif |

### 0.3 Règle de priorité en cas de contradiction

1. Ce document fait foi (ADR-305, décision R1 du 30/11/2026 ; remplace l'ordre de la décision Q4).
2. Puis les tests exécutables (pgTAP, cas du moteur, vecteurs, tests Jest de bornes).
3. Puis le schéma en vigueur (schéma de référence et migrations), `openapi.yaml` et `sync_protocol.md`.
4. Une ADR acceptée **après** la date de version de ce document, qui dit modifier une section, s'applique dès son acceptation ; la section est alignée à la révision suivante. Une ADR antérieure à cette date n'a d'effet que par ce que ce document en reprend. (ADR-291, décision Q4 du 24/11/2026.)
5. Puis les documents de mission (`kitty-specs/*/`), `PRD.md` et les autres documents de `docs/`.

Un fichier des règles 2 et 3 qui contredit ce document est en défaut : il est aligné par une migration, une modification du contrat, du protocole ou du test, qui cite l'ADR de la règle qu'il rejoint. En particulier, ce que retirent les ADR-302 à 305 (remboursements de solde, borne, politique `PERSONAL`, modes d'activation, recharge en espèces hors ligne et `L-ESP-A-RENDRE`, passerelle en V1) est retiré des fichiers normatifs, même si un test vert l'exige encore.

L'agent qui constate une contradiction NE DOIT PAS choisir en silence. Il DOIT la signaler (issue, commentaire de PR ou question au porteur) et appliquer la règle ci-dessus en attendant. Un écart qui affaiblit la sécurité est soumis au porteur avant d'être codé, y compris quand c'est ce document qui élargirait une limite gardée par un test ; un écart qui la renforce se fait, puis se consigne (règle 1 de `CLAUDE.md`).

### 0.4 Points non tranchés

Chaque point ouvert a un identifiant dans `POINTS_OUVERTS.md` :

- **OP-Bn** : bloque le code d'un module. L'agent DOIT coder l'interface (port) et un faux pour les tests, mais NE DOIT PAS coder l'adaptateur réel avant la décision. Un faux NE DOIT JAMAIS démarrer en production : le processus qui en porte un refuse de démarrer, et un test le prouve (ADR-88, règle 2 de `CLAUDE.md`).
- **OP-Nn** : ne bloque pas le code. L'agent DOIT coder la valeur par défaut indiquée et la rendre paramétrable. Un écart de sécurité accepté (dette nommée) a un OP-N, une ADR (risque, raison, mission qui le lève, condition de levée) et un test de borne (règle 3 de `CLAUDE.md`).
- **Q1 à Q6 (revue 2)** : toutes tranchées (ADR-72 à ADR-77).
- **Questions de la 2.0** : `CHANGEMENTS_2.0.md` §12 liste les contradictions relevées pendant la rédaction de la 2.0, posées au porteur une par une. Là où ce document écrit « question Qn de `CHANGEMENTS_2.0.md` », l'agent applique ce qui est écrit (le comportement du dépôt, sauf mention contraire) et NE DOIT PAS coder l'autre option avant la décision.

## 1. Périmètre de la V1

### 1.1 Ce que le système fait

Un système de paiement fermé (cashless) pour des événements datés (festivals, concerts ; les lieux permanents sont hors V1, ADR-304). Un festivalier achète des UV, sur le portefeuille de son app ou sur le bracelet d'un événement, et paie avec le bracelet NFC ou un QR code. Les UV d'un bracelet sont liées à son événement : non consommées à la fin, elles sont perdues ; celles de l'app restent, sans date de fin. Il n'y a pas de remboursement de solde (ADR-302). Le système tient la comptabilité en partie double de chaque réserve d'argent, calcule les frais de chaque intervenant et prépare les versements.

Les UV d'un bracelet ne servent que dans le réseau de l'organisateur de l'événement ; celles du portefeuille de l'app, là où le pays le permet, servent chez tous les organisateurs du prestataire (ADR-48, ADR-302, ADR-306, §6.6, §6.7). Partout où le festivalier voit son solde ou paie avec (app festivalier, caisse à catalogue, TPE), les montants s'affichent en **UV**, avec le rappel « 1 UV = 1 FCFA » ; l'argent réel qui entre (achat d'UV) s'affiche en FCFA. C'est un affichage seulement : le grand livre, le contrat et la base restent en XOF, unités entières (ADR-09, ADR-275).

### 1.2 Composants à livrer

| Composant | Technologie | Contenu |
|---|---|---|
| API centrale | TypeScript, NestJS (Express) ; un seul code, plusieurs processus à droits séparés (§2.3) | API publique, API des terminaux, moteur d'écritures, synchronisation, tâches planifiées de contrôle |
| Base de données | PostgreSQL 17 au minimum (AWS RDS ; ADR-55, ADR-78) | Schéma de référence et migrations |
| Gestion des clés et des secrets | AWS KMS ; AWS Secrets Manager | KMS : dérivation des mots de passe des bracelets, chiffrement enveloppe, signature des snapshots. Secrets Manager : mots de passe des comptes d'envoi des prestataires et secret du serveur d'identité (ADR-287 à ADR-289) |
| Serveur d'identité | OIDC, un seul pour toute la plateforme, produit non imposé (ADR-289) | Comptes du personnel séparés par prestataire ; seul émetteur des jetons de personne et des jetons d'approbation, liés au certificat du terminal quand ils servent sur un terminal (RFC 8705) (ADR-290 K3, K4). Exigences : §3.2 |
| Back-office web | React, Next.js (versions : `docs/08-pile-logicielle.md`, ADR-78) | Interfaces plateforme, prestataire, organisateur, commerçant, superviseur |
| App terminal | Flutter (Android et iOS ; ADR-290 K5) | Caisse à catalogue, TPE clavier, guichet de recharge (pas de borne, ADR-302). Sur iOS : caisse à catalogue et TPE seulement, en QR, toujours en ligne (§1.3) |
| App festivalier | Flutter (Android, iOS) | Seule interface festivalier en V1 (pas de portail web). Une seule app pour tous les prestataires, habillée selon l'événement (ADR-243), publiée par une société de la plateforme (ADR-250) |
| Passerelle locale | **Reportée en V2** (ADR-304) : code gardé dans le dépôt, désactivé | NestJS empaqueté en Docker, mêmes modules que l'API centrale (ADR-164) |

### 1.3 Hors périmètre V1

- **Caisses tierces** (cinémas, hôtels, supermarchés équipés) : intentions de paiement, TPE associé (`PAIRED_TPE`), webhooks sortants et SDK de lecture sont reportés en V2 (ADR-43). Le contrat d'API correspondant reste dans `openapi.yaml`, marqué `x-release: V2`, et NE DOIT PAS être implémenté en V1.
- **Contrôle d'accès et billetterie.** Les bracelets servent exclusivement au paiement cashless : pas de bracelet-billet, pas de contrôle d'entrée, pas d'import de billets (ADR-41).
- Virement automatique par l'API d'un PSP ou d'une banque : en V1, le système **prépare** les versements à leur date, une personne les valide, le paiement est fait hors système, puis confirmé (§11.4, ADR-295).
- Portail web festivalier.
- **Fonctions NFC sur iOS** (ADR-290 K5, remplace ADR-272). Sur iOS, aucune fonction qui exige la lecture NFC : pas de paiement par bracelet, pas de hors ligne, pas de guichet (`TOPUP_DESK`) ; un appareil iOS NE DOIT JAMAIS être enrôlé dans ce mode (refus par la base, ADR-267). Les terminaux iOS acceptés (`CATALOG_POS`, `KEYPAD_TPE`) encaissent en QR seulement, toujours en ligne ; leur enrôlement reste refusé jusqu'au branchement d'App Attest par la mission 12 (ADR-106, ADR-222).
- **Bornes de recharge en libre-service** : retirées (ADR-302, remplace ADR-252 à 257).
- **Remboursement du solde** d'un bracelet ou de l'app, et **transfert d'UV entre festivaliers** : aucun (ADR-302).
- **Notifications de l'app festivalier** (Firebase, Apple Push) : les messages partent par WhatsApp ou SMS (ADR-246). **Biométrie** dans l'app festivalier : le paiement se confirme par code PIN (ADR-245).
- Une app festivalier à la marque d'un prestataire : prévue par une configuration de compilation, une seule configuration livrée en V1 (ADR-243).
- Langues autres que les cinq des apps (pas d'arabe, pas de wolof en V1 ; ADR-249, ADR-276).
- Connexion OAuth aux comptes de messagerie des prestataires : mot de passe d'application en V1 (ADR-287).
- Puces anti-clonage cryptographiques (Ultralight AES, NTAG 424 DNA). Le champ de version du bracelet permet de les ajouter plus tard.
- Conversion de devises à l'intérieur d'un grand livre.
- **Passerelle locale** (§9.7) : reportée en V2 (ADR-304). Pendant une coupure d'Internet du site, les stands vendent hors ligne dans leurs limites et le guichet s'arrête.
- **Lieux permanents** (cinémas, hôtels, supermarchés) : hors V1, y compris pour le portefeuille de l'app (ADR-304).

## 2. Architecture et organisation du code

### 2.1 Monorepo

Le dépôt DOIT suivre cette arborescence (npm workspaces). Les dossiers marqués « à créer » sont livrés par les missions qui les introduisent (applications clientes : mission 10b et suivantes).

```text
/apps/api              NestJS : API publique, API terminaux, moteur d'écritures, synchronisation, tâches,
                       et les points d'entrée des processus à droits séparés (main.*.ts, §2.3)
/apps/gateway          Passerelle locale (réutilise les modules de l'API, ADR-164) — V2, gardée désactivée (ADR-304)
/apps/backoffice       Next.js : plateforme, prestataire, organisateur, commerçant, superviseur (à créer)
/apps/terminal         Flutter : caisse catalogue, TPE clavier, guichet de recharge
                       (TPE associé : V2, ADR-43) (à créer)
/apps/customer         Flutter : app festivalier (à créer)
/packages/contracts    openapi.yaml, types générés (TypeScript : generated/ ; Dart : dart/) et scripts de génération
/packages/ledger-sql   schéma de référence, migrations, rôles, tests pgTAP et générateurs
/packages/shared-rules règles pures partagées par le central et la passerelle (argent, règles hors ligne,
                       contenu et chaîne des opérations)
/packages/tag-format   format B, CRC, dérivation, vecteurs de test (TypeScript et Dart)
/docs                  SPECIFICATION.md, DECISIONS_ADR.md, POINTS_OUVERTS.md, sync_protocol.md,
                       adr_renumbering.yaml, CHANGEMENTS_2.0.md, procédures d'exploitation
/tools/contract-stability  contrôle de stabilité du contrat
/tools/edge-admin      commandes d'administration de la passerelle sur le site (V2)
/tools/dev-db          base de développement et de test
/tools/nfc-bench       banc de mesure NFC (prototype)
/reference             tableur illustratif (non normatif)
/.github/workflows     CI
```

Éléments V2 (ADR-43), qui NE DOIVENT PAS être créés en V1 : `/packages/nfc-sdk` (SDK de lecture pour les caisses tierces) et le mode TPE associé de `/apps/terminal`.

### 2.2 Règles d'architecture

1. **Point d'écriture unique.** Seule la fonction SQL `post_transaction` écrit dans `journal_transaction`, `posting` et `account_balance`. Le rôle applicatif NE DOIT PAS avoir `INSERT`, `UPDATE` ni `DELETE` sur ces trois tables. Il écrit les autres tables métier sous RLS, et seulement dans la limite des droits de `post-roles.sql`.
2. **Fonctions métier en base.** Les opérations sur les supports, lots, cautions, terminaux, sessions de vendeur et identifications DOIVENT passer par les fonctions SQL du schéma et des migrations (`activate_media`, `release_media`, `take_deposit`, `enroll_device`, etc.). Le code NestJS les appelle ; il ne réimplémente pas leurs règles. Une fonction `SECURITY DEFINER` fixe `search_path = public, pg_temp`, contrôle elle-même le prestataire, et n'est exécutable que par les rôles qui en ont besoin (`EXECUTE` retiré à `PUBLIC`, ADR-84).
3. **Isolation par prestataire.** Chaque transaction SQL de l'application DOIT commencer par `SELECT set_config('app.operator_id', '<uuid>', true)` (portée : la transaction), avec le prestataire de l'utilisateur ou du terminal authentifié. Un `SET` de session est interdit : avec un pool de connexions, il fuirait d'une requête à l'autre. La RLS est forcée sur les tables métier. Les écritures de niveau plateforme (prestataires, profils de législation, contrats et redevances de plateforme, configuration de niveau plateforme) passent par le rôle de base distinct `cashless_platform`, sur un second pool, dans une transaction qui ne pose jamais `app.operator_id` (ADR-80). Seule exception de découverte du tenant : la fonction de niveau plateforme `resolve_claim_code`, qui ne rend que le prestataire, l'organisateur et l'événement d'un code imprimé (ADR-244, §13.1).
4. **Idempotence partout.** Toute opération qui écrit DOIT porter une clé d'idempotence (§10.2).
5. **Types partagés.** Les types TypeScript et Dart DOIVENT être générés depuis `openapi.yaml` (`generate.mjs`, `generate-dart.sh`), jamais écrits à la main. Les clients HTTP ne sont pas générés : chaque app Flutter écrit un client mince sur un transport abstrait `ApiTransport`, à partir des types générés (ADR-261, ADR-290 K11).
6. **Région paramétrable.** La région AWS DOIT être un paramètre de déploiement, par prestataire. Les sauvegardes DOIVENT être copiées dans une seconde région. Région retenue à titre provisoire : **Paris (`eu-west-3`)** (ADR-65), sous réserve de la mesure de latence depuis Dakar et de l'avis du juriste ; la seconde région des sauvegardes reste à choisir. Le code NE DOIT PAS supposer une région particulière.
7. **Horodatage.** Toutes les dates sont stockées en `timestamptz` UTC. L'affichage utilise `event.timezone`.
8. **Pile logicielle.** Pas d'ORM ; erreurs au format RFC 9457 ; pagination par curseur ; versions et bibliothèques de `docs/08-pile-logicielle.md` (ADR-78).

### 2.3 Processus à droits séparés

Un seul code, plusieurs processus. Chaque processus a son point d'entrée, ses seuls modules, ses seuls ports de clés et son propre rôle de base ; une faille d'un processus n'atteint pas les droits d'un autre. Chaque opération du contrat porte `x-process` (ADR-83). Un test d'architecture vérifie qu'aucun module ne charge un port ou un secret qui ne lui revient pas.

| Processus (point d'entrée) | Rôle de base | Droits sur les clés et secrets | Rôle |
|---|---|---|---|
| API publique (`main.ts`) | `cashless_app` | Aucun port de clé de bracelet (ni `kms:Decrypt` ni `kms:GenerateMac`) ; ne lit ni `media.pwd_pack_enc` ni les clés de données chiffrées (ADR-84) | Toutes les routes publiques et de terminal, sauf celles des processus ci-dessous |
| Clés de bracelet (`main.tag-keys.ts`) | `cashless_tagkeys` | `kms:Decrypt` sur la clé d'emballage | Sert `POST /media/auth-keys` |
| Personnalisation (`main.personalization.ts`) | `cashless_perso` | `kms:GenerateMac` sur la clé de dérivation ; `kms:GenerateDataKey` sur la clé d'emballage | Inscription des bracelets personnalisés, travaux de clé approuvés à deux (ADR-102) |
| Contrôle quotidien (`main.tag-check.ts`) | `cashless_tagcheck` | `kms:GenerateMac` et `kms:Decrypt`, pour recalculer un échantillon et comparer (§7.4) | Contrôle des mots de passe |
| Contenu des snapshots (`main.snapshot-content.ts`) | `cashless_snapcontent` | `kms:Decrypt`, `kms:GenerateDataKey` | Prépare le brouillon non signé d'un snapshot (ADR-137) |
| Signature des snapshots (`main.snapshot-signer.ts`) | `cashless_snapsign` | `kms:Sign` seul | Vérifie, signe et publie le snapshot (ADR-137, ADR-138) |
| PIN des vendeurs (`main.vendor-pin.ts`, boucle locale) | `cashless_pin` | `VENDOR_PIN_SECRET` ; seul à lire l'empreinte d'un PIN de vendeur | Vérifie le PIN, ouvre la session de vendeur ; appel de l'API signé (HMAC, anti-rejeu) (ADR-121, ADR-217). Vérifie aussi le code d'activation et le changement de PIN des vendeurs (ADR-277) |
| Interrogation des PSP (`main.psp-poller.ts`) | `cashless_app` | Secrets des configurations PSP | Suivi des recharges PSP sans webhook |
| Maintenance (`main.maintenance.ts`) | `cashless_maint` | Aucun | Purges, contrôles permanents, alertes d'exploitation (ADR-198, ADR-199) |
| Passerelle locale (`apps/gateway`, `main.edge.ts`) — V2, désactivée en V1 (ADR-304) | `cashless_edge` | Clés du site (ADR-155, ADR-167, ADR-168) | §9.7 |
| Administration des clés (`main.key-admin.ts`, commande lancée à la demande) | `cashless_keyadmin` | Création et désactivation d'une clé du KMS | Hors des processus permanents (ADR-83) |
| Outils d'exploitation | `cashless_claimadmin`, `cashless_edgeadmin` | Selon l'outil | Réémission des codes de rattachement (ADR-228) ; inscription d'une passerelle (`tools/edge-admin`, ADR-160, ADR-221) |

L'aiguillage d'une route vers son processus relève de l'exploitation (OP-N45).

## 3. Acteurs, entités et droits

### 3.1 Hiérarchie

```mermaid
flowchart TD
  P[Plateforme] --> O1[Prestataire cashless<br/>tenant]
  P --> O2[Prestataire cashless<br/>tenant]
  O1 --> G1[Organisateur]
  G1 --> E1[Événement<br/>devise, configuration]
  G1 --> M1[Commerçant interne]
  G1 --> M2[Commerçant externe]
  M1 -. participation .-> E1
  M2 -. participation .-> E1
  M2 --> POS[Point de vente<br/>terminaux]
```

| Entité | Table | Rattachement | Rôle |
|---|---|---|---|
| Plateforme | `party` (`PLATFORM`) | Racine | Éditeur du logiciel ; perçoit une redevance sur chaque prestataire ; gère les profils de législation (ADR-81), le serveur d'identité (ADR-289) et le compte SMS de la plateforme (ADR-288) |
| Prestataire | `party` (`OPERATOR`) | Plateforme | **Unité d'isolation (tenant).** Fournit bracelets et terminaux ; perçoit ses frais. Son code public est dans `operator_public_code` (ADR-244, ADR-290 K9) |
| Organisateur | `party` (`ORGANIZER`) | Prestataire | Émetteur des crédits par défaut ; perçoit commissions, droits de place, frais festivaliers, casse ; crée ses commerçants (ADR-284) |
| Événement | `event` | Organisateur | Porte la devise, la configuration, le détenteur des fonds |
| Commerçant | `party` (`MERCHANT`) | **Organisateur**, par `party.parent_id`, obligatoire pour tout commerçant (ADR-284, ADR-290 K2) | Regroupe un ou plusieurs points de vente. Participe aux seuls événements de son organisateur, via `merchant_participation` (`INTERNAL` ou `EXTERNAL`) ; la base refuse une participation à l'événement d'un autre organisateur. Un même commerçant chez deux organisateurs est deux commerçants distincts. Pas d'entité « zone » |
| Point de vente | `point_of_sale` | Participation | Porte les terminaux |
| Terminal | `device` | Prestataire, affecté à un événement et, sauf guichet, à un point de vente | Encaisse, recharge (§8.1) |
| Vendeur | `vendor` | Commerçant ; habilité sur un ou plusieurs de ses points de vente, à défaut sur tous (ADR-277) | Encaisse sur un terminal, dans une session ouverte en ligne |
| Festivalier | `party` (`CUSTOMER`), facultatif | Prestataire | Titulaire d'un ou plusieurs portefeuilles. Un festivalier qui fréquente deux prestataires a deux comptes (ADR-244) |
| Portefeuille | `wallet` | Grand livre | Droit du festivalier ; séparé du support |
| Support | `media` | Portefeuille (via `media_assignment`) | Bracelet NFC, ou badge d'un lot `POOL` ; simple identifiant, sans montant. Le QR n'est pas un support : il paie avec le portefeuille de l'app (§8.3) |

Chaque ligne métier DOIT porter `operator_id`. Les conditions d'un commerçant (commission, droit de place `pitch_fee`) sont portées par sa participation, jamais par le commerçant (ADR-81).

**Commerçant interne et externe** (ADR-284). Interne (`INTERNAL`) : recettes à l'organisateur, pas d'administrateur propre ; l'`ORGANIZER_ADMIN` gère son catalogue et ses vendeurs. Externe (`EXTERNAL`) : organisation tierce, recettes à elle, comptabilité séparée (compte `L-MCH` de sa participation, relevé, versement) ; l'`ORGANIZER_ADMIN` invite son premier `MERCHANT_ADMIN` par e-mail, qui gère ensuite ses vendeurs et PEUT inviter d'autres administrateurs du commerçant. `merchant_participation.link_type` et `payout_to` restent.

### 3.2 Rôles humains

Les personnes sont dans `app_user`, leurs rôles dans `role_assignment` (rôle, type de portée `PLATFORM`, `OPERATOR`, `ORGANIZER`, `EVENT` ou `MERCHANT`, objet de la portée, auteur, dates), sous RLS ; chaque attribution et chaque retrait est journalisé (`audit_log`). Le prestataire, le statut et les rôles d'une personne sont relus en base à chaque requête, jamais pris du jeton. Les vendeurs (`vendor`) et les festivaliers (`customer_identity`) ont leurs propres tables et ne passent pas par le serveur d'identité.

| Rôle | Portée | Peut |
|---|---|---|
| `PLATFORM_ADMIN` | Plateforme | Gérer les prestataires, les contrats plateforme–prestataire, la redevance, la supervision globale ; écrire les profils de législation (ADR-81) ; configurer le serveur d'identité (ADR-289) et le choix du compte SMS (`sms_operator_choice`, ADR-288) |
| `OPERATOR_ADMIN` | Prestataire | Gérer ses organisateurs, les contrats, les index de clés, les plafonds maximaux ; lire les profils de législation ; demander et valider les versements dont il est le rôle (prestataire, plateforme : tableau ci-dessous) ; enregistrer le compte d'envoi des e-mails (ADR-287) et le mode SMS du prestataire (ADR-288). Ne crée ni code d'enrôlement (ADR-285), ni commerçant (ADR-284), ni vendeur (ADR-277), ni caissier (ADR-286), et n'attribue ni `SUPERVISOR`, ni `CASHIER`, ni `MERCHANT_ADMIN` (ADR-280) : `403 FORBIDDEN` (ADR-291, décision Q1 du 24/11/2026, `CHANGEMENTS_2.0.md` §12) |
| `ORGANIZER_ADMIN` | Organisateur | Gérer ses événements, ses commerçants (création, invitation du premier `MERCHANT_ADMIN` d'un commerçant externe, ADR-284), les catalogues, les terminaux et leurs codes d'enrôlement (seul à les créer, ADR-285), la politique hors ligne ; gérer les vendeurs d'un commerçant interne (ADR-277) ; créer, modifier, habiliter, réactiver et retirer les caissiers, et lui seul (ADR-286) ; donner le rôle `SUPERVISOR` sur ses événements (ADR-280) ; débloquer vendeurs et caissiers ; valider les versements ; consulter les relevés |
| `SUPERVISOR` | Événement (un ou plusieurs événements d'un même organisateur), jusqu'au passage en `CLOSED` ou un retrait plus tôt (ADR-280) | Sur tous les stands et guichets de son événement, jamais ailleurs. Valider sur place, par jeton d'approbation : annulation hors délai, caution rendue en espèces au-delà du plafond, achat « Autre » au-delà du plafond, sortie de liste noire, fermeture d'une session de caisse, déblocage d'un vendeur ou d'un caissier. Au back-office : lever un trou de séquence, importer le journal d'un terminal révoqué, sortir un bracelet de la liste noire (avec un second valideur), demander une annulation (`SALE_REVERSAL`, ADR-122), fermer une session de caisse (`closeCashSession`), consulter et débloquer vendeurs (`unlockVendor`, ADR-279) et caissiers (`unlockCashier`, ADR-286), prendre en charge les appels des stands (ADR-281). Ne gère ni vendeurs, ni caissiers, ni catalogues, ni commerçants, ni réglages, ni versements. Sur un terminal, il n'agit que par jeton d'approbation |
| `CASHIER` | Événement, jusqu'au passage en `CLOSED` (ADR-286) | Au guichet (`TOPUP_DESK`) : achats d'UV en espèces et en « Autre », cautions, restitutions, remplacements, identification d'un festivalier (KYC, §6.3), déclaration de perte (`reportMediaLost`, ADR-269), remise en stock d'un bracelet `POOL` (`reassignPoolMedia`, ADR-270). Compte du serveur d'identité sans accès au back-office. Une personne NE DOIT PAS être `CASHIER` et `SUPERVISOR` sur le même événement (contrainte en base, `409 CONFLICT_STATE`) |
| `MERCHANT_ADMIN` | Commerçant | Consulter ses ventes et relevés ; gérer ses vendeurs (création, habilitation par point de vente, réinitialisation, retrait, déblocage ; ADR-277, ADR-279) ; inviter d'autres administrateurs du commerçant (ADR-284) ; si l'organisateur l'autorise, gérer son catalogue ; régler `vendor_pin_mode` pour sa participation (ADR-277, ADR-291, décision Q2 du 24/11/2026) |
| `VENDOR` | Commerçant (fiche `vendor`, non attribuable par `grantRole`) | Encaisser sur un terminal de caisse ou TPE, dans une session ouverte en ligne par son PIN (§3.3) |
| `CUSTOMER` | Prestataire (`customer_identity`, non attribuable par `grantRole`) | App festivalier : portefeuille de l'app (achat d'UV, envoi vers un bracelet), soldes, historique, paiement QR, perte ; paiement et envoi confirmés par son code PIN (ADR-245, ADR-302) |
| `PERSONALIZER` | Prestataire | Poste de personnalisation des bracelets, et rien d'autre : seul à appeler `registerPersonalizedMedia` et `associateClaimCode` (ADR-85) |

**Qui attribue quoi** (`grantRole`, `revokeRole`). `PLATFORM_ADMIN` → `OPERATOR_ADMIN` ; `OPERATOR_ADMIN` → `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` et `PERSONALIZER` dans son prestataire (ADR-305) ; `ORGANIZER_ADMIN` → `SUPERVISOR` et `CASHIER` sur ses événements (ADR-280, ADR-286), `MERCHANT_ADMIN` sur ses commerçants. Personne ne s'attribue de rôle ni n'élargit ses propres droits ; le dernier `PLATFORM_ADMIN` ne peut pas être retiré. `SUPERVISOR` et `CASHIER` ne s'attribuent qu'avec la portée `EVENT`, un événement à la fois ; la portée `ORGANIZER` est refusée pour ces deux rôles (`422 VALIDATION_FAILED`). Les vendeurs sont créés par le `MERCHANT_ADMIN` du commerçant, ou par l'`ORGANIZER_ADMIN` pour un commerçant interne (ADR-291, décision Q1 du 24/11/2026). **Écart avec le dépôt** : `grantRole`, `createMerchant` et `createVendor` acceptent encore l'`OPERATOR_ADMIN`, et `grantRole` la portée `ORGANIZER` pour ces rôles ; le contrat et le code sont à aligner (restriction de droits, renforcement).

**Serveur d'identité** (ADR-289, ADR-290 K3, K4). Un seul pour toute la plateforme ; les comptes de chaque prestataire y sont séparés par `operator_id`. Il DOIT permettre : un compte sans e-mail obligatoire ; le code d'activation et ses trois méthodes d'envoi (`IN_PERSON`, `SMS`, `EMAIL`) ; la connexion par nom et PIN depuis un terminal authentifié ; le blocage après 5 PIN faux ; la révocation immédiate ; des rôles par événement ; des jetons liés au certificat du terminal (RFC 8705). Il est le seul émetteur des jetons de personne et des jetons d'approbation ; l'API ne signe ni les uns ni les autres.

### 3.3 Connexion du personnel sur un terminal

| Personne | Où | Ouverture | Vérification du PIN | Pendant une coupure |
|---|---|---|---|---|
| Vendeur | Caisse à catalogue, TPE | En ligne seulement, `openVendorSession` ; session liée au terminal, 12 h au plus (ADR-121, ADR-290 K1) | Par le processus `vendor-pin` (ADR-217). Le terminal ne reçoit **aucune empreinte** de PIN : `listTerminalVendors` ne rend que les vendeurs actifs habilités sur son point de vente, 100 au plus (ADR-277) | Déverrouillage d'une session déjà ouverte sur ce terminal, sur une empreinte de session (ADR-278) |
| Caissier | Guichet | En ligne seulement, `createStaffSession` : l'API fait vérifier le PIN par le serveur d'identité et rend le jeton délivré par celui-ci, lié au certificat du terminal, 12 h au plus ; il passe ensuite dans `X-Staff-Authorization` (ADR-113, ADR-286, ADR-290 K3) | Par le serveur d'identité. Le guichet reçoit `DeviceConfig.cashiers` (identifiant, nom, état `ACTIVE`, `TO_ACTIVATE` ou `LOCKED` avec l'heure de fin), sans empreinte | Comme le vendeur |
| Superviseur | Tout terminal de son événement | Jamais de session : jeton d'approbation (`createApprovalToken`, ADR-265) | Par le serveur d'identité | Aucune approbation sans réseau |

- **PIN.** 6 chiffres. Les PIN trop simples sont refusés (`422 PIN_TOO_WEAK`) : six chiffres identiques, suites croissantes ou décroissantes, et une liste de refus d'au moins 20 codes courants tenue par le serveur (ADR-277, ADR-286).
- **Choix du PIN d'un vendeur** (`vendor_pin_mode`, §4.2, ADR-277). `GENERATED` (défaut) : le serveur tire le PIN à la création et à chaque réinitialisation, l'affiche une seule fois à l'administrateur ; le vendeur ne le change pas. `SELF_CHOSEN` : le vendeur est créé sans PIN ; le serveur tire un code d'activation de 8 chiffres (usage unique, 72 h, 5 essais), affiché une seule fois ; à sa première connexion, en ligne, le vendeur saisit ce code puis choisit son PIN (`activateVendor`) ; il PEUT ensuite le changer en ligne (`changeVendorPin`, un ancien PIN faux compte comme un essai faux). L'administrateur ne tape jamais le PIN d'un vendeur (`VendorCreate.pin` retiré). Un changement de mode vaut pour les créations et réinitialisations suivantes.
- **Premier accès d'un caissier** (`cashier_access_method`, ADR-286). Code d'activation de 8 chiffres (usage unique, 72 h, 5 essais), vérifié en ligne, jamais envoyé aux guichets, remis en personne au back-office ou envoyé par SMS (ADR-288) ou e-mail (ADR-287). `resendCashierAccess` en envoie un nouveau, annule le précédent et retire le PIN existant.
- **Blocage.** 5 PIN faux bloquent la personne côté serveur, sur tous les terminaux : jusqu'au déblocage pour un vendeur, 15 min pour un caissier. `unlockVendor` et `unlockCashier` lèvent le blocage sans toucher au PIN, au back-office ou sur le terminal avec un jeton d'approbation ; celui qui débloque n'est jamais la personne bloquée ; chaque déblocage est audité (ADR-279, ADR-286).
- **Empreinte de session** (ADR-278). À l'ouverture d'une session, le terminal calcule une empreinte argon2id du PIN saisi, avec un sel tiré pour l'occasion, et la garde dans sa base chiffrée ; elle est effacée à la fin de la session (déconnexion, 12 h, retrait, révocation). Le verrouillage par inactivité ne ferme pas la session ; en ligne, le PIN de déverrouillage est vérifié par le serveur, pendant une coupure sur l'empreinte de session ; 5 PIN faux hors ligne ferment la session sur ce terminal et sont déclarés au signal de vie suivant.
- **Retrait.** Un vendeur désactivé (`setVendorStatus`) ou un caissier retiré ne peut plus ouvrir de session ; sa session ouverte est refusée à la requête suivante (`401`). Une opération déjà envoyée se termine. Hors ligne, une opération faite dans une session ouverte avant le retrait est acceptée (jugée sur la configuration détenue, sync_protocol §7.2).
- **Vendeur sur les opérations.** Chaque vente, annulation, QR commerçant et opération hors ligne porte le vendeur de la session ; en ligne, le serveur vérifie qu'il est actif et habilité sur le point de vente du terminal (`403 VENDOR_NOT_ALLOWED`) (ADR-277).
- **Relève au guichet.** Une session de caisse appartient à qui l'a ouverte ; les opérations en espèces ne désignent qu'une session du caissier connecté (`409 CONFLICT_STATE`). À la relève, le sortant compte, un superviseur ferme (`closeCashSession`), l'entrant ouvre une nouvelle session (ADR-286).

### 3.4 Double validation

Les actions suivantes DOIVENT être validées par une seconde personne, distincte de l'auteur, et journalisées (auteur, valideur, date, avant, après) :

- versement : validation d'un versement préparé par le système, puis confirmation par une ou deux personnes selon `payout_confirmation_mode` ; `PAYOUT_FAILED`, qui recrédite le droit, par une personne distincte de celles qui ont validé et confirmé (ADR-214, ADR-296) ; le dépôt sert encore la préparation par une personne et la validation par une seconde (ADR-204), à aligner ;
- écriture manuelle (`source = BACKOFFICE` : `ADJUSTMENT`, `ANOMALY_RESOLUTION`, indemnisation d'un commerçant) ; la base exige `approved_by` différent de `created_by` ;
- changement de plafond hors ligne ou réglementaire ; nouvelle version d'un profil de législation qui change un plafond (ADR-81) ;
- passage d'un événement en `LIVE`, en `SETTLING` et en `CLOSED` (ADR-305) ; pendant `LIVE`, tout changement de réglage, de participation ou de règle de frais ; toute version de contrat après la première (ADR-82) ;
- création, rotation ou retrait d'une clé (ADR-102) ;
- activation ou suspension d'une configuration PSP (S26, auteur et valideur) ;
- sortie de liste noire (`reinstate_media`, refusée par la base si auteur = valideur) ;
- levée d'un trou de séquence (`waive_seq_gap`, opération `waiveSeqGap` ; contrainte du registre) ;
- reprise forcée de l'autorité de débit (`force_central_authority`, V2 : passerelle, ADR-304) ;
- annulation d'une vente au back-office (`SALE_REVERSAL`, ADR-122, ADR-129) ; déblocage d'un portefeuille après contestation (`WALLET_UNBLOCK`) (ADR-133) ;
- révocation d'une identification (`revokeKycVerification`, ADR-227) ;
- caution rendue en espèces au guichet au-delà de `event.deposit_cash_return_single_max` (§7.9, ADR-190) ;
- fermeture d'une session de caisse, par un `SUPERVISOR` qui n'a fait aucun comptage de la session (ADR-286) ;
- achat d'UV au guichet en moyen « Autre » au-delà de `event.other_payment_supervisor_threshold` (ADR-293).

**Transport de la seconde validation par l'API (ADR-74).** Le valideur vient toujours d'une authentification de la seconde personne. L'API NE DOIT JAMAIS prendre le valideur dans le corps de la requête : un champ `approved_by` reçu est ignoré. La base exige toujours valideur ≠ auteur (contraintes existantes). Deux mécanismes, selon le lieu :

1. **Sur le terminal : jeton d'approbation sur place** (immédiat, les deux personnes sont présentes). La seconde personne saisit son identifiant et son code personnel sur le même terminal ; le terminal appelle `createApprovalToken`, l'API fait vérifier le code par le serveur d'identité (authentification renforcée) et rend le jeton signé par celui-ci (ADR-265, ADR-290 K4) :
   - durée de vie 5 min, usage unique (`jti` mémorisé jusqu'à l'expiration, `approval_token_use`) ;
   - lié à l'action précise : `sub` = valideur, `act` = nom de l'opération (`operationId`), `act_hash` = SHA-256 de la requête canonique (méthode, chemin, corps en JSON canonique JCS, RFC 8785, sans le jeton) ;
   - envoyé dans l'en-tête `X-Approval-Token`.

   Le serveur DOIT vérifier la signature, l'expiration, que le `jti` n'a pas servi, `act` et `act_hash`, `sub` ≠ appelant et le rôle du valideur (`SUPERVISOR` de l'événement, ou `ORGANIZER_ADMIN`) ; le valideur transmis à la base est le `sub` du jeton. Aucun jeton dont le valideur est la personne connectée sur le terminal. Jeton absent alors qu'il est requis : `403 APPROVAL_REQUIRED`. Jeton invalide, expiré, déjà utilisé, d'une autre action ou de la même personne : `403 APPROVAL_INVALID`. Opérations concernées :
   - caution rendue en espèces au guichet au-delà de `event.deposit_cash_return_single_max` (§7.9) : `releaseMedia` ;
   - annulation d'une vente hors de la fenêtre du terminal ou d'un autre vendeur (`SUPERVISOR` seul, ADR-122) ;
   - sortie de liste noire faite sur place au guichet (`reinstate_media`, rôle `SUPERVISOR`), quand l'opération sera ajoutée au contrat ;
   - fermeture d'une session de caisse au guichet (`closeCashSession`, ADR-286, ADR-290 K4) ;
   - achat d'UV en « Autre » au-delà de `event.other_payment_supervisor_threshold` (`SUPERVISOR`, ADR-293) ;
   - déblocage d'un vendeur (`unlockVendor`, ADR-279) ou d'un caissier (`unlockCashier`, ADR-286) sur le terminal bloqué.
2. **Au back-office : demande puis approbation** (asynchrone). L'appel d'une opération à deux personnes ne l'exécute pas : il crée une demande (`approval_request` : action, objet visé, paramètres exacts figés, auteur, expiration 24 h) et répond `202 Accepted` avec la demande `PENDING`. Une seconde personne connectée l'approuve (`approveApprovalRequest`) ou la refuse (`rejectApprovalRequest`, note obligatoire). À l'approbation, le serveur appelle `decide_approval_request(demande, sub de SA session, true, note)`, puis exécute l'action une seule fois, avec ce valideur et les paramètres figés ; la demande passe `EXECUTED` (avec le résultat, masqué comme les paramètres, ADR-211) ou `FAILED` (avec la raison). Demande expirée, déjà décidée ou décidée par son auteur : `CL023`, `409 APPROVAL_INVALID`. Le valideur DOIT avoir le rôle exigé pour l'action, sur la même portée (sinon `403 FORBIDDEN`). Une demande de niveau plateforme n'a pas de prestataire et n'est décidée que par un autre `PLATFORM_ADMIN`, dans une session du rôle `cashless_platform` (ADR-80). Actions (`approval_request.action`, liste fermée du schéma ; correspondance complète : schéma `ApprovalAction` de `openapi.yaml`) :

| Action | Opération | Rôle exigé (auteur et valideur) |
|---|---|---|
| `PAYOUT` | Versement : validation d'un versement préparé par le système (dépôt : `requestPayoutBatch`), confirmation (`confirmPayout`) | Celui qui paie (ADR-306, remplace ADR-296 point 2) : `ORGANIZER_ADMIN` pour les commerçants, toujours ; `OPERATOR_ADMIN` pour l'organisateur quand le prestataire ou un tiers détient l'argent du guichet ; système pour un versement à soi-même ; **`PLATFORM_ADMIN` pour la redevance** (le prestataire vire et confirme) ; celui qui paie pour la compensation (§11.4, §11.5). Dépôt : `OPERATOR_ADMIN` pour la plateforme, lot mixte à deux rôles (ADR-204), à aligner |
| `ADJUSTMENT`, `ANOMALY_RESOLUTION` | Écriture manuelle (`source = BACKOFFICE`), indemnisation d'un commerçant | Grand livre d'un événement : `ORGANIZER_ADMIN` de l'événement ; grand livre de l'app : `OPERATOR_ADMIN` (ADR-305) |
| `WALLET_UNBLOCK` | Déblocage d'un portefeuille de l'app après contestation (`requestWalletUnblock`, ADR-133) | `OPERATOR_ADMIN` (ADR-304) |
| `PSP_CONFIGURATION` | Activation ou suspension d'une configuration PSP (`requestPspConfigurationChange`, S26) | `OPERATOR_ADMIN` (ADR-300, ADR-305) |
| `APP_PSP_SELECTION` | Changement de la configuration PSP d'un moyen de l'app (`setAppPspSelection`, à ajouter au contrat ; ADR-303, remplace `EVENT_PSP_SELECTION` et `setEventPspSelection`) | `OPERATOR_ADMIN` |
| `EVENT_GO_LIVE` | Passage d'un événement en `LIVE` (`transitionEventStatus`) | `ORGANIZER_ADMIN` (ADR-82) |
| `EVENT_SETTLE`, `EVENT_CLOSE` | Passage d'un événement en `SETTLING`, puis en `CLOSED` (`transitionEventStatus`) | `ORGANIZER_ADMIN` (ADR-305) |
| `EVENT_SETTINGS_CHANGE`, `EVENT_OPERATOR_SETTINGS_CHANGE` | Réglages d'un événement `LIVE` (`updateEvent`), de l'organisateur ou du prestataire | Rôle qui règle le réglage (ADR-82) |
| `PARTICIPATION_CHANGE` | Participation d'un événement `LIVE` (`createParticipation`, `updateParticipation`) | `ORGANIZER_ADMIN` |
| `FEE_RULE_CHANGE` | Règle de frais d'un événement `LIVE` (`createFeeRule`, `replaceFeeRule`) | Rôle de la règle |
| `CONTRACT_VERSION` | Nouvelle version d'un contrat prestataire–organisateur (`createOrganizerContractVersion`) | `OPERATOR_ADMIN` |
| `PLATFORM_CONTRACT_VERSION` | Nouvelle version d'un contrat plateforme–prestataire (`createPlatformContractVersion`) | `PLATFORM_ADMIN` (niveau plateforme) |
| `JURISDICTION_LIMITS_CHANGE` | Version d'un profil de législation qui change un plafond (`createJurisdictionProfileVersion`) | `PLATFORM_ADMIN` (niveau plateforme, ADR-81) |
| `TAG_KEY_CREATE`, `TAG_DEK_ROTATE`, `TAG_KEY_RETIRE` | Travaux de clé (`requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`) | `OPERATOR_ADMIN` (ADR-102) |
| `REINSTATE_MEDIA` | Sortie de liste noire depuis le back-office (`requestMediaReinstatement`) | `SUPERVISOR` |
| `WAIVE_SEQ_GAP` | Levée d'un trou de séquence (`waiveSeqGap`) | `SUPERVISOR` |
| `DEVICE_JOURNAL_IMPORT` | Import du journal d'un terminal révoqué (`importDeviceJournal`) | `SUPERVISOR` |
| `FORCE_CENTRAL_AUTHORITY` | Reprise forcée de l'autorité de débit (`requestDebitAuthorityChange`, `force = true`) ; V2, sans objet sans passerelle (ADR-304) | `OPERATOR_ADMIN` |
| `KYC_REVOCATION` | Révocation d'une identification (`revokeKycVerification`) | `OPERATOR_ADMIN` ou `ORGANIZER_ADMIN` (ADR-227) |
| `SALE_REVERSAL` | Annulation d'une vente au back-office (`reversePayment`, source `BACKOFFICE`) | Demandée par un `SUPERVISOR` ou un `ORGANIZER_ADMIN` de l'événement de la vente, approuvée par une seconde personne qui a l'un de ces deux rôles sur l'événement (ADR-122, ADR-129, ADR-305) |

Le changement de plafond hors ligne suit le même flux : action `OFFLINE_LIMITS_CHANGE` (à ajouter par migration), opérations `setOfflineCeiling` (`OPERATOR_ADMIN`), `setOrganizerOfflinePolicy` et `setEventOfflinePolicy` (`ORGANIZER_ADMIN`) (ADR-305).

## 4. Configuration

### 4.1 Cascade

La configuration se résout du plus général au plus précis : **plateforme → prestataire → organisateur → événement → participation du commerçant**. La valeur la plus précise l'emporte. Chaque niveau est versionné (`config_version` : `scope_type`, `scope_id`, `version`, `valid_from`, `settings`). Contrats, règles de frais, versions de configuration et profils de législation ne se modifient jamais en place : on crée une nouvelle version (ADR-81).

Un réglage est stocké soit dans une colonne de `event` (bornée aussi par un `CHECK` de la base), soit dans `config_version.settings`. Le **catalogue des réglages** (`apps/api/src/configuration/settings-catalog.ts`) fixe pour chaque clé : son stockage, les niveaux où elle s'écrit, son type et ses bornes, son défaut et **le rôle qui la règle**. Un test compare les bornes du catalogue à celles de la base ; une borne ne se change qu'aux deux endroits, par une migration. Règles (ADR-82) :

- un réglage n'est modifiable que par le rôle qui le règle ; un rôle englobant ne s'y substitue pas (`403 FORBIDDEN`) ; une requête qui mêle des réglages de deux rôles est refusée (`422`) ; la plateforme et le prestataire règlent leur propre niveau ;
- sans date demandée, une version prend effet « maintenant » à l'horloge de la base, jamais avant celle qu'elle suit ; la perdante de deux écritures simultanées d'un même niveau reçoit `409 CONFLICT_STATE` ; une opération datée d'avant la première version d'un événement prend cette première version ;
- pendant `LIVE`, réglages, participations et règles de frais passent par deux personnes (§3.4) ; au-delà de `LIVE`, ils ne se modifient plus (`409`) ;
- **exception nommée** : `vendor_pin_mode` est réglé par l'`ORGANIZER_ADMIN` au niveau de l'événement et par le `MERCHANT_ADMIN` au niveau de sa participation, sans seconde personne même pendant `LIVE` (il ne touche pas l'argent et ne vaut que pour les PIN créés ou réinitialisés ensuite) (ADR-277, ADR-291, décision Q2 du 24/11/2026) ;
- certains attributs ne se modifient que tant que l'événement est `DRAFT` (`funds_holder`, `funds_holder_party_id`, `issuer`, `deposit_policy`, ADR-305).

Le **profil de législation** (`jurisdiction_profile`, par pays, versionné, de niveau plateforme : écrit par le `PLATFORM_ADMIN`, lu par les prestataires, ADR-81) fixe des bornes que la cascade NE DOIT PAS franchir. Une configuration qui les viole DOIT être refusée à l'enregistrement, avec un message qui cite la règle. Exemple : si la loi impose que la casse aille à un compte légal, un événement réglé autrement est refusé. Les valeurs provisoires (§17.2) sont rendues avec la personne qui doit les confirmer (`provisional_fields`), jamais présentées comme validées. Le profil porte aussi les modes de l'app permis dans le pays (`app_modes_allowed`, §6.7) et le délai par défaut des versements (`default_payout_delay`, `default_payout_day_type`, §11.4), ADR-306.

Chaque transaction DOIT enregistrer la version de configuration qui a servi à la calculer (paramètre `p_config_version` de `post_transaction`, stocké dans `journal_transaction.config_version_id`) ; chaque ligne de frais DOIT enregistrer sa règle (champ `fee_rule_id` de la ligne, stocké dans `posting.fee_rule_id`), sauf les lignes de crédit de `OPERATOR_FEE`, les droits de place et les cautions (ADR-82).

### 4.2 Paramètres

« Réglé par » désigne le rôle du catalogue des réglages (§4.1). Les réglages de fonctionnement des terminaux (délais, signal de vie, fenêtre d'annulation, conservation locale, inactivité) sont en §9.8.

| Paramètre | Niveau (stockage) | Réglé par | Valeurs | Défaut | Effet |
|---|---|---|---|---|---|
| `customer_app_mode` | Prestataire (cascade) | Prestataire, parmi `jurisdiction_profile.app_modes_allowed` (ADR-306) | `NONE`, `MEDIA_TOPUP`, `MEDIA_TOPUP_QR`, `APP_WALLET` | Le plus large permis par le pays | Usages de l'app festivalier (§6.7). Tant que l'avis écrit du juriste manque, le profil du pays ne permet que `NONE` (§6.5). Remplace `app_wallet_enabled` |
| `app_load_allowed` | Événement (cascade) | Organisateur (ADR-306) | Booléen | Vrai | Achat ou envoi depuis l'app vers les bracelets de l'événement, si `customer_app_mode` le permet (§6.7) |
| `app_qr_allowed` | Événement (cascade) | Organisateur (ADR-306) | Booléen | Vrai | Paiement par QR aux stands de l'événement, si `customer_app_mode` le permet (§6.7) |
| `funds_holder` | Événement (colonne, `DRAFT` seulement) | Organisateur | `ORGANIZER`, `OPERATOR`, `THIRD_PARTY` | **Aucun : choix obligatoire** | Titulaire des comptes d'argent (`A-*`), donc qui verse. La colonne `event.funds_holder` fait foi ; ce n'est pas un réglage de la cascade (§4.4). `THIRD_PARTY` exige `funds_holder_party_id` (ADR-81) |
| `issuer` | Événement (colonne, `DRAFT` seulement, ADR-81) | Organisateur | `ORGANIZER`, `OPERATOR` | `ORGANIZER` | Qui doit les crédits aux festivaliers ; détermine le régime légal |
| `lost_media_policy` | Événement (colonne) | Organisateur | `END_OF_LIFE`, `REACTIVATE` | `END_OF_LIFE` | Sort d'un bracelet perdu puis retrouvé |
| `deposit_cash_return_single_max` (ex-`cash_refund_single_max`, ADR-305) | Événement (colonne) | Organisateur, dans la limite de `deposit_cash_return_single_max_cap` | Montant ≥ 0 (unités mineures) | 50 000 XOF | Caution rendue en espèces au guichet : une seule personne jusqu'à ce montant, deux au-delà (§7.9, ADR-190, ADR-302) |
| `deposit_cash_return_single_max_cap` | Prestataire (cascade) | Prestataire | Montant ≥ 0 | Aucun | Maximum de `deposit_cash_return_single_max` pour les événements du prestataire |
| `other_payment_proof_threshold` | Événement (colonne) | Organisateur (ADR-293) | Montant ≥ 0 | 10 000 XOF | Achat d'UV en « Autre » au guichet : au-dessus, preuve exigée (photo du reçu ou quatre derniers caractères de la référence) (§8.5) |
| `payout_delay` | Relation (cascade : plateforme pour la plateforme et les prestataires, prestataire pour ses organisateurs, organisateur pour ses commerçants) | Selon la relation (ADR-295) | 0 (juste après la fin) ou N jours | Profil du pays (`default_payout_delay`) : 3 au départ (ADR-306) | Délai entre la fin de l'événement et la date du versement (§11.4) |
| `payout_day_type` | Comme `payout_delay` | Comme `payout_delay` | `BUSINESS`, `CALENDAR` | Profil du pays (`default_payout_day_type`) : `BUSINESS` au départ (ADR-306) | Jours ouvrés (calendrier du pays) ou calendaires (§11.4) |
| `payout_confirmation_mode` | Comme `payout_delay` | Comme `payout_delay` (ADR-296) | `ONE_PERSON`, `TWO_PERSONS` | `ONE_PERSON` | Nombre de personnes qui confirment un virement (§11.4) |
| `upward_dispute_mode` | Relation plateforme–prestataire et prestataire–organisateur | Celui qui reçoit l'argent (ADR-297) | `NONE`, `CONTEST`, `BLOCK` | `CONTEST` | Contestation d'un versement par celui qui paie ; `BLOCK` levé après 15 jours sauf prolongation (§11.4) |
| `internal_payout_destination` | Participation `INTERNAL` | Organisateur (ADR-295) | `ORGANIZER`, `SEPARATE` | `ORGANIZER` | Stand interne : ajouté au versement de l'organisateur ou versé à part (§11.4) |
| `other_payment_supervisor_threshold` | Événement (colonne) | Organisateur (ADR-293) | Montant ≥ 0 | 50 000 XOF | Achat d'UV en « Autre » au guichet : au-delà, validation sur place par un superviseur (§3.4, §8.5) |
| `tap_replay_window_seconds` | Événement (colonne) | Prestataire | 0 à 600 s (0 = désactivé) | 120 s | Délai dans lequel un renvoi réseau de la même lecture est reconnu (§7.6, ADR-50) |
| `spend_order` | Plateforme à événement (cascade) | Organisateur | `PROMO_FIRST`, `PAID_FIRST` | `PROMO_FIRST` | Ordre de débit entre crédits offerts et payés |
| `deposit_policy` | Événement (colonne, `DRAFT` seulement, ADR-305) | Organisateur (ADR-302) | `REFUNDABLE`, `NONE`, `NON_REFUNDABLE` | `REFUNDABLE` | Caution des bracelets : rendue au retour (mode D seulement), pas de caution, ou jamais rendue (prix du bracelet) (§7.9) |
| `sync_deadline_hours` | Événement (colonne) | Prestataire | Heures, 1 à 720 | 72 | Date limite de synchronisation = fin de l'événement (`ends_at`, à défaut passage en `CLOSING`) + ce délai (`event_sync_deadline`, ADR-73, §12.1) |
| `card_topup_daily_max_per_card` | Prestataire | Prestataire | Montant | 100 000 | Achat d'UV par carte dans l'app : plafond par carte et par jour (ADR-77, §11.1) ; réglage du prestataire, faute d'événement (ADR-302) |
| `card_alert_cards_per_wallet` | Prestataire | Prestataire | Nombre, 2 à 20 | 3 | Alerte `CARD_VELOCITY` à partir de ce nombre de cartes sur un portefeuille (ADR-77) |
| `customer_fee_mode` | Moyen de l'app (`app_psp_selection`, par moyen et par devise) | Prestataire | `SURCHARGE`, `SERVICE_FEE` | `SURCHARGE` | Frais d'un achat d'UV dans l'app (ADR-305). `SURCHARGE` : les frais du PSP, calculés par la règle du moyen, s'ajoutent au prix (10 100 FCFA payés pour 10 000 UV), sans taxe. `SERVICE_FEE` : des frais de service du prestataire (règle de portée `APP_PSP_SELECTION`, 0 % possible) sont déduits du montant et taxés ; le prestataire supporte les frais réels du PSP. Remplace `psp_fee_bearer` |
| `vendor_pin_mode` | Événement et participation (cascade) | Organisateur pour l'événement ; `MERCHANT_ADMIN` pour sa participation (ADR-277, ADR-291) | `GENERATED`, `SELF_CHOSEN` | `GENERATED` | Qui choisit le PIN d'un vendeur (§3.3, ADR-277) |
| `cashier_access_method` | Événement | Organisateur (ADR-291) | `IN_PERSON`, `SMS`, `EMAIL` | `IN_PERSON` | Remise du code d'activation d'un caissier (§3.3, ADR-286). `EMAIL` n'est proposé que si le prestataire a un compte d'envoi actif (ADR-287) |
| `enrollment_max_failures_per_hour` | Prestataire (cascade) | Prestataire | 3 à 20 | 6 | Codes d'enrôlement faux par heure ; au-delà, `429` par adresse et par clé de terminal, en plus des limites d'ADR-117 (ADR-285) |
| `enrollment_alert_failures_per_hour` | Prestataire (cascade) | Prestataire | 5 à 200 | 20 | Au-delà, alerte au prestataire et aux organisateurs qui ont des codes valides, et audit (ADR-285) |
| `branding` | Prestataire, organisateur, événement (cascade) | Rôle du niveau (organisateur pour l'événement) | Nom, logo, couleur principale | Aucun : marque de la plateforme | Habillage de l'app festivalier, renvoyé avec les portefeuilles. Logo et couleur contrôlés à l'enregistrement (taille, contraste WCAG AA), logo réhébergé par la plateforme ; l'habillage ne sert jamais de preuve sur un écran de paiement (ADR-243) |
| `app_listing` | Événement (cascade) | Organisateur | Visible ou retiré | Visible | Présence de l'événement dans la liste publique de l'app festivalier (`listPublicEvents`, ADR-244) |
| `sms_operator_choice` | Plateforme (cascade) | Plateforme | `PLATFORM_ONLY`, `OPERATOR_CHOICE` | `PLATFORM_ONLY` | Si les prestataires peuvent utiliser leur propre compte SMS (ADR-288) |
| `sms_mode` | Prestataire (cascade) | Prestataire | `PLATFORM`, `OWN` (si `OPERATOR_CHOICE`) | `PLATFORM` | Compte d'envoi des SMS du personnel (codes d'activation des caissiers). Repasse à `PLATFORM` si la plateforme revient à `PLATFORM_ONLY` (ADR-288). Distinct de la chaîne des codes des festivaliers (ADR-66, ADR-229) |
| `breakage_destination` | Législation | Plateforme | `ORGANIZER`, `OPERATOR`, `LEGAL_ACCOUNT` | Selon le profil | Destination de la casse des UV des bracelets non consommées à la fin de l'événement. `ORGANIZER` : partage selon `breakage_organizer_bps` du contrat ; `OPERATOR` : 100 % au prestataire (ADR-205) ; `LEGAL_ACCOUNT` : compte `L-LEGAL-CASSE`. `NONE` est retirée : les UV d'un bracelet ne restent jamais dues (ADR-302) |
| `offline_policy` | Organisateur, événement, terminal | §9.3 | §9.3 | Hors ligne interdit | Autorisation et plafonds du hors ligne. Toujours interdit sur iOS (§1.3) |
| Plafonds réglementaires | Législation | Plateforme | §6.3 | Provisoires, §6.5 et §17.2 | Refus des recharges au-delà ; un changement exige deux personnes (`JURISDICTION_LIMITS_CHANGE`) |
| Taxes et arrondis | Législation (`rules`) | Plateforme | Taux en points de base, mode d'arrondi | 18 %, arrondi §5.5 (OP-N3) | Lignes de taxe |
| Durée de conservation des données | Législation (`rules`) | Plateforme | Jours | Voir OP-N12 | Purge ou anonymisation (§13.5) |

Les montants par défaut sont donnés en XOF ; pour une autre devise, la plateforme fixe le défaut dans le profil de législation. `wallet_scope` est retiré (un grand livre par événement, toujours ; ADR-302, ADR-305). Les réglages ajoutés en 2.0 (`vendor_pin_mode` à `sms_mode`, `customer_fee_mode`) ne sont pas encore dans le catalogue du dépôt ; ils y entrent avec leurs migrations. Réglages de terminal et de session du personnel (`vendor_idle_minutes`, `staff_session_idle_minutes`, `staff_session_max_minutes`) : §9.8 (ADR-278, ADR-291).

### 4.3 Contrats

| Contrat (`contract.kind`) | Champs obligatoires | Effet |
|---|---|---|
| `PLATFORM_OPERATOR` | `platform_fee_mode` (`IN_POOL` : prélevée dans le pool par écriture `PLATFORM_FEE` ; `INVOICED` : facturée hors grand livre) | Redevance de la plateforme. Écrit par le `PLATFORM_ADMIN` seul, par le rôle de base de la plateforme (ADR-80) |
| `OPERATOR_ORGANIZER` | `offline_loss_bearer`, `cash_diff_bearer` (`ORGANIZER` ou `OPERATOR`), `breakage_organizer_bps` (0 à 10 000) ; `operator_fee_basis` retiré (toujours `GROSS` : `NET_OF_REFUNDS` est sans objet sans remboursement, ADR-302, ADR-305) | Qui supporte les pertes hors ligne et les écarts de caisse ; part de la casse revenant à l'organisateur, le reste au prestataire ; assiette des frais du prestataire assis sur les recharges (§5.6, ADR-68). Les contestations carte touchent le grand livre de l'app et sont supportées par le prestataire (`chargeback_bearer` retiré, ADR-302). Écrit par l'`OPERATOR_ADMIN` |

Les contrats sont versionnés (`version`, `valid_from`). Un contrat ne se modifie pas, pour aucun rôle de base : on en crée une nouvelle version. Toute version après la première passe par une demande d'approbation (`CONTRACT_VERSION`, `PLATFORM_CONTRACT_VERSION`, §3.4) (ADR-81, ADR-82).

### 4.4 Détenteur des fonds

**Remplacé par ADR-313 (mission J) pour les grands livres `PLATFORM` : plus de deux détenteurs ni de
compensation.** Pour tout grand livre d'événement ouvert après la migration `0106`
(`ledger.funds_model = 'PLATFORM'`), la plateforme est l'**émetteur** des UV et la **titulaire** des
comptes d'argent `A-BANQUE` et `A-PSP-<canal>` ; les comptes marchands des PSP sont à son nom.
`event.funds_holder` désigne alors le **détenteur du guichet**, titulaire de `A-CAISSE-<série>` et
de `A-TRANSIT` : leur solde est sa **dette** envers la plateforme (§11.2). Les droits des
commerçants, de l'organisateur et du prestataire forment un seul versement au prestataire (§11.4).
Les grands livres antérieurs (`LEGACY`) gardent les deux détenteurs décrits plus bas ;
`event.funds_model` et `ledger.funds_model` sont immuables après l'ouverture du grand livre. L'API
de création d'événement pose toujours `PLATFORM`. Le champ `issuer` du contrat est retiré (ADR-307).
Concentration des fonds chez la plateforme : écart accepté (OP-N236) ; production fermée (OP-B3).

Deux détenteurs d'argent par événement (ADR-292, ADR-294, ADR-302) :

| Argent | Détenteur | Comptes |
|---|---|---|
| UV payées ou envoyées depuis le portefeuille de l'app | **Le prestataire**, toujours. L'argent est dans le grand livre de l'app (§6.6) ; l'événement en voit la part dans son compte de liaison | `A-LIAISON-APP`, `A-DETENTEUR-OPE` |
| Guichet : espèces et « Autre » | **Le détenteur des fonds** de l'événement (`event.funds_holder`) | `A-CAISSE-<n>`, `A-AUTRE-<moyen>`, `A-DETENTEUR-<détenteur>` |

| `event.funds_holder` | Détenteur de l'argent du guichet |
|---|---|
| `OPERATOR` | Prestataire : les deux détenteurs se confondent, aucune compensation |
| `THIRD_PARTY` | Compte cantonné ou établissement agréé, avec mandat (partie de type `THIRD_PARTY`, désignée par `event.funds_holder_party_id`) |
| `ORGANIZER` | Organisateur |

`event.funds_holder` fait foi ; aucune configuration de la cascade ne la remplace, et elle ne change plus après `DRAFT`. Le modèle comptable est identique dans les trois cas. Chacun paie d'abord avec ce qu'il détient, et un seul virement de compensation équilibre les deux (§11.5). Les versements sont préparés par le système, validés selon le bénéficiaire et payés par le détenteur de l'argent (§11.4, ADR-295, ADR-296) ; un versement NE DOIT JAMAIS dépasser le droit disponible du bénéficiaire (`available = party_position`, ADR-204). Les configurations PSP appartiennent au prestataire (§11.1, ADR-300).

La plateforme n'accède jamais aux comptes Wave ou bancaires des détenteurs (ADR-302). Elle contrôle chaque achat « Autre » contre le relevé du compte qui l'a reçu (§11.3), puis ne suit plus sur quel compte réel se trouve l'argent : à la fermeture d'une session de caisse, les espèces comptées et les totaux « Autre » rejoignent le compte `A-DETENTEUR-<détenteur>`, d'où partent les versements (§11.2).

## 5. Grand livre et moteur d'écritures

### 5.1 Invariants

Le système tient un grand livre en partie double par **pool de fonds** : une réserve d'argent réel dans une seule devise, avec la liste de tous ceux qui ont un droit sur cet argent. L'argent d'un pool peut être chez **deux détenteurs** : le prestataire pour les UV venues de l'app, le détenteur des fonds de l'événement pour le guichet (ADR-292, ADR-294). Chaque compte d'argent porte son titulaire.

Deux sortes de grands livres (`ledger.kind`, ADR-302) : un par **événement** (`EVENT`), et un par prestataire et par devise pour le **portefeuille de l'app** (`APP`, §6.6). Un paiement ou un envoi vers un bracelet depuis l'app s'écrit en deux transactions liées, une dans chaque grand livre, par la liaison de l'événement.

| # | Invariant | Garanti par |
|---|---|---|
| G1 | Chaque transaction a au moins deux lignes et la somme de ses lignes signées vaut zéro (débit positif, crédit négatif) | `post_transaction` et déclencheur différé `check_balanced` |
| G2 | Un grand livre = un pool = une devise. Une transaction ne traverse jamais deux grands livres ; un mouvement entre l'app et un événement s'écrit en deux transactions liées (§5.3) | Clés étrangères composites `(ledger_id, …)` |
| G3 | Argent détenu = somme des droits : la somme de tous les comptes d'un grand livre vaut zéro | Vue `ledger_invariant.must_be_zero` |
| G4 | Rien ne s'efface. Une erreur se corrige par une contre-passation (`REVERSAL`) liée à l'original | Déclencheurs `forbid_mutation` sur `posting` et `journal_transaction` |
| G5 | Une clé d'idempotence n'est écrite qu'une fois par grand livre ; la même clé avec un autre contenu est refusée | `UNIQUE (ledger_id, idempotency_key)` et `request_hash` |
| G6 | Montants entiers en unités mineures (`bigint`), jamais de flottant | Types SQL, §5.5 |
| G7 | Un compte non autorisé en négatif ne passe jamais du mauvais côté | Contrôle agrégé par compte dans `post_transaction` ; vue `hot_account_side_check` pour les comptes chauds |
| G8 | Solde en cache = recalcul | Vue `balance_drift` |
| G9 | Avant `CLOSED`, chaque détenteur détient exactement ce qu'il doit payer, l'argent en transit entre détenteurs est revenu à zéro et la liaison avec l'app est soldée (ADR-298, ADR-302) | Vue `holder_position` et condition de clôture (`CL019`) **Remplacé par ADR-313 pour les grands livres `PLATFORM` (pas de compensation).** |
| G10 | Liaison : pour chaque événement, `A-LIAISON-APP` du grand livre de l'événement plus `L-LIAISON-<événement>` du grand livre de l'app vaut zéro (ADR-302) | Les deux transactions liées sont écrites dans la même transaction SQL (`post_linked_pair`, même `link_id`) ; vue `liaison_drift` |

Unités mineures : exposant ISO 4217 de la devise (XOF 0, XAF 0, EUR 2, USD 2).

### 5.2 Plan de comptes

Le grand livre ne contient que des comptes d'**argent** (`ASSET`, solde normal débiteur), des comptes de **droits** (`CLAIM`) et un compte d'**attente** (`SUSPENSE`). Les produits et charges d'une partie sont des sous-comptes de ses droits, identifiés par leur `purpose`. Le droit net d'une partie est la somme de ses sous-comptes (vue `party_position`).

Chaque compte est une ligne `account` : `code`, `family`, `purpose`, `owner_party_id`, `wallet_id` (portefeuilles), `participation_id` (commerçants), `normal_side`, `allow_negative`, `hot`. Les comptes DOIVENT être créés à la demande (création du grand livre, activation d'un portefeuille, création d'une participation). Grand livre de chaque compte : `A-PSP-*`, `L-APP-*`, `L-LIAISON-*` et `L-OPE-FPSP` ne vivent que dans le grand livre de l'app ; `A-DETENTEUR-OPE`, `L-OPE-FRAIS`, `L-OPE-TVA`, `L-OPE-PERTES`, `L-OPE-REDEV`, `L-OPE-VERS`, `L-PLT-REDEV`, `L-PLT-TVA`, `L-PLT-VERS` et `L-VERS-ENCOURS` existent dans les deux sortes (arrêté mensuel de l'app, §6.6, ADR-305) ; tous les autres, `A-LIAISON-APP` compris, ne vivent que dans celui d'un événement.

| Code (modèle) | `family` | `purpose` | Titulaire | Granularité | Solde normal | Négatif permis | Chaud |
|---|---|---|---|---|---|---|---|
| `A-PSP-<canal>` | ASSET | `PSP` | Prestataire (ADR-292) | Grand livre de l'app : un par canal (Wave, Orange Money, carte), achats d'UV dans l'app (ADR-302) | D | Oui : contestation carte (ADR-77, ADR-133). Posé par la base à la création (migration `0037`) | Oui |
| `A-CAISSE-<n>` | ASSET | `CASH_DESK` | Détenteur du guichet (`event.funds_holder`) | Un par caisse du guichet : espèces du tiroir | D | Non | Non |
| `A-AUTRE-<moyen>` | ASSET | `OTHER_PAYMENT` | Détenteur du guichet | Un par moyen « Autre » : `WAVE`, `OM`, `TPE`, `VIREMENT`, `DIVERS` ; rapproché avec le relevé du compte de réception (ADR-293, ADR-298) | D | Non | Non |
| `A-DETENTEUR-<titulaire>` | ASSET | `HOLDER_FUNDS` | Chaque détenteur | Argent du détenteur hors des comptes suivis (ADR-302) : `A-DETENTEUR-OPE` pour le prestataire (grand livre de l'app et grand livre de l'événement), `A-DETENTEUR-<détenteur>` pour le détenteur du guichet ; un seul si les deux se confondent. Reçoit les espèces comptées et les totaux « Autre » à la fermeture d'une session de caisse ; les versements en partent | D | Non | Non |
| `A-COMP-TRANSIT` | ASSET | `COMPENSATION_TRANSIT` | Aucun (transit) | Compensation initiée entre les deux détenteurs, non confirmée (ADR-298) | D | Non | Non **Remplacé par ADR-313 pour les grands livres `PLATFORM` (pas de compensation).** |
| `C-CONVERSION` | SUSPENSE | `CONVERSION` | Aucun | Compte de passage du modèle `PLATFORM` : l'argent reçu y entre, les UV en sortent ; solde nul à la fin de chaque transaction (ADR-313) | D | Non | Non |
| `A-LIAISON-APP` | ASSET | `APP_LIAISON` | Prestataire | Grand livre de l'événement : UV venues du portefeuille de l'app, dont l'argent est dans le grand livre de l'app (ADR-302) | D | Non | Oui |
| `L-WAL-<id>-P` | CLAIM | `WALLET_PAID` | Festivalier, via `wallet_id` (`owner_party_id` reste NULL) | Un par portefeuille de bracelet : crédits payés, perdus s'ils ne sont pas consommés à la fin de l'événement (ADR-302) | C | Non | **Jamais** |
| `L-WAL-<id>-X` | CLAIM | `WALLET_PROMO` | Festivalier, via `wallet_id` (`owner_party_id` reste NULL) | Un par portefeuille de bracelet : crédits offerts | C | Non | **Jamais** |
| `L-APP-<id>` | CLAIM | `APP_WALLET` | Festivalier, via `wallet_id` (`owner_party_id` reste NULL) | Grand livre de l'app : un par portefeuille de l'app, crédits payés, sans date de fin (ADR-302) | C | Non | **Jamais** |
| `L-LIAISON-<événement>` | CLAIM | `EVENT_LIAISON` | Aucun (pool de l'événement) | Grand livre de l'app : UV de l'app parties vers l'événement, dues à son pool jusqu'au règlement de la liaison (ADR-302) | C | Non | Non (un compte chaud doit être autorisé en négatif, ADR-305) |
| `L-APP-A-REMBOURSER` | CLAIM | `APP_TO_REFUND` | Aucun (dû aux festivaliers) | Grand livre de l'app : achats directs sur un bracelet confirmés trop tard, dus jusqu'au remboursement hors système (ADR-306) | C | Non | Non |
| `L-MCH-<id>` | CLAIM | `MERCHANT` | Commerçant | Un par participation | C | Oui (droit de place supérieur aux ventes ; compte chaud). Posé par la base à la création | Oui, toujours par défaut (ADR-62) |
| `L-ORG-COM` | CLAIM | `ORG_COM` | Organisateur | Commissions (HT) | C | Non | Oui |
| `L-ORG-PLACE` | CLAIM | `ORG_PLACE` | Organisateur | Droits de place (HT) | C | Non | Non |
| `L-ORG-FFEST` | CLAIM | `ORG_FFEST` | Organisateur | Frais payés par les festivaliers (HT) | C | Non | Non |
| `L-ORG-TVA` | CLAIM | `ORG_TAX` | Organisateur | Taxe collectée, à reverser à l'État | C | Non | Oui |
| `L-ORG-CASSE` | CLAIM | `ORG_CASSE` | Organisateur | Part de casse de l'organisateur | C | Non | Non |
| `L-ORG-CAUTION` | CLAIM | `ORG_DEPOSIT` | Organisateur | Cautions détenues, dues aux détenteurs | C | Non | Non |
| `L-ORG-CAUTION-ACQ` | CLAIM | `ORG_DEPOSIT_FORFEIT` | Organisateur | Cautions acquises (bracelets non rendus, ou caution jamais rendue) | C | Non | Non |
| `L-ORG-PROMO` | CLAIM (contrepartie) | `ORG_PROMO` | Organisateur | Financement des crédits offerts | D | Oui | Non |
| `L-ORG-FPREST` | CLAIM (contrepartie) | `ORG_FPREST` | Organisateur | Frais du prestataire (TTC) | D | Oui | Non |
| `L-ORG-PERTES` | CLAIM (contrepartie) | `ORG_PERTES` | Organisateur | Pertes : fraude, écarts de caisse | D | Oui | Non |
| `L-ORG-CREANCES` | CLAIM (contrepartie) | `ORG_RECEIVABLE` | Organisateur | Dettes de commerçants transférées à l'organisateur, recouvrées hors système | D | Oui | Non |
| `L-ORG-VERS` | CLAIM (contrepartie) | `ORG_VERS` | Organisateur | Versements initiés vers l'organisateur | D | Oui | Non |
| `L-OPE-FRAIS` | CLAIM | `OPE_FRAIS` | Prestataire | Frais facturés (HT) | C | Non | Non |
| `L-OPE-TVA` | CLAIM | `OPE_TAX` | Prestataire | Taxe collectée | C | Non | Non |
| `L-OPE-CASSE` | CLAIM | `OPE_CASSE` | Prestataire | Part de casse du prestataire | C | Non | Non |
| `L-OPE-FPSP` | CLAIM (contrepartie) | `OPE_FPSP` | Prestataire | Grand livre de l'app : frais PSP des achats ; avec `customer_fee_mode = SURCHARGE`, compensés par le surcoût payé par le festivalier (ADR-305) | D | Oui | Oui |
| `L-OPE-PERTES` | CLAIM (contrepartie) | `OPE_PERTES` | Prestataire | Pertes supportées (hors ligne, écarts de caisse), selon le contrat ; dans le grand livre de l'app, contestations carte non couvertes par le solde | D | Oui | Non |
| `L-OPE-REDEV` | CLAIM (contrepartie) | `OPE_REDEV` | Prestataire | Redevance due à la plateforme | D | Oui | Non |
| `L-OPE-VERS` | CLAIM (contrepartie) | `OPE_VERS` | Prestataire | Versements initiés vers le prestataire | D | Oui | Non |
| `L-PLT-REDEV` | CLAIM | `PLT_REDEV` | Plateforme | Redevance (HT) | C | Non | Non |
| `L-PLT-TVA` | CLAIM | `PLT_TAX` | Plateforme | Taxe collectée | C | Non | Non |
| `L-PLT-VERS` | CLAIM (contrepartie) | `PLT_VERS` | Plateforme | Versements initiés vers la plateforme | D | Oui | Non |
| `L-LEGAL-CASSE` | CLAIM | `LEGAL_BREAKAGE` | Aucun (destination légale) | Casse due à un compte légal, si `breakage_destination = LEGAL_ACCOUNT` | C | Non | Non |
| `L-VERS-ENCOURS` | CLAIM | `PAYOUT_PENDING` | Aucun (transit) | Versements initiés, non confirmés | C | Non | Non |
| `S-ATTENTE` | SUSPENSE | `SUSPENSE` | Aucun | Anomalies en cours d'analyse | D | Oui ; DOIT revenir à 0 avant `SETTLING` | Non |

`allow_negative` des comptes `PSP` est posé à la création des comptes PSP (migration `0037`). `allow_negative` des comptes `MERCHANT` est posé par le déclencheur de création des comptes (`account_merchant_hot`), quelle que soit la valeur demandée ; celui des comptes de casse ne l'est plus, faute de casse réversible (ADR-302, à retirer du déclencheur). La colonne « Titulaire » donne `owner_party_id` : les comptes « Aucun » (et les portefeuilles) sont contrôlés compte par compte à la clôture, les autres par partie (§12.1). Pour les comptes d'argent, le titulaire est le détenteur : la position de chaque détenteur (`holder_position`) est l'argent qu'il détient moins les droits qu'il paie (§11.5, ADR-294, ADR-298).

**Caisse et point de vente.** Dans cette spécification, une **caisse** est toujours un poste du guichet tenu par un caissier (`CASHIER`) ; sa **session de caisse** va de l'ouverture à la fermeture du poste. Le poste d'un commerçant est un **point de vente** ou un **stand** : aucun argent réel n'y entre, et un commerçant n'a aucun compte d'argent.

**Comptes chauds.** Un compte `hot` n'a ni solde en cache ni verrou : son solde se calcule à la lecture et son sens est contrôlé périodiquement (vue `hot_account_side_check`). Un portefeuille NE DOIT JAMAIS être chaud (contrainte de la base). Un compte chaud doit être autorisé en négatif, sauf les comptes d'argent et les comptes `ORG_*`, `OPE_*`, `PLT_*` (contrainte de la base). Changer `hot` après coup est permis : en passant de chaud à froid, le solde en cache est recalculé depuis les lignes ; de froid à chaud, il est supprimé (déclencheur `account_hot_switch`). Un stand à très fort volume PEUT avoir un compte commerçant par terminal, agrégés dans les rapports.

### 5.3 Types de transaction

`journal_transaction.type` est une **liste fermée**, imposée par une contrainte `CHECK`. Ajouter un type exige une migration, un schéma d'écriture dans ce tableau et des tests.

| Type | Quand | Débit | Crédit | Règles |
|---|---|---|---|---|
| `TOPUP` | Achat d'UV dans l'app festivalier, confirmé par le PSP (ADR-292, ADR-302). Grand livre de l'app | `A-PSP-<canal>` (brut) | `L-APP-<id>` | Source `PSP_WEBHOOK`. Même transaction : ligne de frais PSP calculés par la règle du moyen, débit `L-OPE-FPSP`, crédit `A-PSP-<canal>`. Selon `customer_fee_mode` (ADR-305) : `SURCHARGE`, brut payé = montant + surcoût, `L-APP` crédité du montant, `L-OPE-FPSP` crédité du surcoût (égal aux frais calculés) ; `SERVICE_FEE`, `L-APP` crédité du net, `L-OPE-FRAIS` + `L-OPE-TVA` crédités des frais de service. Un achat payé au-delà d'un plafond malgré le contrôle préalable est crédité en entier, avec une anomalie `APP_TOPUP_OVER_LIMIT` (§11.1). **Achat direct sur un bracelet** (`customer_app_mode` `MEDIA_TOPUP` ou `MEDIA_TOPUP_QR`, ADR-306) : crédit `L-LIAISON-<événement>` au lieu de `L-APP-<id>`, écrit avec sa jumelle `APP_LOAD` dans la même transaction SQL (même `link_id`, G10) ; si `APP_LOAD` ne peut plus être écrite à la confirmation (événement sorti de `LIVE`, bracelet bloqué, perdu ou retiré, `app_load_allowed` fermé, premier crédit devenu insuffisant), crédit `L-APP-A-REMBOURSER`, sans jumelle, et anomalie `APP_DIRECT_LATE_PAYMENT` ; seul le dépassement de plafond est crédité au bracelet (`APP_TOPUP_OVER_LIMIT`) |
| `APP_SPEND` | Paiement chez un commerçant ou envoi vers un bracelet depuis le portefeuille de l'app (ADR-302). Grand livre de l'app | `L-APP-<id>` | `L-LIAISON-<événement>` | Écrite avec sa transaction liée de l'événement (`APP_PURCHASE` ou `APP_LOAD`), dans la même transaction SQL, même `link_id` (G10). Événement d'un organisateur d'un autre prestataire, ou d'une autre devise : refus `CL067` |
| `APP_PURCHASE` | Paiement par QR depuis le portefeuille de l'app, côté événement | `A-LIAISON-APP` | `L-MCH` | Liée à un `APP_SPEND`. Même transaction : commission, comme `PURCHASE` |
| `APP_LOAD` | Envoi d'UV de l'app vers un bracelet, côté événement | `A-LIAISON-APP` | `L-WAL-P` du bracelet | Liée à un `APP_SPEND`. Plafonds de §6.3 : dépassement refusé. Les UV suivent la règle du bracelet et ne reviennent jamais dans l'app (ADR-302) ; liée à un `TOPUP` en achat direct (ADR-306), où un dépassement de plafond déjà payé est crédité avec `APP_TOPUP_OVER_LIMIT` |
| `LIAISON_SETTLEMENT` | Règlement de la liaison : l'argent des UV venues de l'app passe du grand livre de l'app à celui de l'événement (ADR-302) | App : `L-LIAISON-<événement>` ; événement : `A-DETENTEUR-OPE` | App : `A-DETENTEUR-OPE`, ou `A-PSP-<canal>` si le PSP n'a pas encore versé ; événement : `A-LIAISON-APP` | Deux transactions liées, même montant (G10). Au début du règlement (`SETTLING`), pour tout le solde, jamais avant (ADR-305) |
| `TOPUP_CASH` | Achat d'UV en espèces au guichet | `A-CAISSE-<n>` | `L-WAL-P` | Rattachée à une session de caisse. Interdite dans un lot hors ligne (`OFFLINE_NOT_ALLOWED`, ADR-137). Plafonds de §6.3 sans découpage : dépassement refusé, toujours par le central (ADR-302, ADR-304, remplacent ADR-163). **Marge de recharge** = `wallet_topup_headroom(portefeuille, occurred_at)` : montant qu'une recharge peut encore créditer au regard du plafond de solde et du plafond mensuel (NULL = aucun plafond). `occurred_at` est obligatoire. La fonction verrouille le solde du portefeuille jusqu'à la fin de la transaction : elle DOIT être appelée dans la même transaction que l'écriture |
| `TOPUP_OTHER` | Achat d'UV au guichet payé hors du système, moyen « Autre » (ADR-292, ADR-293, ADR-298) | `A-AUTRE-<moyen>` | `L-WAL-P` | Rattachée à une session de caisse ouverte par l'auteur. Source `ONLINE` seule : refusée hors ligne et au rejeu de la passerelle. Porte le détail du moyen ; au-dessus de `other_payment_proof_threshold`, une preuve (photo du reçu ou quatre derniers caractères de la référence) ; au-dessus de `other_payment_supervisor_threshold`, un jeton d'approbation d'un superviseur. Plafonds de §6.3 sans découpage : dépassement refusé. Aucune règle propre aux espèces |
| `PROMO_CREDIT` | Crédits offerts (staff, invités, lot préchargé) | `L-ORG-PROMO` | `L-WAL-X` | Financés dès l'émission. Préchargement d'un lot : une transaction par bracelet, à son activation, clé `preload:<bracelet>:<n° de rattachement>` (§7.7) |
| `PROMO_EXPIRY` | Crédits offerts non utilisés à l'échéance | `L-WAL-X` | `L-ORG-PROMO` | Solde intégral du compte offert |
| `ACTIVATION_FEE` | Activation d'un bracelet, si l'événement a un frais : prélevé sur le premier crédit payé du rattachement, dans la même transaction SQL, avant une caution de mode C ; ce crédit DOIT couvrir les deux (ADR-304, ADR-305) | `L-WAL-P` | `L-ORG-FFEST` (HT) + `L-ORG-TVA` | Une caution n'est pas un frais (voir `DEPOSIT_*`) |
| `DEPOSIT_TAKEN` | Caution encaissée | Mode C : `L-WAL-P` ; mode D : `A-CAISSE-<n>`, espèces seulement (ADR-299) | `L-ORG-CAUTION` ; caution jamais rendue (`deposit_policy = NON_REFUNDABLE`) : `L-ORG-CAUTION-ACQ` (ADR-302) | Écrite par `take_deposit` (mode D : `take_deposit_for_session`, session de caisse ouverte) ; mode C : sur le premier crédit payé, qui DOIT la couvrir avec les frais d'activation (plus d'état `DUE`, ADR-305) |
| `DEPOSIT_REFUNDED` | Bracelet rendu, caution rendue (`REFUNDABLE`) | `L-ORG-CAUTION` | `A-CAISSE`, en espèces : mode D seulement (ADR-299, ADR-302) | Écrite par `refund_deposit` (mode D : `refund_deposit_for_session`) |
| `DEPOSIT_FORFEITED` | Lot clos, bracelet jamais rendu | `L-ORG-CAUTION` | `L-ORG-CAUTION-ACQ` | Écrite par `forfeit_deposit` |
| `PURCHASE` | Vente au bracelet (en ligne, hors ligne synchronisée) | `L-WAL-X` puis `L-WAL-P` selon `spend_order` ; hors ligne, part non couverte en `S-ATTENTE` | `L-MCH` | Même transaction : commission, débit `L-MCH` (TTC), crédit `L-ORG-COM` (HT) + `L-ORG-TVA`. Aucune ligne de commission si le taux vaut 0 ; en `MEDIA_TOPUP_QR`, aussi par QR depuis l'app sur le portefeuille d'un bracelet rattaché, en ligne seulement, code PIN exigé (§8.3, ADR-306) |
| `REVERSAL` | Annulation d'une transaction | Inverse exact des lignes d'origine | | `reverses_id` obligatoire (contrainte). Une seule par transaction (index `journal_transaction_reverses_once`, `ALREADY_REVERSED`). Jamais de recalcul. Non soumise au plafond de solde (§6.3). Admise après `OPEN` pour un `HOLDER_COMPENSATION` échoué (ADR-298) ; un grand livre `LOCKED` la refuse toujours. Une transaction liée (`APP_SPEND` et sa jumelle, `LIAISON_SETTLEMENT`) s'annule avec sa jumelle, dans la même transaction SQL (ADR-302) |
| `PITCH_FEE` | Droit de place, à la clôture | `L-MCH` (TTC) | `L-ORG-PLACE` (HT) + `L-ORG-TVA` | Selon `merchant_participation.pitch_fee_mode` (§12.1) : montant total (`DEDUCT_OR_DEBT`), plafonné au solde du commerçant (`DEDUCT_CAPPED`), ou aucune écriture (`PREPAID`) |
| `MERCHANT_DEBT_TRANSFER` | Clôture, commerçant en solde négatif (droit de place supérieur aux ventes, mode `DEDUCT_OR_DEBT`) | `L-ORG-CREANCES` | `L-MCH` | Ramène le commerçant à 0 ; la dette devient une créance de l'organisateur, recouvrée hors système ; relevé « reste dû » envoyé au commerçant |
| `OPERATOR_FEE` | Frais du prestataire | `L-ORG-FPREST` (TTC) | `L-OPE-FRAIS` (HT) + `L-OPE-TVA` | En temps réel ou à la clôture selon la règle (§5.6) |
| `PLATFORM_FEE` | Redevance de la plateforme, si `IN_POOL` | `L-OPE-REDEV` (TTC) | `L-PLT-REDEV` (HT) + `L-PLT-TVA` | Assiette : frais HT du prestataire ; dans le grand livre de l'app, à l'arrêté mensuel (§6.6, ADR-305) |
| `ANOMALY_RESOLUTION` | Décision sur une anomalie | `L-ORG-PERTES` ou `L-OPE-PERTES`, selon `offline_loss_bearer` | `S-ATTENTE` | Source `BACKOFFICE` obligatoire (contrainte), deux personnes |
| `CASH_CLOSE` | Fermeture d'une session de caisse | `A-DETENTEUR-<détenteur du guichet>` (compté et totaux « Autre ») + `L-ORG-PERTES` ou `L-OPE-PERTES` si manque | `A-CAISSE-<n>` (théorique), `A-AUTRE-<moyen>` (totaux de la session) | Surplus d'espèces : sens inverse. Payeur selon `cash_diff_bearer`. Le rapprochement des achats « Autre » se poursuit ligne à ligne après la fermeture (§11.3, ADR-302) |
| `DESK_DEBT_TO_OPERATOR` | Passage en créance d'une dette du guichet non versée, modèle `PLATFORM` (ADR-313) | `L-OPE-PERTES` | `A-TRANSIT` | Source `BACKOFFICE`, demande `DESK_DEBT_WRITEOFF` approuvée par deux `PLATFORM_ADMIN` ; refusée avant `ends_at` + `desk_debt_writeoff_delay_days` (15 jours, provisoire, §17.2) (`CL019`) et hors modèle `PLATFORM` (`CL001`) ; montant = reste dû (`desk_debt.outstanding`) |
| `CASH_DEPOSIT` (`PLATFORM`) | Dépôt des espèces en banque, modèle `PLATFORM` (ADR-313) | `A-BANQUE` | `A-TRANSIT` | Solde la dette du guichet ; ne crée jamais d'UV ; maintenu en `PLATFORM` malgré le retrait de §14.4 |
| `PSP_SETTLEMENT` | Grand livre de l'app : versement net d'un PSP sur le compte du prestataire | `A-DETENTEUR-OPE` | `A-PSP-<canal>` | Rapproché avec le relevé du PSP |
| `CHARGEBACK` | Grand livre de l'app : contestation d'un achat d'UV par carte | `L-APP` (jusqu'au solde) + `L-OPE-PERTES` pour le reste | `A-PSP-<canal>` (peut passer en négatif, ADR-133) | Portefeuille bloqué si le solde ne suffit pas (ADR-77) ; ce blocage ne lève jamais un blocage d'une autre cause (ADR-134, §6.1). Le grand livre de l'app ne se verrouille pas : pas de contestation tardive (ADR-302) |
| `BREAKAGE` | Fin de l'événement (début du règlement), ou restitution d'un bracelet qui a encore un solde payé (ADR-302) | `L-WAL-P` | `L-ORG-CASSE` + `L-OPE-CASSE`, ou `L-LEGAL-CASSE` | Partage selon `breakage_organizer_bps` (§5.5) ; avec `breakage_destination = OPERATOR`, 100 % à `L-OPE-CASSE` et `breakage_organizer_bps` ignoré (ADR-205) ; destination bornée par la loi. Jamais sur un portefeuille de l'app |
| `PAYOUT_INITIATED` | Ordre de versement | `L-MCH`, `L-*-VERS` ou `L-LEGAL-CASSE` | `L-VERS-ENCOURS` | Montant ≤ droit net ; le droit est gelé |
| `PAYOUT_CONFIRMED` | Confirmation de la banque ou du PSP | `L-VERS-ENCOURS` | `A-DETENTEUR-<titulaire>` du payeur (ADR-294, ADR-302) | L'argent ne quitte le pool qu'ici |
| `PAYOUT_FAILED` | Échec du versement | `L-VERS-ENCOURS` | Compte d'origine | Le droit est recrédité |
| `HOLDER_COMPENSATION` | Initiation du virement de compensation entre les deux détenteurs (ADR-294, ADR-298) | `A-COMP-TRANSIT` | `A-DETENTEUR-<titulaire>` du payeur | Montant calculé par `holder_position` (§11.5). Validation et délai des versements (ADR-295, ADR-296). Aucun droit ne change. Échec : `REVERSAL` de cette transaction **Remplacé par ADR-313 pour les grands livres `PLATFORM` (pas de compensation).** |
| `HOLDER_COMPENSATION_CONFIRMED` | Arrivée du virement de compensation | `A-DETENTEUR-<titulaire>` du bénéficiaire | `A-COMP-TRANSIT` | Liée à son initiation ; une seule confirmation par initiation **Remplacé par ADR-313 pour les grands livres `PLATFORM` (pas de compensation).** |
| `ADJUSTMENT` | Correction manuelle | Libre | Libre | Source `BACKOFFICE` obligatoire (contrainte), deux personnes, motif |

**Achats d'UV en modèle `PLATFORM` (ADR-313).** `TOPUP` et `TOPUP_CASH` s'écrivent en deux temps
dans **une** transaction : l'argent reçu (`A-PSP-<canal>` ou `A-CAISSE-<n>`) est crédité à
`C-CONVERSION`, puis `C-CONVERSION` est débité vers `L-WAL-P`, au taux fixe 1 UV = 1 FCFA (base XOF,
ADR-275). Les frais PSP restent hors de `C-CONVERSION`. Une garde de fin de transaction
(`post_transaction`, `CL001` « Conversion en UV : écriture incomplète ») refuse : (1) un
`C-CONVERSION` non soldé ; (2) un `TOPUP` ou `TOPUP_CASH` dont les crédits de `L-WAL-P` ne sont pas
égaux aux débits de `C-CONVERSION` ; (3) un type autre que `TOPUP`, `TOPUP_CASH` ou `REVERSAL` qui
touche `C-CONVERSION` ; (4) un `TOPUP` ou `TOPUP_CASH` qui ne fait pas entrer l'argent par le débit
d'un compte `ASSET` de la même transaction (« UV sans argent reçu »). Un solde net non nul de
`C-CONVERSION` est refusé plus tôt par le contrôle de solde par compte (`CL007`). Un `CASH_DEPOSIT`
ne crée jamais d'UV. En `LEGACY`, les lignes sont inchangées.

Sources (`journal_transaction.source`) : `ONLINE`, `OFFLINE_SYNC`, `EDGE_SYNC` (V2 : passerelle, jamais en V1, ADR-304), `PSP_WEBHOOK`, `BATCH`, `BACKOFFICE`. Une écriture `BACKOFFICE` DOIT avoir un auteur `created_by` non nul et un valideur `approved_by` non nul et différent de l'auteur (contrainte). `ANOMALY_RESOLUTION` et `ADJUSTMENT` sont toujours de source `BACKOFFICE` (contrainte).

**Exemple normatif.** Vente de 6 000 XOF chez un commerçant externe, commission 12 % TTC, taxe 18 % : une transaction de cinq lignes.

| Compte | Montant signé |
|---|---|
| `L-WAL-W01-P` | +6 000 |
| `L-MCH-FOOD` | −6 000 |
| `L-MCH-FOOD` | +720 |
| `L-ORG-COM` | −610 |
| `L-ORG-TVA` | −110 |

### 5.4 Moteur d'écritures : ordre de traitement

Le moteur d'écritures est un module NestJS. Il a un **constructeur par type** qui transforme une commande métier en lignes, puis il appelle `post_transaction`. Aucun autre code NestJS ne construit de lignes.

Exceptions : des fonctions SQL construisent elles-mêmes leurs lignes et appellent `post_transaction`. Elles sont les constructeurs de leurs types, avec des clés d'idempotence internes (sauf `post_linked_pair`, qui reçoit la clé de la requête). L'API enregistre la clé `Idempotency-Key` de la requête dans son magasin d'idempotence (§14, S21) et appelle la fonction une fois.

| Fonction | Type | Clé interne |
|---|---|---|
| `take_deposit` | `DEPOSIT_TAKEN` | `deposit:<bracelet>:<n° de rattachement>` |
| `refund_deposit` | `DEPOSIT_REFUNDED` | `deposit-refund:<bracelet>:<n>` |
| `forfeit_deposit` | `DEPOSIT_FORFEITED` | `deposit-forfeit:<bracelet>:<n>` |
| `post_linked_pair` (ADR-302, à créer) | `APP_SPEND` avec `APP_PURCHASE` ou `APP_LOAD` ; `LIAISON_SETTLEMENT` (les deux côtés) | Paiement et envoi : clé fournie par l'appelant (`Idempotency-Key`), une par côté (`<clé>:app`, `<clé>:event`) ; règlement de la liaison : `liaison:<événement>:app` et `liaison:<événement>:event` ; rejeu : mêmes transactions |
| `preload_media` | `PROMO_CREDIT` | `preload:<bracelet>:<n>` |

1. **Recevoir la commande** : type, clé d'idempotence, heure réelle (`occurred_at`), source, terminal, support, montant brut, devise.
2. **Figer la configuration** en vigueur à `occurred_at` : règles de frais, taux de taxe, contrat, plafonds. Enregistrer `config_version_id`.
3. **Lire les soldes nécessaires**, seulement pour répartir un débit de portefeuille entre crédits offerts et payés, ou pour une vente hors ligne synchronisée.
4. **Calculer, dans cet ordre** : montant brut ; répartition offerts / payés ; frais TTC de chaque règle ; taxe extraite de chaque frais ; frais PSP.
5. **Appeler `post_transaction`** avec toutes les lignes. La fonction contrôle l'intégrité (liste ci-dessous). Elle NE contrôle PAS la répartition offerts / payés, les montants des frais ni l'exactitude d'une annulation : ces calculs relèvent du constructeur et de ses tests.
6. **Rendre le résultat** : identifiant de transaction (nouveau, ou existant si rejeu identique), ou erreur métier stable (§5.7).

Signature : `post_transaction(p_ledger, p_type, p_key, p_occurred, p_source, p_lines, p_event, p_reverses, p_created_by, p_approved_by, p_config_version, p_device, p_media, p_metadata)`. Les huit derniers paramètres sont facultatifs. `p_metadata` (JSON) porte notamment `device_occurred_at` (§9.6) ; une écriture `EDGE_SYNC` DOIT y porter `origin_key`, `origin_occurred_at` et `origin_mode` (`ONLINE_EDGE` ou `OFFLINE`), pour garder la source et l'heure d'origine. Elle fait, dans l'ordre :

```text
0. assert_tenant(ledger)                          le grand livre appartient au prestataire de la session
1. lignes : au moins 2, somme = 0, aucun montant nul        sinon VALIDATION_FAILED
   h = sha256 hex(type | event | reverses | device | media | lignes)   empreinte du contenu (request_hash)
2. verrou PARTAGÉ d'autorité de débit (pg_advisory_xact_lock_shared, par grand livre)
3. INSERT journal_transaction … ON CONFLICT (ledger, key) DO NOTHING
     conflit, même h      -> renvoyer la transaction existante
     conflit, h différent -> IDEMPOTENCY_KEY_REUSED
4. grand livre LOCKED -> LEDGER_LOCKED ; CLOSING et source ONLINE et type TOPUP_CASH/TOPUP_OTHER/PURCHASE/APP_PURCHASE/APP_LOAD -> EVENT_CLOSING
   TOPUP_OTHER de source autre que ONLINE -> CL066 OFFLINE_NOT_ALLOWED (ADR-298)
   occurred_at <= locked_until -> PERIOD_CLOSED
   debit_authority = EDGE et débit de portefeuille hors EDGE_SYNC -> DEBIT_AUTHORITY_EDGE
5. chaque compte : de ce grand livre et actif        sinon VALIDATION_FAILED
6. verrouiller les soldes en cache (comptes non chauds) dans l'ordre des identifiants
7. par compte : solde + somme de SES lignes du bon côté, sauf allow_negative   sinon INSUFFICIENT_FUNDS
8. INSERT posting (line_no dans l'ordre reçu) ; mise à jour des caches
9. check_wallet_limits (plafonds réglementaires, §6.3 ; un TOPUP de source PSP_WEBHOOK est crédité en entier et ouvre APP_TOPUP_OVER_LIMIT, ADR-305)
10. au COMMIT : déclencheur différé check_balanced
```

### 5.5 Calculs : arrondis, frais, taxes, partages

- **Unités** : entiers `bigint` en unités mineures. Aucun flottant, ni en TypeScript (utiliser `bigint`) ni en Dart (`int`).
- **Taux** : en points de base (`rate_bps` : 1 200 = 12 %).
- **Arrondi** : au plus proche, la moitié s'éloignant de zéro (100,5 → 101 ; −100,5 → −101).
- **Un arrondi par frais** : chaque frais est calculé et arrondi une fois, sur sa propre base.
- **Frais** : `frais = arrondi(base × rate_bps / 10 000) + fixed_amount`, puis borné par `min_amount` puis `max_amount`.
- **Taxe extraite du TTC, une fois par transaction et par bénéficiaire** : dans une transaction, on additionne les frais TTC qui vont au même compte bénéficiaire avec le même taux, puis `taxe = arrondi(somme TTC × taux / (10 000 + taux))` (taux en points de base) et `HT = somme TTC − taxe`. Une ligne HT et une ligne de taxe par bénéficiaire. Une taxe nulle n'écrit pas de ligne. Exemples : cas 2 et 18.
- **Partage** (casse, frais croisés) : `part1 = arrondi(total × bps / 10 000)` ; `part2 = total − part1`.
- **Annulation** : lignes exactement opposées, jamais recalculées.
- **Frais agrégés à la clôture** (pourcentage des recharges) : un seul arrondi, sur la base totale de la période.

**Table de cas normative** (18 cas et un cas d'erreur, reproduits par `moteur_ecritures_reference.py` ; l'implémentation TypeScript DOIT avoir les mêmes tests) :

| # | Cas | Résultat attendu |
|---|---|---|
| 1 | Commission 12 % sur une vente de 6 000 XOF, taxe 18 % | 720 TTC : 610 HT + 110 taxe |
| 2 | Frais d'activation de 5 bracelets à 1 000 XOF TTC dans une transaction, taxe 18 % | Taxe extraite une fois sur 5 000 : 4 237 HT + 763 taxe |
| 3 | Frais Wave 1 % sur 20 000 XOF | 200 |
| 4 | Frais Orange Money 1,5 % sur 15 000 XOF | 225 |
| 5 | 10 % de 1 005 XOF (moitié exacte) | 101 |
| 6 | Moitié négative −100,5 | −101 |
| 7 | Commission 12 % sur 9,99 EUR, taxe 20 % | 120 centimes : 100 HT + 20 taxe |
| 8 | 3 % de 1 000 avec minimum 100 | 100 |
| 9 | 3 % de 1 000 000 avec maximum 20 000 | 20 000 |
| 10 | Taxe à 0 % sur 720 | 720 HT, aucune ligne de taxe |
| 11 | Casse 20 000, organisateur 80 % | 16 000 organisateur + 4 000 prestataire |
| 12 | Casse 999, organisateur 33,33 % | 333 + 666 |
| 13 | Vente 1 000 ; 400 offerts et 5 000 payés ; offerts d'abord ; sans commission | `L-WAL-X` +400, `L-WAL-P` +600, `L-MCH` −1 000 |
| 14 | Vente hors ligne 9 000 synchronisée, solde 6 000, commission 12 %, taxe 18 % | `L-WAL-P` +6 000, `S-ATTENTE` +3 000, `L-MCH` −9 000 et +1 080, `L-ORG-COM` −915, `L-ORG-TVA` −165 |
| 15 | Frais du prestataire 3 % sur 100 000 de recharges payées | 3 000, un seul arrondi |
| 16 | Redevance 20 % des frais HT 5 085, taxe 18 % | 1 017 TTC : 862 HT + 155 taxe |
| 17 | Vente en ligne 7 000 avec 5 400 disponibles | Refus `INSUFFICIENT_FUNDS`, aucune écriture |
| 18 | Deux droits de place 15 000 + 10 000 TTC dans une transaction, taxe 18 % | Taxe extraite une fois sur 25 000 : 21 186 HT + 3 814 taxe |
| 19 | Vente hors ligne 9 000 synchronisée ; 2 000 offerts et 5 000 payés ; offerts d'abord ; sans commission | `L-WAL-X` +2 000, `L-WAL-P` +5 000, `S-ATTENTE` +2 000, `L-MCH` −9 000 |

### 5.6 Règles de frais

Tous les frais utilisent la table `fee_rule`, pour les quatre flux : plateforme → prestataire, prestataire → organisateur, organisateur → commerçant, frais festivalier.

| Champ | Rôle |
|---|---|
| `scope_type`, `scope_id` | `PLATFORM_CONTRACT`, `OPERATOR_CONTRACT`, `EVENT`, `PARTICIPATION`, `PSP_CONFIGURATION` (taux d'un canal), `APP_PSP_SELECTION` (frais de service de l'app, ADR-305) |
| `payer_purpose`, `beneficiary_purpose` | Comptes débité et crédité, par exemple `ORG_FPREST` → `OPE_FRAIS` |
| `basis` | `TOPUP_AMOUNT`, `SALE_AMOUNT`, `PER_MEDIA`, `PER_TERMINAL_DAY`, `FIXED`, `FEE_AMOUNT` (redevance calculée sur des frais) |
| `rate_bps`, `fixed_amount`, `min_amount`, `max_amount` | Calcul (§5.5) |
| `tax_code`, `tax_inclusive` | Code de taxe du profil de législation ; `true` = montant calculé TTC (défaut) |
| `trigger` | `REALTIME` (lignes dans la transaction déclencheuse) ou `CLOSING` (calcul à la clôture) |
| `valid_from`, `valid_to`, `version` | Une règle ne se modifie pas ; elle se remplace |

L'assiette `TOPUP_AMOUNT` d'un événement compte l'argent payé qui y entre (`TOPUP_CASH`, `TOPUP_OTHER`, et les UV venues de l'app : `APP_LOAD`, `APP_PURCHASE`), jamais les crédits offerts ; les achats `TOPUP` du grand livre de l'app n'entrent dans l'assiette d'aucun événement (ADR-302). Les frais d'un canal de paiement sont des règles de portée `PSP_CONFIGURATION` (§11.1, ADR-133), qui remplacent la convention provisoire d'ADR-82 §3. Chaque ligne produite par une règle porte son `fee_rule_id` (ADR-82 §2), sauf les crédits de `OPERATOR_FEE` (somme de plusieurs règles), les droits de place et les cautions. `contract.operator_fee_basis` vaut toujours `GROSS` : recharges payées brutes (ADR-68 ; `NET_OF_REFUNDS` retirée, ADR-302).

Frais d'activation : une seule règle en vigueur par événement, de portée `EVENT`, base `PER_MEDIA`, bénéficiaire `ORG_FFEST` (comportement du dépôt, migration `0065`).

La taxe sur les ventes des commerçants eux-mêmes ne passe pas par le pool : chaque commerçant la déclare à partir de son relevé.

### 5.7 Erreurs métier du moteur

Chaque refus de la base a un SQLSTATE propre. L'API DOIT traduire le SQLSTATE (jamais le texte du message) en code stable `ProblemCode` (RFC 9457), et NE DOIT JAMAIS renvoyer le message SQL brut. La table de traduction est `apps/api/src/errors/sqlstate-map.ts` ; un SQLSTATE absent de la table donne `INTERNAL_ERROR` (500). Les codes `CL001` à `CL065` sont définis au commit `4ea39d7` ; `CL066`, `CL067` et `CL068` sont réservés par ADR-298, ADR-302 et ADR-305. Un nouveau code exige une ligne dans ce tableau.

| Situation | SQLSTATE | `ProblemCode` | Effet |
|---|---|---|---|
| Même clé, même contenu | aucun | aucun | Renvoie la transaction existante (en-tête `Idempotency-Replayed: true`) |
| Toute donnée invalide refusée par la base : lignes (moins de deux, montant nul, déséquilibre, y compris au `COMMIT` par `check_balanced`), compte inconnu, inactif ou d'un autre grand livre, en-tête de snapshot invalide, lot incomplet ou déjà rejeté, empreinte invalide, délai négatif | `CL001` | `VALIDATION_FAILED` | Refus ; erreur de programmation, alerte |
| Même clé, autre contenu | `CL002` | `IDEMPOTENCY_KEY_REUSED` | Refus et alerte |
| Grand livre verrouillé | `CL003` | `LEDGER_LOCKED` | Refus |
| Grand livre en clôture : recharge, vente, paiement ou envoi depuis l'app, en ligne | `CL004` | `EVENT_CLOSING` | Refus |
| Date dans une période close | `CL005` | `PERIOD_CLOSED` | Refus |
| Débit central pendant l'autorité de la passerelle | `CL006` | `DEBIT_AUTHORITY_EDGE` | Refus ; le terminal se tourne vers la passerelle |
| Solde insuffisant (compte du mauvais côté) | `CL007` | `INSUFFICIENT_FUNDS` | Refus en ligne ; hors ligne, la part non couverte va en `S-ATTENTE` |
| Plafond de solde dépassé (`TOPUP_CASH`, `TOPUP_OTHER`, `APP_LOAD`, `ADJUSTMENT` ; un `TOPUP` payé est crédité avec une anomalie, §11.1) | `CL008` | `WALLET_LIMIT_EXCEEDED` | Refus |
| Plafond mensuel de recharge dépassé | `CL009` | `MONTHLY_TOPUP_LIMIT_EXCEEDED` | Refus |
| Lot hors ligne déjà en cours pour ce terminal (un lot resté `PROCESSING` plus de 15 min est d'abord passé `REJECTED`, raison `ABANDONED`) ; levée d'un trou couvert par un lot en cours | `CL010` | `BATCH_IN_PROGRESS` | Refus ; le terminal attend le résultat du lot en cours |
| Lot vide ou de plus de 500 opérations | `CL011` | `BATCH_TOO_LARGE` | Refus |
| Levée d'un numéro qui n'est pas un trou | `CL012` | `SEQ_GAP_NOT_FOUND` | Refus |
| Bascule d'autorité dans un état qui ne permet pas l'action | `CL013` | `HANDOVER_INVALID_STATE` | Refus |
| Passerelle en retard (filigrane non atteint, `edge_seq` manquants) | `CL014` | `EDGE_NOT_CAUGHT_UP` | Refus ; la passerelle continue de répliquer ou de vider sa file |
| Époque d'autorité différente de l'époque courante | `CL015` | `STALE_AUTHORITY_EPOCH` | Refus ; l'émetteur cesse de débiter |
| `edge_seq` qui n'est pas le suivant attendu | `CL016` | `SEQ_OUT_OF_ORDER` | Refus |
| Lot d'un terminal dont les numéros ne sont pas continus (contrôle de l'API, avant la base) | aucun | `SEQ_OUT_OF_ORDER` | Refus `400` |
| Chaîne de la passerelle différente de celle calculée par le central | `CL017` | `CHAIN_BROKEN` | Refus et alerte ; examen manuel |
| Terminal révoqué (`device.status = REVOKED`) | `42501` (`insufficient_privilege`) | `DEVICE_REVOKED` | Refus ; le journal du terminal est importé par le back-office (§8.2) |
| Passage de statut d'événement non prévu, ou changement de statut hors de `set_event_status` | `CL018` | `EVENT_TRANSITION_INVALID` | Refus |
| Condition de clôture calculable non remplie (autorité de débit encore à la passerelle à partir de `RECONCILING`, compte d'attente, droits nets, versements en cours, positions non soldées), ou verrouillage d'un grand livre dont l'événement n'est pas `CLOSED` | `CL019` | `CLOSING_CONDITION_NOT_MET` | Refus ; le détail nomme la condition |
| Bracelet, lot ou caution dans un état qui ne permet pas l'action (restitution avec caution détenue, ou sans caution rendue hors lot `POOL`, rendu d'une caution jamais rendue, remplacement par un bracelet non neuf, lot sans préchargement, plus de 500 cautions à la clôture d'un lot…) | `CL020` | `MEDIA_STATE_INVALID` | Refus ; le détail nomme l'état |
| Numéro de séquence ou lot au-delà de `contiguous_acked_seq + max_seq_jump()` (10 000) | `CL021` | `SEQ_OUT_OF_RANGE` | Refus, sans anomalie ; terminal défaillant ou message forgé, alerte |
| Passage (`tap_id`) déjà utilisé par une autre écriture, ou écriture `ONLINE` plus de `tap_replay_window_seconds` après la lecture | `CL022` | `TAP_UNUSABLE` | Refus ; le terminal relit le bracelet |
| Demande d'approbation expirée, déjà décidée, ou décidée par son auteur ; passage d'état ou modification interdits (`decide_approval_request`, garde de `approval_request`) | `CL023` | `APPROVAL_INVALID` (409) | Refus ; une demande expirée passe `EXPIRED` (la fonction renvoie NULL, l'API répond 409) ; l'auteur refait une demande si besoin |
| Code retiré (réclamations tardives supprimées, ADR-302) | `CL024` | — | Réservé, jamais réutilisé |
| Code d'enrôlement inconnu ou déjà utilisé ; code expiré | `CL025` ; `CL026` | `ENROLLMENT_CODE_INVALID` ; `ENROLLMENT_CODE_EXPIRED` (422) | Refus ; l'administrateur génère un nouveau code (§8.2) |
| Mode de terminal non permis (par exemple `PAIRED_TPE`) | `CL027` | `DEVICE_MODE_NOT_ALLOWED` (422) | Refus |
| Numéro de série déjà porté par un terminal actif | `CL028` | `DEVICE_SERIAL_IN_USE` (409) | Refus |
| Objet dans un état qui ne permet pas l'action (catalogue d'un événement clos, session de caisse, configuration PSP, déblocage d'un portefeuille bloqué pour une autre cause, ADR-134…) | `CL029` | `CONFLICT_STATE` (409) | Refus ; le détail nomme l'état |
| Terminal suspendu | `CL030` | `DEVICE_SUSPENDED` (403) | Refus |
| Enrôlement sur un événement clos | `CL031` | `ENROLLMENT_EVENT_CLOSED` (422) | Refus |
| Session de vendeur invalide ; code PIN refusé | `CL032` ; `CL033` | `VENDOR_SESSION_INVALID` (409) ; `VENDOR_PIN_INVALID` (401) | Refus |
| Lignes de vente invalides (1 à 200 lignes) | `CL034` | `SALE_LINES_INVALID` (422) | Refus |
| Vente déjà annulée | `CL035` (et unicité `journal_transaction_reverses_once`) | `ALREADY_REVERSED` (409) | Refus |
| Annulation refusée (seule une vente du terminal, ADR-123) ; fenêtre d'annulation passée | `CL036` ; `CL040` | `REVERSAL_NOT_ALLOWED` (422) ; `REVERSAL_WINDOW_EXPIRED` (409) | Refus |
| Demande de paiement qui n'est plus en attente | `CL037` | `PAYMENT_REQUEST_NOT_PENDING` (409) | Refus |
| Bracelet bloqué ; portefeuille non actif | `CL038` ; `CL039` | `MEDIA_BLOCKED` ; `WALLET_BLOCKED` (422) | Refus |
| Fermeture d'une session de caisse par la personne qui l'a comptée | `CL041` | `FORBIDDEN` (403) | Refus ; une autre personne ferme |
| Aucune configuration PSP utilisable (jamais de repli) | `CL042` | `PSP_NOT_CONFIGURED` (409) | Refus |
| Contestation au-delà du montant net crédité, ligne de relevé déjà rapprochée ; contestation non permise pour cette recharge | `CL043` ; `CL044` | `CONFLICT_STATE` (409) | Refus |
| Politique hors ligne d'une autre portée ; version attendue différente | `CL045` ; `CL046` | `NOT_FOUND` (404) ; `CONFLICT_STATE` (409) | Refus, sans révéler l'existence |
| Recharge espèces hors ligne demandée (ADR-137) | `CL047` | `VALIDATION_FAILED` (422) | Refus |
| Brouillon de snapshot mal formé | `CL048` | `INTERNAL_ERROR` (500) | Refus et alarme : défaut du producteur |
| Version de snapshot non servie à ce terminal ; aucun snapshot disponible | `CL049` ; `CL050` | `SNAPSHOT_VERSION_UNKNOWN` ; `CONFLICT_STATE` (409) | Refus |
| Terminal non éligible au hors ligne | `CL051` | `OFFLINE_NOT_ALLOWED` (403) | Refus |
| Import du journal d'un terminal non révoqué ; empreinte des lots différente ou import déjà appliqué | `CL052` ; `CL053` | `CONFLICT_STATE` (409) | Refus |
| Troisième clé de signature valide pour un signataire | `CL054` | `CONFLICT_STATE` (409) | Refus |
| Versement supérieur au droit net disponible, versements en cours déduits | `CL055` | `PAYOUT_EXCEEDS_ENTITLEMENT` (409) | Refus |
| Modification d'un lot hors des champs permis | `CL056` | `CONFLICT_STATE` (409) | Refus |
| Code retiré (demandes de remboursement supprimées, ADR-302) | `CL057` | — | Réservé, jamais réutilisé |
| Inscription d'une passerelle : grand livre de l'événement introuvable ou ambigu | `CL058` | Non traduit à `4ea39d7` : `INTERNAL_ERROR` (500) | Refus ; traduction à ajouter |
| Assertion App Attest refusée (prestataire absent, compteur hors plage, appareil refusé) | `CL059` | Traduit par le module d'attestation (`ios-app-attest-assertion.ts`) | Refus |
| Identification : compte festivalier exigé ; agent titulaire ; pièce ou motif invalide ; identification déjà révoquée (ADR-226) | `CL060` ; `CL061` ; `CL062` ; `CL063` | `ACCOUNT_REQUIRED` (422) ; `FORBIDDEN` (403) ; `VALIDATION_FAILED` (422) ; `CONFLICT_STATE` (409) | Refus |
| Réémission de codes : un bracelet au moins n'est pas réémissible | `CL064` | Commande d'exploitation (`cashless_claimadmin`), hors API | Refus de tout le fichier |
| Numéro imprimé déjà pris | `CL065` | `PRINTED_NUMBER_TAKEN`, traduit par le service des codes (`claim-codes.service.ts`) | Refus de la ligne |
| `TOPUP_OTHER` de source autre que `ONLINE` (ADR-298) | `CL066` (à créer par la migration d'ADR-298) | `OFFLINE_NOT_ALLOWED` (403) | Refus ; défense de la base, l'API ne construit jamais ce cas |
| Paiement ou envoi depuis l'app vers un événement d'un autre prestataire ou d'une autre devise ; liaison déséquilibrée (ADR-302) | `CL067` (à créer) | `APP_WALLET_SCOPE` (409) | Refus |
| Premier crédit payé d'un rattachement inférieur aux frais d'activation plus la caution de mode C (ADR-305) | `CL068` (à créer) | `FIRST_CREDIT_TOO_LOW` (422) | Refus ; le détail donne le minimum |
| Usage de l'app que `customer_app_mode` ne permet pas, ou que l'événement a fermé (`app_load_allowed`, `app_qr_allowed`) ; envoi ou achat direct vers un bracelet non rattaché au compte ; vers un bracelet non actif qui s'active au guichet (ADR-305, ADR-306) | aucun (contrôle de l'API) | `APP_USE_NOT_ALLOWED` (409) ; `MEDIA_NOT_LINKED` (403) ; `MEDIA_NOT_ACTIVATED` (409) | Refus |
| Objet d'un autre prestataire, ou inexistant | `P0002` (`no_data_found`) | `NOT_FOUND` | Même réponse dans les deux cas, sans détail |
| Écriture manuelle sans seconde personne, type inconnu, contre-passation sans original | `23514` (`check_violation`) | `FORBIDDEN` ou `VALIDATION_FAILED` selon la contrainte | Refus |

Les fonctions de bracelet, de lot et de caution lèvent `CL020` quand l'état ne permet pas l'action, et `CL001` pour une donnée invalide. Les déclencheurs de transition des bracelets et des lots (`check_media_transition`, `check_batch_transition`), `recover_media` et les contrôles de clé (`check_batch_key`, `check_media_batch_key`, `retire_dedicated_key`) lèvent aussi `CL020`. Restent en code générique `P0001` les gardes d'ajout seul (journal, scellements, identifications) : ce sont des erreurs de programmation, traduites en `INTERNAL_ERROR` (500).

Un lot hors ligne dont la chaîne est rompue n'est pas une erreur SQL : `open_offline_batch` l'enregistre `REJECTED` (`CHAIN_BROKEN`) avec une anomalie, et l'API répond `409 CHAIN_BROKEN`.

### 5.8 Scénario de référence

`scenario_reference.json` décrit un événement complet : 48 transactions (recharges Wave, Orange Money et carte, espèces, crédits offerts, frais d'activation, ventes, annulation, vente hors ligne avec dépassement, cautions en mode C et D, clôture de caisse, résolution d'anomalie, dépôts, versements PSP, droits de place, frais, redevance, versements dont un échec, remboursements, casse partagée, expiration des crédits offerts, versements finaux). Il donne les soldes attendus de chaque compte après la transaction 23 (fin du festival) et après la dernière (fin de clôture). Le rejeu pgTAP mène ensuite l'événement jusqu'à `CLOSED` et le grand livre jusqu'à `LOCKED` : des comptes d'une même partie restent non nuls (par exemple `L-ORG-COM` à −4 745 et `L-ORG-VERS` à +39 225), mais le droit net de chaque partie vaut 0 (§12.1).

L'API DOIT le rejouer par ses propres endpoints ou constructeurs, dans un test d'intégration, et obtenir exactement ces soldes. Le rejouer une seconde fois NE DOIT créer aucune transaction. Le scénario est celui du modèle 1.2 : recharges PSP dans le grand livre de l'événement, dépôts d'espèces, remboursements. Il DOIT être refait pour ADR-302 (grand livre de l'app et liaison, paiement et envoi depuis l'app, achat « Autre », deux détenteurs, compensation dont une initiation échouée, casse à la fin de l'événement, sans remboursement). D'ici là, ses soldes ne font plus foi pour les flux retirés.

## 6. Portefeuilles

### 6.1 Portefeuille et support

Le portefeuille (`wallet`) porte les droits du festivalier ; le support (`media`) n'est qu'un identifiant. Un support perdu se bloque et un nouveau support est rattaché au même portefeuille, **sans écriture comptable** : ni préchargement du nouveau support, ni frais d'activation ; la caution suit le nouveau support (§7.8, `replace_media`).

Un portefeuille de bracelet (`wallet.kind = MEDIA`) a deux comptes : `WALLET_PAID` (crédits payés) et `WALLET_PROMO` (crédits offerts) ; le portefeuille de l'app (`wallet.kind = APP`) n'en a qu'un, `APP_WALLET` (§6.6). Solde disponible = somme des deux (`wallet_spendable`). Statuts : `ACTIVE`, `BLOCKED`, `CLOSED`. L'API DOIT refuser tout débit en ligne d'un portefeuille `BLOCKED` ou `CLOSED` (`WALLET_BLOCKED`) ; ce contrôle est applicatif, `post_transaction` ne le fait pas.

**Causes de blocage** (ADR-134). Un portefeuille bloqué après une contestation carte porte le marqueur `psp_chargeback.wallet_blocked` ; un blocage d'une autre cause (perte, fraude, décision du back-office) pose `wallet.other_block` (déclencheur `wallet_block_cause_guard`). Le déblocage après contestation (`WALLET_UNBLOCK`, deux `OPERATOR_ADMIN`, ADR-133, ADR-304) est refusé tant que `other_block` est posé (`CL029`). Seule `block_wallet_after_chargeback` annonce l'origine « contestation ».

### 6.2 Ordre de consommation

`spend_order = PROMO_FIRST` (défaut) : les crédits offerts sont consommés d'abord. `PAID_FIRST` : l'inverse. La répartition est calculée par le constructeur `PURCHASE` sur les soldes lus à l'étape 3 (§5.4). `post_transaction` garantit seulement qu'aucun des deux comptes ne passe en négatif. La même règle s'applique aux ventes hors ligne synchronisées (cas 19).

### 6.3 Plafonds réglementaires

Le profil de législation porte, tous optionnels :

| Champ | Portée |
|---|---|
| `unidentified_max_balance` | Solde payé maximal d'un portefeuille non identifié |
| `max_wallet_balance` | Solde payé maximal d'un portefeuille identifié |
| `unidentified_monthly_limit` | Total des recharges du mois civil UTC, non identifié |
| `identified_monthly_limit` | Total des recharges du mois civil UTC, identifié |

Le niveau d'identification (`NONE` ou `VERIFIED`) est **calculé**, jamais stocké (ADR-54) : `wallet_kyc_level(portefeuille, date)` vaut `VERIFIED` si le portefeuille a un client et que ce client a, à cette date, une identification déjà faite (`verified_at` ≤ date), pas encore révoquée, et dont la pièce n'est pas expirée ; sinon `NONE` (portefeuille anonyme compris). `post_transaction` appelle `check_wallet_limits` après toute écriture qui crédite un portefeuille payé. Le plafond de solde ne s'applique qu'aux apports d'argent nouveau (`TOPUP`, `TOPUP_CASH`, `TOPUP_OTHER`, `APP_LOAD`, `ADJUSTMENT`) : une annulation ou une caution rendue restitue un solde et n'est jamais refusée pour ce motif. Le plafond mensuel ne compte que `TOPUP`, `TOPUP_CASH`, `TOPUP_OTHER` et `APP_LOAD`, portefeuille par portefeuille. Le profil appliqué est celui de l'événement, à défaut le dernier profil du pays de l'émetteur ; pour le portefeuille de l'app, celui du pays du prestataire (ADR-302).

**Plafonds au guichet** (ADR-302, ADR-304, remplacent ADR-163). Une recharge en espèces ou en « Autre » n'est écrite qu'au central, qui refuse tout dépassement d'un plafond. Il n'y a plus d'espèces à rendre (`L-ESP-A-RENDRE` et `refund_cash_due` retirés) ni de dépassement au rejeu (`CASH_TOPUP_OVER_LIMIT` retiré).

Les montants à configurer pour le Sénégal restent à confirmer par le juriste (§6.5, ADR-48). En attendant, les valeurs de §17.2 sont provisoires et NE DOIVENT PAS être présentées comme validées.

**Identification d'un festivalier** (ADR-38, ADR-54). L'identification est portée par le **client** ; en V1 elle se fait au guichet :

1. Le festivalier a un compte avec un numéro de téléphone vérifié.
2. Un agent (`CASHIER` ou `ORGANIZER_ADMIN`) contrôle une pièce d'identité et saisit : type de pièce, pays d'émission, **4 derniers caractères** du numéro, date d'expiration. Ni photo, ni numéro complet, sauf si le profil de législation l'exige (`rules.kyc_storage`).
3. Le passage est enregistré dans `kyc_verification` (schéma de référence, en ajout seul) par la fonction `create_kyc_verification` (`SECURITY DEFINER`, migration `0096`, ADR-226) ; l'agent est la personne authentifiée, jamais une donnée du corps de la requête ; une pièce déjà expirée est refusée (`CL062`) : client, portefeuille présenté, méthode (`DESK` en V1 ; `ONLINE` réservé pour un futur service de vérification en ligne), agent, date, données de la pièce, statut (`VERIFIED`, `REVOKED`).
4. Un agent NE PEUT PAS identifier un portefeuille dont il est titulaire (`CL061`). Il est reconnu titulaire quand le numéro vérifié du festivalier est égal à son propre numéro (`app_user.phone`) ; deux cas restent non détectés (OP-N163, ADR-231).
5. Une identification se révoque par **deux personnes** : une demande d'approbation `KYC_REVOCATION` (`OPERATOR_ADMIN` ou `ORGANIZER_ADMIN`), avec un motif de 10 caractères au moins, approuvée par une autre personne habilitée que l'auteur de la demande ; l'exécution enregistre l'auteur de la demande et le motif (seule modification permise de `kyc_verification`) ; les plafonds non identifiés s'appliquent alors aux opérations suivantes de tous les portefeuilles du client. *Amendé le 23/11/2026 (décision du porteur, ADR-227, OP-N164) pour s'aligner sur `openapi.yaml` (`revokeKycVerification`) ; l'énoncé d'origine disait « un administrateur PEUT révoquer ».*
6. Tous les portefeuilles du client (événements, devises) sont `VERIFIED` tant qu'une identification est valide et sa pièce non expirée ; à l'expiration, ils redeviennent `NONE` sans tâche planifiée, puisque le niveau est calculé à chaque recharge (`check_wallet_limits`, à la date de l'opération).

L'interface DOIT prévoir la vérification en ligne (méthode `ONLINE`, fournisseur derrière une interface) sans l'implémenter en V1.

### 6.4 Un bracelet, un événement

Un bracelet porte un seul portefeuille, celui d'un événement, dans la devise de son grand livre (ADR-304, remplace ADR-15). Un organisateur PEUT avoir des événements dans plusieurs devises : chacun a ses bracelets. Un bracelet n'est réutilisé qu'au travers d'un lot `POOL`, remis en stock au guichet (§7.8). `attach_wallet` et le rattachement par devise sont retirés ; `media_assignment.currency` reste, égale à celle du grand livre.

### 6.5 Réseau limité (ADR-48)

Le système est conçu pour que les crédits restent un **instrument à usage limité** : utilisables seulement dans un réseau fermé. C'est l'hypothèse réglementaire retenue, à confirmer par un juriste avant le premier événement réel. Le code DOIT respecter les règles suivantes, qui fondent cette qualification ; toute exception est une décision du porteur du projet, avec une fiche ADR.

1. **Un réseau = un émetteur.** Les UV d'un bracelet ne paient que les commerçants de l'événement du bracelet (un grand livre par événement, §5). Les UV de l'app paient chez tous les organisateurs du prestataire et rechargent leurs bracelets (§6.6) : **exception** décidée par le porteur (ADR-302), à valider par le juriste. Aucun paiement chez un tiers hors du réseau du prestataire.
2. **Pas de transfert entre festivaliers.** Aucune API, aucun écran ne permet de transférer un solde d'un portefeuille à un autre, sauf le rattachement d'un bracelet de remplacement au même portefeuille (§7.8) et l'envoi par un festivalier de ses UV de l'app vers un bracelet rattaché à son propre compte (§6.6, ADR-302).
3. **Pas de retrait ni de remboursement.** Aucun retrait d'espèces ni de mobile money, aucun remboursement de solde, ni d'un bracelet ni de l'app (ADR-302). Seule une caution rendue (`deposit_policy = REFUNDABLE`, §7.9) sort de l'argent vers le festivalier.
4. **Pas de rémunération ni de crédit.** Un solde ne produit aucun intérêt ; un portefeuille ne passe jamais en négatif (hors part non couverte du hors ligne, portée par le compte d'attente).
5. **Durée limitée.** Les UV d'un bracelet sont perdues à la fin de l'événement (casse, §12). Les UV de l'app n'ont pas de date de fin (ADR-302) : **exception**, à valider par le juriste.
6. **Plafonds paramétrables** par profil de législation (§6.3), sans valeur codée en dur.
7. **Réversibilité.** Si le juriste conclut que l'exemption ne s'applique pas, le détenteur des fonds (§4.4, ADR-11) DOIT pouvoir être un établissement agréé partenaire sans changer le grand livre ni les API. Avec deux détenteurs (ADR-294), l'application de cette règle à l'argent encaissé par le prestataire dans l'app est un **point ouvert**, à trancher avec l'avis du juriste (`CHANGEMENTS_2.0.md`).

**Modèle `PLATFORM` (ADR-313).** Le réseau garde **un seul émetteur** (la plateforme) pour tous les
prestataires ; les règles 1 à 7 ci-dessus s'appliquent à ses UV sans changement, et la conversion
explicite ne change pas à elle seule leur qualification juridique : celle-ci dépend de ces règles et
de l'avis écrit du juriste (OP-B3, OP-N236).

**Avis du juriste exigé** (ADR-302). Les exceptions aux règles 1 et 5 font sortir le portefeuille de l'app des conditions retenues pour l'instrument à usage limité. Il NE DOIT PAS être servi en production sans l'avis écrit du juriste (mode `APP_WALLET` absent de `app_modes_allowed` du pays, §4.2, §6.7, ADR-306). La perte des UV non consommées d'un bracelet est aussi à faire valider (droit de la consommation).

### 6.6 Portefeuille de l'app (ADR-302)

- **Titulaire** : le compte du festivalier (numéro vérifié, §8.5) ; un portefeuille par prestataire et par devise (`wallet.kind = APP`, compte `L-APP-<id>`, grand livre de l'app). Lié à aucun événement, sans date de fin, jamais en casse.
- **Alimentation** : achats d'UV dans l'app seulement (`TOPUP`, PSP, sur le compte du prestataire, §11.1), frais selon `customer_fee_mode` du moyen (§4.2). Le guichet ne recharge pas le portefeuille de l'app.
- **Usages** : paiement par QR chez un commerçant de tout événement `LIVE` d'un organisateur du prestataire (`APP_SPEND` et `APP_PURCHASE`) ; envoi vers un bracelet rattaché à son compte, d'un événement `LIVE` d'un organisateur du prestataire (`APP_SPEND` et `APP_LOAD`) ; un bracelet non actif n'est activé par l'envoi que si son lot est réservé à cet événement, sans crédits offerts ni caution de mode D (§7.8, ADR-305). Code PIN exigé (ADR-245). Même devise exigée (`CL067`).
- **Interdits** : transfert vers un autre festivalier, retrait, remboursement, retour d'UV d'un bracelet vers l'app.
- **Plafonds** : ceux de §6.3, au niveau d'identification du client.
- **Liaison** : chaque événement a un compte `L-LIAISON-<événement>` dans le grand livre de l'app et un compte `A-LIAISON-APP` dans le sien ; G10 garantit leur égalité. Au début du règlement de l'événement, et jamais avant (ADR-305), `LIAISON_SETTLEMENT` fait passer l'argent du grand livre de l'app à l'événement ; la compensation entre détenteurs solde le reste (§11.5).
- **Grand livre de l'app** : toujours `OPEN`, jamais clos ni verrouillé ; scellé comme les autres (§13.7).
- **Arrêté mensuel** (ADR-305) : le premier jour de chaque mois (UTC), pour le mois écoulé, le système écrit la redevance de la plateforme sur les frais HT du prestataire (`PLATFORM_FEE`, si `IN_POOL`), puis solde le droit net du prestataire par un versement à lui-même (`PAYOUT_INITIATED`, puis `PAYOUT_CONFIRMED` vers `A-DETENTEUR-OPE`, confirmé par le système : l'argent est déjà chez lui) ; la redevance suit le cycle des versements à la plateforme (§11.4).
- **Contestation carte** : `CHARGEBACK` dans le grand livre de l'app, supportée par le prestataire au-delà du solde.
- **Mode** : le portefeuille de l'app n'existe qu'en `customer_app_mode = APP_WALLET` (§6.7, ADR-306).

### 6.7 Usages de l'app selon le pays (ADR-306)

Ce que l'app festivalier peut faire dépend du pays du prestataire, parce que la loi diffère d'un pays à l'autre. Trois niveaux décident :

1. **Le pays** : le profil de législation liste les modes permis (`jurisdiction_profile.app_modes_allowed`). Tant que l'avis écrit du juriste manque, il ne permet que `NONE`.
2. **Le prestataire** choisit un mode dans cette liste (`customer_app_mode`, §4.2) ; par défaut, le plus large permis, dans l'ordre `NONE` < `MEDIA_TOPUP` < `MEDIA_TOPUP_QR` < `APP_WALLET`.
3. **L'organisateur** peut fermer, pour son événement, l'achat ou l'envoi depuis l'app vers ses bracelets (`app_load_allowed`) et le paiement par QR à ses stands (`app_qr_allowed`). Ces interrupteurs ne peuvent que fermer : un usage n'est permis que si le mode le permet **et** que l'interrupteur est ouvert. Le back-office grise un interrupteur sans effet dans le mode du prestataire et dit pourquoi ; un changement de mode ne les modifie pas.

| Mode | Achat d'UV dans l'app | Paiement par QR | Solde dans l'app |
|---|---|---|---|
| `NONE` | Aucun : achats au guichet seulement | Refusé | Aucun |
| `MEDIA_TOPUP` | Directement sur un bracelet rattaché au compte (`TOPUP` et `APP_LOAD` liées, §5.3) | Refusé | Aucun |
| `MEDIA_TOPUP_QR` | Comme `MEDIA_TOPUP` | Payé avec le portefeuille d'un bracelet rattaché, de l'événement du commerçant (`PURCHASE`, en ligne, code PIN) ; s'il y en a plusieurs, le festivalier choisit dans l'app | Aucun |
| `APP_WALLET` | Vers le portefeuille de l'app, puis envoi vers un bracelet (§6.6) | Payé avec le portefeuille de l'app (`APP_SPEND` et `APP_PURCHASE`) | Portefeuille de l'app |

Un usage non permis, par le mode ou par l'événement, est refusé (`APP_USE_NOT_ALLOWED`, §5.7). Dans tous les modes, l'app sert à créer un compte, rattacher et consulter ses bracelets et déclarer une perte. En `NONE` et `MEDIA_TOPUP`, les terminaux iOS, qui n'encaissent qu'en QR, n'ont pas d'usage.

**Achat direct sur un bracelet** (`MEDIA_TOPUP`, `MEDIA_TOPUP_QR`) :

- le festivalier choisit un bracelet rattaché à son compte, d'un événement `LIVE` d'un organisateur du prestataire, avec `app_load_allowed` vrai ; conditions d'activation : celles d'un envoi (§7.8) ;
- **avant de lancer le paiement**, l'API contrôle tout ce que l'écriture contrôlera : statut de l'événement et du bracelet, interrupteur, conditions d'activation, minimum du premier crédit (`FIRST_CREDIT_TOO_LOW`, §7.8) et plafonds du portefeuille du bracelet ; elle refuse l'achat s'il ne passerait pas ;
- l'argent est encaissé sur le compte du prestataire chez le PSP et passe par le grand livre de l'app, comme dans le mode `APP_WALLET` : mêmes moyens (`app_psp_selection`), mêmes frais (`customer_fee_mode`), même liaison et même règlement de la liaison (§6.6, §11.5) ; seul le portefeuille de l'app manque ;
- un achat payé qui dépasse malgré tout un plafond du bracelet (§6.3, achats simultanés) est crédité, avec `APP_TOPUP_OVER_LIMIT` ;
- **paiement qui ne peut plus être crédité** : si, à la confirmation du PSP, `APP_LOAD` ne peut plus être écrite (événement sorti de `LIVE`, bracelet bloqué, perdu ou retiré entre-temps, interrupteur fermé, premier crédit devenu insuffisant), l'argent est porté au crédit de `L-APP-A-REMBOURSER` et une anomalie `APP_DIRECT_LATE_PAYMENT` est ouverte. Le prestataire rembourse le festivalier à la main, hors du système, puis l'écrit par un `ADJUSTMENT` à deux (débit `L-APP-A-REMBOURSER`, crédit du compte d'argent qui a payé). Ce n'est pas un remboursement de solde (§6.5 règle 3) : les UV n'ont jamais existé.

## 7. Bracelets NFC

### 7.1 Puce et principe

Les bracelets sont des MIFARE Ultralight EV1 **MF0UL11** (48 octets utilisateur, pages 4 à 15). Le bracelet ne porte **aucun montant**, seulement une identité opaque. Le grand livre central est l'unique vérité sur les soldes.

Le serveur ne stocke jamais l'identité en clair : il stocke `media.token_hash = SHA-256(identité)`.

**Plates-formes** (ADR-290 K5). Seuls les terminaux Android lisent et écrivent la puce. Un terminal iOS n'est jamais enrôlé en `TOPUP_DESK`, ne reçoit aucun mot de passe de bracelet et identifie le festivalier par QR seulement. L'app festivalier ne lit jamais la puce (ADR-42).

### 7.2 Format B, version 1.0

28 octets, pages 4 à 10. La page 4 est lisible sans mot de passe ; les pages 5 à 10 sont protégées en lecture et en écriture.

| Page | Octets | Champ | Contenu | Accès |
|---|---|---|---|---|
| 4 | 0 | Version majeure | `1`. Un terminal DOIT refuser un majeur inconnu | Libre |
| 4 | 1 | Version mineure | `0`. Un terminal DOIT accepter un mineur plus récent | Libre |
| 4 | 2–3 | Index de clé | 0 à 65 535, big-endian | Libre |
| 5–8 | 4–19 | Identité | 16 octets d'un générateur cryptographique, sans lien avec l'UID ni la personne | Mot de passe |
| 9 | 20 | Drapeaux | `0` en version 1.0 | Mot de passe |
| 9 | 21–23 | Réservé | Zéros | Mot de passe |
| 10 | 24–27 | CRC | CRC-32/ISO-HDLC (zlib) des octets 0 à 23, big-endian | Mot de passe |

L'emplacement et le sens de la page 4 sont gelés pour toutes les versions futures. Le CRC détecte une lecture ou une écriture ratée, pas une falsification. Contrôle : CRC de « 123456789 » = `CBF43926`.

Vecteur de test (index de clé 1) :

```text
Page 4  : 01 00 00 01
Pages 5-8 : 3f9a1c7e 5b2d48e0 a6c4f1d2 9b7e0c53   (identité)
Page 9  : 00 00 00 00
Page 10 : 67 2f 43 29                          (CRC)
```

Réglages de protection de la puce : `AUTH0 = 5`, `PROT = 1` (lecture et écriture protégées), `AUTHLIM = 0` (pas de blocage après échecs).

### 7.3 Dérivation du mot de passe

Chaque bracelet a son propre mot de passe (`PWD`, 4 octets) et son accusé (`PACK`, 2 octets), dérivés par une KDF **NIST SP 800-108 en mode compteur**, PRF HMAC-SHA256, calculée par un seul appel AWS KMS `GenerateMac` sur une clé `HMAC_256` qui ne sort jamais du KMS :

```text
message = 00000001                                  compteur (4 octets)
       || "CASHLESS/UL-EV1/PWD/v1"                  label (22 octets ASCII)
       || 00
       || operator_id (16 octets) || key_index (2 octets, big-endian) || UID (7 octets)
       || 00000030                                  longueur voulue : 48 bits
okm  = GenerateMac(KeyId = tag_key[operator_id, key_index].kms_key_ref, HMAC_SHA_256, message)
PWD  = okm[0..3]      PACK = okm[4..5]
```

Vecteur (clé de test `00 01 … 1f`, `operator_id = 00000000-0000-0000-0000-000000000002`, index 1, UID `04 a1 b2 c3 d4 e5 f6`) : `PWD = 28 3e 8c 48`, `PACK = 42 8c`.

Table `tag_key` : une clé par (prestataire, index), `status` `ACTIVE` / `DECRYPT_ONLY` / `RETIRED`, `scope` `SHARED` ou `DEDICATED`. Une nouvelle série de bracelets utilise un nouvel index ; les anciennes clés passent en `DECRYPT_ONLY`.

Les terminaux NE DOIVENT JAMAIS détenir de clé maître. Seuls le processus de personnalisation, au service des postes dans un environnement contrôlé, et le service du contrôle quotidien (§7.4) appellent `GenerateMac`.

**Travaux de clé** (ADR-102). Créer, faire tourner, désactiver ou retirer une clé de bracelet est un travail (`tag_key_job`) qui exige une demande d'approbation à deux (`OPERATOR_ADMIN` auteur et valideur distincts). Aucun rôle n'insère directement un travail : `enqueue_tag_key_job` (API, demande `APPROVED`) et `enqueue_tag_key_child_job` (personnalisation) fixent eux-mêmes son contenu, et chaque exécutant vérifie la demande (`tag_key_job_refusal`) avant tout appel au KMS.

### 7.4 Stockage chiffré de PWD et PACK

`PWD || PACK` est dérivé **une seule fois**, à la personnalisation, puis stocké chiffré dans `media.pwd_pack_enc` (chiffrement enveloppe). Le KMS n'est pas appelé bracelet par bracelet pendant l'exploitation.

| Clé KMS | Type | Usage | Table |
|---|---|---|---|
| Clé de dérivation | `HMAC_256` | `GenerateMac` | `tag_key.kms_key_ref` |
| Clé d'emballage | `SYMMETRIC_DEFAULT` | Chiffre la clé de données (`GenerateDataKey`, `Decrypt`) | `tag_data_key.wrapping_kms_key_ref` |

- La clé de données (DEK, AES-256) est stockée uniquement chiffrée (`tag_data_key.encrypted_dek`). Une seule DEK active par (prestataire, index) (index unique).
- Chiffrement : AES-256-GCM, nonce aléatoire de 12 octets. Valeur stockée : `nonce (12) || chiffré (6) || tag (16)` = 34 octets, avec `media.pwd_pack_dek_id`.
- AAD : `"CASHLESS/PWDPACK/v1" || media.id (16) || operator_id (16) || key_index (2) || nfc_uid (7)`.
- La base refuse un bracelet NFC personnalisé sans chiffré, ou un chiffré de mauvaise longueur.
- Construction d'un snapshot : un seul `Decrypt` de la DEK, déchiffrement local, effacement de la DEK en mémoire à la fin.
- Contrôle quotidien : recalculer par `GenerateMac` un échantillon de 100 bracelets et comparer en temps constant ; un passage par prestataire et par 24 h. Un écart donne un compte rendu `MISMATCH` et une ligne d'audit par bracelet, pas une anomalie ; une panne du service de clés donne `ERROR` et un nouvel essai au passage suivant (ADR-92).
- Rotation de DEK : nouvelle version `ACTIVE`, ancienne en `DECRYPT_ONLY`, rechiffrement en tâche de fond.
- Droits IAM (tableau des processus, §2.3) : le **service des clés de bracelet**, qui sert `POST /media/auth-keys` et construit les snapshots, a `kms:Decrypt` sur la clé d'emballage ; seuls le service de personnalisation et le service du contrôle quotidien ont `kms:GenerateMac` sur la clé de dérivation. Le rôle de l'API publique n'a aucun de ces droits, et seuls les processus des clés lisent les colonnes chiffrées (ADR-84).
- **Mot de passe jamais en clair hors du processus qui le calcule** (ADR-86) : il voyage chiffré pour une clé publique à usage unique du poste ou du terminal (ECDH P-256) et n'entre jamais dans le registre d'idempotence ; une DEK déchiffrée reste en mémoire 5 minutes au plus (réglable), effacée à l'expiration et à l'arrêt ; la personnalisation n'a pas `kms:Decrypt` et scelle les mots de passe sous une clé de données de session (`GenerateDataKey`) ; tout tampon en clair est mis à zéro après usage.

Vecteur (valeurs de test) : DEK `10 11 … 2f`, nonce `00 01 … 0b`, `media.id = 40000000-0000-0000-0000-000000000001`, clair `28 3e 8c 48 42 8c` → `pwd_pack_enc = 000102030405060708090a0bf282e1ec76777dd9d1a82c60ad37fdcb0c2afc4a80b2`.

### 7.5 Personnalisation

La personnalisation est faite par une personne qui a le rôle `PERSONALIZER` (portée prestataire, aucun autre droit), seule à appeler `registerPersonalizedMedia` et `associateClaimCode` ; chaque bracelet est tracé avec son auteur (ADR-85).

1. Lire l'UID (7 octets) et la signature d'originalité NXP (`READ_SIG`, `3Ch`) ; refuser une puce dont la signature est invalide. Enregistrer le résultat (`media.signature_ok`). La signature est vérifiée par le poste, pas par le serveur (OP-N46).
2. Générer l'identité (16 octets aléatoires), prendre l'index de clé actif du lot, écrire les pages 4 à 10, relire et vérifier le CRC.
3. Obtenir `PWD` et `PACK` du KMS ; écrire `PWD` (page `0x12`) et `PACK` (page `0x13`), puis `AUTH0 = 5`, `PROT = 1`, `AUTHLIM = 0`. S'authentifier avec le nouveau mot de passe avant toute relecture de contrôle.
4. Enregistrer côté serveur (`registerPersonalizedMedia`) : `token_hash`, `nfc_uid`, version, `key_index`, `signature_ok`, `originality_sig_sha256` (SHA-256 de la signature lue, ADR-59), `pwd_pack_enc`, `pwd_pack_dek_id`, `personalized_at`, `batch_id`, statut `PERSONALIZED`. Associer le code imprimé à la puce (`associateClaimCode`, ou import du fichier de l'imprimeur, §7.8).
5. Verrouiller selon la politique de réutilisation du lot. `SINGLE_USE` : pages 4 à 8 et configuration. `POOL` : page 4 et configuration seulement (l'identité sera réécrite). Pages 9 et 10 jamais verrouillées. **Le verrouillage est irréversible** : l'outil DOIT demander une confirmation avant la première série.

### 7.6 Lecture à chaque passage (Android)

La lecture complète (`TapInput` : `nfc_uid`, `token_hash`, `counter`, `key_index`, `pack_verified`, signature, `occurred_at`) est envoyée avec la requête qui l'utilise : `activateMedia` (`tap`) et `replaceMedia` (`new_media_tap`) la portent obligatoirement, et le serveur la vérifie dans la transaction ; une requête qui ne porte qu'un `tap_id` est refusée (`422`, ADR-103).

Le terminal DOIT utiliser le mode lecteur Android (`NfcA.transceive`, sans vérification NDEF) et envoyer les commandes brutes :

1. UID, puis `FAST_READ` (`3Ah`) de la page 4 : version et index. Refuser un majeur inconnu.
1 bis. `READ_SIG` (`3Ch`) à **chaque passage** (ADR-59) : vérifier la signature d'originalité NXP pour l'UID lu (clé publique NXP embarquée) et refuser une signature invalide ; hors ligne, comparer aussi son empreinte à `originality_sig_sha256` du snapshot. `GET_VERSION` n'est pas utilisé au paiement.
2. `PWD` et `PACK` pour (index, UID) : depuis le snapshot local, ou en ligne par `POST /media/auth-keys` (`getMediaAuthKey`, service des clés de bracelet, réponse chiffrée pour le terminal, ADR-86). Hors ligne et absent du snapshot : refuser. Un terminal sans droit au hors ligne (politique effective `offline_enabled = false`, dont tout téléphone personnel) n'est pas tenu d'avoir un snapshot : il obtient `PWD` et `PACK` par `POST /media/auth-keys`.
3. `PWD_AUTH` (`1Bh`) ; vérifier que le `PACK` renvoyé est celui attendu.
4. `FAST_READ` des pages 5 à 10 ; vérifier le CRC sur les pages 4 à 9.
5. `INCR_CNT` (`A5h`) puis `READ_CNT` (`39h`) sur le compteur 2 (celui des vecteurs du banc de mesure) ; la valeur lue accompagne l'opération.
6. Envoyer au serveur `token_hash`, UID, compteur, signature d'originalité (`originality_signature`, obligatoire), montant et clé d'idempotence, dans une requête signée par la clé du terminal.

Le serveur appelle `register_tap`, puis `post_transaction`, puis `consume_tap`. `register_tap` contrôle : terminal du même prestataire que le bracelet ; identité ; liaison avec l'UID ; signature identique à celle de la personnalisation ; validité du lot et de l'événement ; unicité du compteur. Elle renvoie `TABLE(result text, tap_id bigint)` : le résultat et l'identifiant du passage enregistré (`tap_id` est NULL quand aucun passage n'est enregistré, par exemple sur un refus avant trace).

**Un passage sert à une seule écriture** (`consume_tap(tap_id, transaction_id)`). L'écriture rattache son passage par `consume_tap`, dans la même transaction SQL que `post_transaction`. La fonction est idempotente pour la même écriture. Elle refuse avec `CL022 TAP_UNUSABLE` un passage lié à une demande de rattachement (ADR-90, migrations `0024` et `0026`), un passage déjà utilisé par une autre écriture, ou une écriture `ONLINE` qui arrive plus de `tap_replay_window_seconds` après la réception de la lecture. Une opération de lot hors ligne consomme son passage quel que soit le délai de synchronisation. Avec `tap_replay_window_seconds = 0`, la base garde un délai d'une seconde : le parcours en deux temps (`POST /taps`, puis paiement) n'est alors plus utilisable en pratique, seul le parcours en un aller-retour reste possible.

**Frontières de transaction SQL** (paiement en ligne) :

1. **Lecture seule** (`POST /taps`) : `register_tap` dans sa propre transaction, validée. Le passage est enregistré et son `tap_id` est renvoyé. Le paiement qui suit (`POST /payments` avec `tap_id`) ne rappelle pas `register_tap` ; il appelle `consume_tap` dans la transaction de l'écriture.
2. **Lecture embarquée dans le paiement** : `register_tap`, `post_transaction` et `consume_tap` DOIVENT être dans la **même** transaction SQL. Si le paiement est refusé (solde insuffisant, bracelet bloqué…), tout est annulé : le passage n'est pas enregistré, et un nouvel essai avec la même lecture reste possible.
3. **Effets de sécurité** : quand `register_tap` renvoie `CLONE_SUSPECTED`, `UID_MISMATCH` ou `SIGNATURE_MISMATCH`, la mise en liste noire et l'anomalie DOIVENT être validées dans une transaction séparée, même si le paiement échoue.
4. Un nouvel essai avec **une nouvelle lecture** (nouveau compteur) est toujours sûr.

Les mots de passe déchiffrés NE DOIVENT exister qu'en mémoire, le temps d'une authentification, puis être effacés.

Réponses de `register_tap` (champ `result`) : `OK`, `UNKNOWN`, `NOT_ACTIVATED`, `BLOCKED`, `REPLACED`, `RELEASED`, `RETIRED`, `UID_MISMATCH`, `SIGNATURE_MISMATCH`, `SIGNATURE_MISSING`, `CLONE_SUSPECTED`, `WRONG_EVENT`, `BATCH_INACTIVE`. `POST /taps` les renvoie telles quelles dans le champ `result`, avec le statut HTTP 200, et renvoie `tap_id` quand il existe. Les opérations d'écriture (paiement, activation…) les traduisent en erreurs `MEDIA_UNKNOWN`, `MEDIA_NOT_ACTIVATED`, `MEDIA_BLOCKED`, `MEDIA_REPLACED`, `MEDIA_RELEASED`, `MEDIA_RETIRED`, `MEDIA_UID_MISMATCH`, `MEDIA_SIGNATURE_MISMATCH`, `MEDIA_SIGNATURE_MISSING`, `MEDIA_CLONE_SUSPECTED`, `MEDIA_WRONG_EVENT`, `MEDIA_BATCH_INACTIVE`.

Détection de copie :

- UID différent de celui enregistré : `UID_MISMATCH`, bracelet en liste noire, anomalie.
- Signature lue différente de celle de la personnalisation : `SIGNATURE_MISMATCH`, bracelet en liste noire, anomalie `SIGNATURE_MISMATCH`.
- Signature absente alors que la puce a une signature enregistrée : en ligne, `SIGNATURE_MISSING` (le terminal relit le bracelet ; ni liste noire, ni anomalie) ; hors ligne (opération de lot), l'opération déjà faite est gardée et une anomalie `SIGNATURE_MISMATCH` est ouverte.
- Même valeur de compteur vue deux fois : `CLONE_SUSPECTED`, liste noire, anomalie `COUNTER_DUPLICATE`. **Exceptions (même lecture, ADR-50, ADR-71)** : si la lecture vient du **même terminal**, avec le **même UID** et le même compteur, c'est la même lecture, et `register_tap` renvoie le même résultat et le même `tap_id`, sans anomalie ni nouvel enregistrement :
  - quel que soit le délai, si cette lecture n'a encore servi à aucune écriture (un lot hors ligne qui ne cite pas `online_tap_id` ne met donc pas le bracelet en liste noire) ;
  - si elle a déjà servi à une écriture, seulement dans `tap_replay_window_seconds` (événement du terminal, défaut 120 s) après sa réception (renvoi réseau).

  Dans les deux cas, `consume_tap` garantit qu'un renvoi ne permet pas d'écriture supplémentaire. Une opération de lot hors ligne PEUT aussi citer la lecture enregistrée en ligne (`online_tap_id`, paramètre `p_online_tap`) : elle la réutilise si c'est le même bracelet, le même compteur, le même UID, le même terminal et qu'elle n'a servi à aucune écriture, quel que soit le délai.
- Compteur plus petit sur un passage plus récent (tolérance 2 min) : vue `counter_time_inversion`, enquête.
- Un saut du compteur vers l'avant est normal et NE DOIT PAS être signalé.

Les commandes `INCR_CNT` et `READ_CNT` et le comportement de la puce après un refus DOIVENT être vérifiés sur de vrais bracelets avant le code de l'app terminal (ADR-39 ; action 1 de POINTS_OUVERTS §7).

### 7.7 Lots de bracelets

Les bracelets sont commandés, personnalisés et livrés par lots (`media_batch`). Un lot naît `ORDERED` par `create_media_batch` (auteur obligatoire, historique « Création du lot ») ; il se modifie par `update_media_batch` (liste blanche de champs, `CL056`) et change de statut par `set_media_batch_status` ; l'API n'écrit jamais directement dans `media_batch` (ADR-216, OP-N60 levé). Un lot appartient à un organisateur ; il est réservé à un événement (`event_id`) ou réutilisable sur tous les événements de l'organisateur (`event_id` vide).

| Champ | Valeurs | Règle |
|---|---|---|
| `kind` | `PUBLIC`, `STAFF`, `VIP` | Les bracelets servent exclusivement au paiement cashless (ADR-41) |
| `quantity`, `key_index`, `print_order_ref` | | Taille, clé de dérivation, commande d'impression |
| `status` | `ORDERED`, `PERSONALIZED`, `DELIVERED`, `ACTIVE`, `SUSPENDED`, `CLOSED` | Seul un lot `ACTIVE` paie |
| `preload_promo_amount` | ≥ 0 | Crédits offerts posés sur chaque bracelet du lot à son activation |
| `deposit_amount`, `deposit_mode` | 0 ou montant ; `FROM_BALANCE` (C) ou `SEPARATE` (D) | Une caution a toujours un mode, et inversement |
| `key_mode` | `SHARED`, `DEDICATED` | Clé dédiée : lot réservé à un événement, usage unique |
| `reuse_policy` | `SINGLE_USE`, `POOL` (`PERSONAL` retiré, ADR-304) | Clés dédiées : `SINGLE_USE` imposé |

**Validité au passage** (`register_tap`, avant toute trace) : lot `ACTIVE`, sinon `BATCH_INACTIVE` ; organisateur du terminal = organisateur du lot, et si le lot est réservé, événement du terminal = événement du lot, sinon `WRONG_EVENT`. Hors ligne, le snapshot transmet `batch_event_id` et `batch_status` et le terminal applique la même règle.

**Préchargement.** Pour un lot à `preload_promo_amount` > 0, `activate_media` appelle `preload_media` : une transaction `PROMO_CREDIT` par bracelet (`L-ORG-PROMO` au débit, `L-WAL-X` au crédit), idempotente. Le portefeuille DOIT avoir un compte `WALLET_PROMO`. `preload_batch(lot, limite DEFAULT 500)` (`catchUpBatchPreload`) précharge en rattrapage, par tranches, au plus `limite` bracelets actifs du lot qui ne l'ont pas été, et renvoie leur nombre : l'appelant relance jusqu'à 0. Un lot sans préchargement est refusé (`CL020`).

**Clé dédiée.** Pour un grand événement, un lot PEUT utiliser une clé maître réservée à cet événement (`tag_key.scope = DEDICATED`, `dedicated_event_id`). La base impose la cohérence (clé dédiée seulement pour les lots de son événement ; un bracelet porte l'index de son lot ; une clé non active ne personnalise pas de nouveau lot). Après l'événement, `retire_dedicated_key` (possible quand tous les lots de la clé sont clos ; travail de clé approuvé à deux, exécuté par le processus de personnalisation, ADR-102) passe la clé et sa DEK en `RETIRED`, efface les mots de passe stockés et retire les bracelets ; l'application DOIT ensuite désactiver la clé dans KMS (`DisableKey`, puis `ScheduleKeyDeletion`) et renseigner `kms_disabled_at`.

**Cycle de vie d'un lot** (passages usuels ; la table `media_batch_transition` fait foi ; tracés dans `media_batch_status_history`) :

```mermaid
stateDiagram-v2
  [*] --> ORDERED
  ORDERED --> PERSONALIZED
  PERSONALIZED --> DELIVERED
  DELIVERED --> ACTIVE
  ACTIVE --> SUSPENDED: stock volé ou compromis
  SUSPENDED --> ACTIVE: levée
  ORDERED --> CLOSED: commande annulée
  ACTIVE --> CLOSED
  SUSPENDED --> CLOSED
  CLOSED --> [*]
```

`close_batch` retire les bracelets encore en circulation et acquiert les cautions non rendues (`DEPOSIT_FORFEITED`). Les soldes restants passent en casse à la fin de l'événement (§12, ADR-302). Pour un gros lot, les cautions s'acquièrent d'abord par tranches : `forfeit_batch_deposits(lot, limite DEFAULT 500)` renvoie le nombre de cautions restantes, et l'appelant relance jusqu'à 0. `close_batch` refuse (`CL020`) s'il reste plus de 500 cautions détenues. La tenue de ces traitements par tranches sur un lot de 5 000 bracelets reste à prouver en recette V1 (ADR-98, OP-N61).

**Inventaire** (vue `batch_inventory`, `getMediaBatchInventory`) : commandés, enregistrés, en stock, remis, actifs, suspendus, en liste noire, remplacés, rendus, en fin de vie, manquants au registre. Le back-office DOIT l'afficher par lot.

### 7.8 Cycle de vie d'un bracelet

Le diagramme montre les passages usuels. La liste complète est la table `media_transition` du schéma, qui fait foi (elle inclut par exemple la mise en liste noire depuis `ISSUED` ou `SUSPENDED`, et `DESTROYED`). Chaque changement est tracé dans `media_status_history` (raison, auteur, valideur, date), que l'API ne peut ni modifier ni effacer (ADR-94). Le statut d'un bracelet change seulement par les fonctions de la base ; `media_set_status` ne pose que `SUSPENDED` et `BLACKLISTED` (ADR-216).

```mermaid
stateDiagram-v2
  [*] --> PERSONALIZED
  PERSONALIZED --> ISSUED: remis
  ISSUED --> ACTIVE: activé (voir « Activation »)
  ACTIVE --> SUSPENDED: perte déclarée
  SUSPENDED --> ACTIVE: retrouvé (si REACTIVATE)
  SUSPENDED --> REPLACED
  ACTIVE --> REPLACED: abîmé
  ACTIVE --> BLACKLISTED: fraude
  BLACKLISTED --> ACTIVE: enquête, deux personnes
  ACTIVE --> RELEASED: rendu, solde à 0
  RELEASED --> ISSUED: lot POOL seulement
  RELEASED --> RETIRED
  ACTIVE --> RETIRED: règlement de l'événement ou lot clos
  REPLACED --> [*]
  RETIRED --> [*]
```

| Statut | Réponse à un passage en caisse |
|---|---|
| `PERSONALIZED`, `ISSUED` | `NOT_ACTIVATED`. Une recharge au guichet (`TOPUP_CASH`, `TOPUP_OTHER`) l'accepte sur un bracelet `ISSUED`, qu'elle active ; un paiement la refuse (ADR-305) |
| `ACTIVE` | `OK` si le lot et l'événement sont valides |
| `SUSPENDED`, `BLACKLISTED` | `BLOCKED` (le passage est tracé) |
| `REPLACED` | `REPLACED` |
| `RELEASED` | `RELEASED` |
| `RETIRED`, `DESTROYED` | `RETIRED` |

**Politiques de réutilisation** (`media_batch.reuse_policy`) :

| Politique | Usage | Règles |
|---|---|---|
| `SINGLE_USE` (défaut) | Bracelets tissu, lots à clé dédiée | Un événement, une personne ; le festivalier le garde, sauf caution rendue ; retiré au début du règlement de son événement (ADR-305) |
| `POOL` | Badges d'hôtel, bracelets silicone | Réattribuable après restitution ; **identité réécrite** à chaque réattribution ; non rendu, retiré au début du règlement de son événement |

**Opérations** (fonctions SQL, à exposer par l'API) :

| Fonction | Règle |
|---|---|
| `activate_media(bracelet, portefeuille)` | Remise puis rattachement ; ligne dans `media_assignment` (bracelet, portefeuille, devise, identité, dates) ; appelée au guichet par la lecture du bracelet (`activateMedia`) pour un lot à crédits offerts ou à caution de mode D, sinon par le premier crédit payé, dans la même transaction (ADR-304, ADR-305). Le portefeuille est celui du compte rattaché avant activation, s'il y en a un, sinon un portefeuille anonyme créé pour l'occasion. Si le lot n'est réservé à aucun événement, l'événement DOIT être donné (sinon refus) : celui du terminal du guichet ; un envoi depuis l'app n'active qu'un bracelet d'un lot réservé |
| `release_media` | Restitution, seulement pour une caution rendue ou un lot `POOL` (ADR-304), pendant `LIVE`, `CLOSING` ou `RECONCILING` (ADR-305) ; refusée (`CL020`) tant qu'un portefeuille du bracelet n'a pas un solde nul (après la casse du guichet de retour, §7.9) ou que sa caution est détenue. Les soldes sont verrouillés pendant le contrôle |
| `reassign_pool_media(bracelet, empreinte de la nouvelle identité)` | Route `reassignPoolMedia`, distincte de la restitution (ADR-93) : lot `POOL` et bracelet `RELEASED` seulement (`409` sinon), rôle `CASHIER` ou `SUPERVISOR` sur un terminal du guichet, clé d'idempotence obligatoire, jamais hors ligne. Le terminal tire la nouvelle identité, l'enregistre dans son journal local avant d'écrire la puce (pages 5 à 8, puis CRC), relit, puis envoie son SHA-256 ; un renvoi avec la même identité est accepté sans erreur (ADR-270, ADR-290 K6). L'empreinte ne doit être ni celle d'un bracelet, ni une identité passée (`409`). L'ancienne rejoint `media_identity_history` ; tout passage avec elle renvoie `CLONE_SUSPECTED` et ouvre une anomalie `RETIRED_IDENTITY` |
| `replace_media(ancien, nouveau)` | Ancien en `REPLACED` ; le nouveau reprend le portefeuille, sans écriture comptable ; même organisateur. L'ancien DOIT être `ACTIVE` ou `SUSPENDED` ; le nouveau DOIT être neuf : `PERSONALIZED` ou `ISSUED`, sans portefeuille ni caution. **La caution suit le bracelet** : une caution `HELD` passe au nouveau bracelet (l'ancien repasse à `NONE`) ; avec une caution `HELD`, le nouveau DOIT venir d'un lot de même mode de caution. Les anomalies ouvertes du bracelet le suivent (migration `0082`, ADR-100). Refus : `CL020`. Le rattachement du nouveau bracelet passe par un chemin interne : pas de préchargement (`preload_media` n'est pas appelé, les crédits offerts restent sur le portefeuille) |
| `recover_media` | Bracelet retrouvé : `RETIRED` si `lost_media_policy = END_OF_LIFE`, `ACTIVE` si `REACTIVATE` |
| `reinstate_media` | Sortie de liste noire (`requestMediaReinstatement`) : seulement avec une demande d'approbation `REINSTATE_MEDIA` approuvée, du même prestataire, pour ce bracelet et l'épisode de liste noire en cours, dont l'auteur et le valideur sont ceux de l'appel, distincts, et le valideur `SUPERVISOR` ; contrôlé par la base (migration `0017`, ADR-94) |
| Perte | Suspension par `reportMediaLost` (guichet) ou `reportMyMediaLost` (app festivalier, possible sans réseau : mise en file, blocage à l'heure de réception par le serveur, ADR-248). Au guichet, une route de recherche retrouve les bracelets d'une personne par le code imprimé ou par le numéro de son compte avec un code à usage unique ; la liste n'est rendue qu'après la preuve (ADR-269, ADR-290 K7) |
| `close_batch` | Clôture d'un lot (voir §7.7) |

**Activation** (ADR-304, ADR-305 ; remplace les modes `DESK`, `SELF_APP`, `FIRST_TOPUP`). Le bracelet est remis à l'entrée ou au guichet (`ISSUED`). L'app festivalier ne lit jamais la puce (ADR-42).

- **Cas général** : il s'active seul à son premier crédit payé, achat au guichet ou envoi d'UV depuis l'app vers un bracelet rattaché.
- **Lot à crédits offerts** (`preload_promo_amount` > 0) **ou à caution de mode D** : il s'active seulement au guichet, quand le caissier le lit à sa remise (`activateMedia`), ce qui pose les crédits offerts ; la caution de mode D est encaissée dans la même opération. Un envoi depuis l'app vers ce bracelet est refusé tant qu'il n'est pas actif (`MEDIA_NOT_ACTIVATED`).
- **Premier crédit payé** du rattachement (`TOPUP_CASH`, `TOPUP_OTHER`, `APP_LOAD`), qu'il active le bracelet ou non : les frais d'activation, puis une caution de mode C, y sont prélevés dans la même transaction SQL. Il DOIT les couvrir ensemble, sinon il est refusé (`CL068 FIRST_CREDIT_TOO_LOW`) ; le guichet et l'app affichent ce minimum avant la saisie.
- **Rattachement avant activation** : le rattachement à un compte dans l'app (code imprimé) reste possible avant l'activation et n'active rien. Le bracelet garde le compte rattaché (`media.claimed_customer_id`, §14.3, S30) ; l'activation crée le portefeuille de ce compte.
- **Fin** : au début du règlement de son événement, tout bracelet encore rattaché passe `RETIRED`, après la casse de son solde ; il est ensuite refusé partout (`RETIRED`).

**Code de rattachement imprimé** (ADR-36, ADR-56). Chaque bracelet d'un lot `PUBLIC` porte, imprimés (le code sert aussi au rattachement d'un bracelet déjà activé et à la consultation anonyme du solde) ; les lots `STAFF` et `VIP` n'en portent pas :

- un **QR code** contenant `https://<domaine>/c/<code>` (ouvre l'app, ou la page de téléchargement si l'app est absente) ;
- le **même code en clair** sous le QR, pour la saisie manuelle.

Règles :

- **Prestataire retrouvé depuis le code** (ADR-244) : l'empreinte du code est unique sur toute la plateforme ; `resolveClaimCode` (fonction de niveau plateforme `resolve_claim_code`, exception bornée à §13.1) ne renvoie que le prestataire, l'organisateur et l'événement. Sans bracelet, le festivalier choisit son festival dans la liste publique (`listPublicEvents`, réglage `app_listing`).
- Code : 10 caractères tirés d'un générateur cryptographique, alphabet de 32 caractères sans ambiguïté (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`, sans `0`, `1`, `I` ni `O`), soit 50 bits, affiché en deux groupes (`K7QM-4XH9RT`). La saisie ignore les tirets, les espaces et la casse.
- Le code est généré **à la commande du lot** (ADR-56), par un générateur cryptographique, indépendamment de l'identité de la puce et de l'UID. Le serveur l'envoie au fournisseur d'impression dans le fichier de commande, puis ne conserve que son empreinte : `HMAC-SHA256(CLAIM_CODE_HMAC_KEY, …)`, secret hors de la base, de 32 octets au moins, obligatoire en production (ADR-87). Chaque empreinte porte la version du secret (`key_version`) ; une empreinte d'une autre version compte comme absente. La rotation du secret est immédiate, sans double empreinte : `reissue_claim_codes`, sous le rôle `cashless_claimadmin` (commande d'exploitation, hors de portée de l'API), produit un fichier de réémission à cinq colonnes (`rank,code,url,uid,printed_number`) ; l'API refuse de démarrer si sa version du secret est inférieure à la plus haute en base (ADR-228). Changer le secret sans monter la version rend les codes inconnus sans signaler la cause : limite acceptée jusqu'à la mission 12b (ADR-232). Chaque bracelet peut porter un **numéro imprimé** (`media.printed_number`, unique, `CL065`), lu dans le fichier de l'imprimeur et montré au festivalier (ADR-225, ADR-230). À la personnalisation, le poste scanne le QR imprimé sur le bracelet et associe le code à la puce (`claim_code_hash` du bracelet) ; si le fournisseur encode lui-même les puces, il renvoie le fichier de correspondance code ↔ UID, importé par le back-office. Un code non associé à une puce à la clôture du lot est invalidé.
- Un code sert une seule fois pour le rattachement (`claim_code_used_at`, `claimMedia`) ; avant cela, il permet aussi la consultation anonyme du solde en lecture seule (`lookupBalanceByClaimCode`, réduite à ce que rend `public_balance_lookup` : devise, solde disponible, statut, et date, type et montant des 10 derniers mouvements ; fonction `SECURITY DEFINER` accordée au seul rôle de l'API, ADR-87, ADR-90 ; §8.5). Un code valide d'un bracelet sans solde le rattache au compte du festivalier, sans l'activer (ADR-90, modifiée par ADR-304). Au plus 5 essais par compte et par heure, et 20 par appareil et par jour ; au-delà, blocage temporaire et alerte.
- Réponse identique pour un code inconnu et un code déjà utilisé (pas d'énumération possible).
- **Bracelet déjà approvisionné** (ADR-57). Si le portefeuille anonyme du bracelet a un solde disponible non nul, le rattachement dans l'app n'est pas fait : il crée une **demande en attente** (valable 24 h, 3 au plus par bracelet) et l'app affiche un code de confirmation à 6 chiffres. Le code imprimé n'est pas consommé. La demande est confirmée au guichet (`confirmMediaClaim`) : le terminal lit le bracelet (même bracelet que la demande) et l'agent saisit le code de confirmation (5 essais au plus). La lecture ne confirme qu'une demande et ne sert ensuite à aucune écriture (`consume_tap_for_claim`, ADR-90). Le portefeuille est alors rattaché au client, sans mouvement d'argent ; le code imprimé est consommé et les autres demandes sont annulées. Un tiers qui a seulement vu le code ne peut donc rien faire d'un bracelet qui contient de l'argent. Un bracelet à solde nul se rattache directement.
- La consultation anonyme du solde par un tiers qui a vu le code (lecture seule, sans donnée personnelle, jusqu'au rattachement) est un risque accepté (ADR-57).
- Lots `POOL` : le code imprimé ne change pas à la réattribution, donc il est invalidé à la première utilisation ; les rattachements suivants se font par un terminal au guichet (l'app festivalier ne lit jamais la puce, ADR-42).

### 7.9 Caution

Choisie par l'organisateur pour chaque événement (`event.deposit_policy`, ADR-302) ; montant et mode restent définis par lot (`deposit_amount`, `deposit_mode`).

| `deposit_policy` | Effet |
|---|---|
| `NONE` | Pas de caution : un lot de l'événement ne peut pas avoir de montant de caution (`CL020`) |
| `REFUNDABLE` (défaut) | Caution rendue au retour du bracelet, en espèces au guichet : mode D seulement, un lot en mode C est refusé (`CL020`). `DEPOSIT_TAKEN` puis `DEPOSIT_REFUNDED` ; acquise à la clôture du lot si le bracelet n'est pas rendu |
| `NON_REFUNDABLE` | Prix du bracelet, jamais rendu : mode C ou D. `DEPOSIT_TAKEN` crédite directement `L-ORG-CAUTION-ACQ` et le statut passe à `FORFEITED` ; `refund_deposit` est refusé (`CL020`) |

Sans remboursement de solde, une caution de mode C ne peut plus être rendue : elle n'existe qu'avec `NON_REFUNDABLE` (conséquence d'ADR-302). `deposit_policy` ne change plus après `DRAFT` ; la cohérence entre la caution d'un lot et la politique de l'événement se contrôle à la création d'un lot réservé, et à l'activation pour un lot non réservé (`CL020`, ADR-305). Suivi par bracelet : `media.deposit_status` (`NONE`, `HELD`, `REFUNDED`, `FORFEITED` ; `DUE` retiré, ADR-305) et `deposit_held`.

| Mode | Encaissement | Retour du bracelet |
|---|---|---|
| C `FROM_BALANCE` | Prélevée sur le premier crédit payé, avec les frais d'activation (les crédits offerts ne financent pas une caution) ; crédit insuffisant : refusé (ADR-305) | Jamais rendue (`NON_REFUNDABLE` seulement) |
| D `SEPARATE` | Payée à part, **en espèces seulement**, au guichet, à l'activation du bracelet, sur la session de caisse ouverte du terminal ; ni « Autre » ni paiement dans l'app (ADR-299) | Rendue en espèces au guichet de retour si `REFUNDABLE` ; jamais sinon |

**Guichet de retour**, seulement pour une caution rendue (`REFUNDABLE`) ou un bracelet d'un lot `POOL`, ouvert pendant `LIVE`, `CLOSING` et `RECONCILING` (ADR-305) ; avec `NONE` ou `NON_REFUNDABLE`, le festivalier garde son bracelet et son solde passe en casse à la fin de l'événement (ADR-304). Ordre imposé, en **une seule transaction** (`releaseMedia` avec `refund_deposit_by`, ADR-91) ; le seuil de la seconde personne porte sur la caution rendue en espèces (`deposit_cash_return_single_max`, ADR-190) :

1. rendre la caution, si elle est détenue et rendue (`refund_deposit`) ;
2. expirer les crédits offerts restants de ce portefeuille (`PROMO_EXPIRY`, clé `promo-expiry:<portefeuille>:<n° de rattachement>`) ;
3. passer en casse le solde payé restant (`BREAKAGE`, clé `breakage:<portefeuille>:<n° de rattachement>`), après confirmation du festivalier : le terminal affiche les UV perdues (ADR-302) ;
4. enregistrer la restitution (`release_media`), qui exige un solde nul et aucune caution détenue.

Le traitement fiscal d'une caution acquise est ouvert (OP-N3).

### 7.10 Exigences de sécurité propres aux bracelets

| Menace | Exigence |
|---|---|
| Lecture de l'identité par un téléphone | Pages 5 à 10 protégées (`AUTH0 = 5`, `PROT = 1`) ; seule la page 4 est lisible |
| Mot de passe intercepté pendant un paiement | Mot de passe propre à chaque bracelet (dérivé de l'UID) : la fraude reste limitée à un bracelet |
| Copie sur une puce à UID réinscriptible | Détection par l'UID lié et le compteur ; liste noire ; la perte est bornée par les plafonds hors ligne |
| Blocage par épuisement des essais | `AUTHLIM = 0` |
| Vandalisme (réécriture) | Protection en écriture et verrouillage après personnalisation |
| Incrément malveillant du compteur | Les sauts vers l'avant sont acceptés |
| Vol d'un terminal | Pas de clé maître sur le terminal ; mots de passe du seul événement, chiffrés par l'Android Keystore ; aucun mot de passe sur un terminal iOS ; code PIN ; révocation à distance |
| Fuite d'une clé maître | Nouvel index pour les séries suivantes, travail de clé approuvé à deux (ADR-102) ; bracelets concernés identifiés par `media.key_index` |
| Fuite du secret des codes imprimés | Rotation immédiate par réémission (`cashless_claimadmin`, ADR-228) |

## 8. Terminaux et encaissement

### 8.1 Modes du terminal

| Mode (`device.app_mode`) | Usage | Moyens acceptés | Hors ligne |
|---|---|---|---|
| `CATALOG_POS` | Caisse à catalogue d'articles | Bracelet NFC (Android), QR (Android et iOS) | Selon la politique, NFC seulement |
| `KEYPAD_TPE` | Saisie d'un montant | Bracelet NFC (Android), QR | Selon la politique, NFC seulement |
| `TOPUP_DESK` | Guichet de recharge et de retour (Android seulement) | Achat d'UV en « Espèces » ou en « Autre » (paiement reçu hors du système : Wave, Orange Money, carte sur TPE, virement, divers) ; caution en espèces ; restitution ; activation des bracelets à crédits offerts ou à caution de mode D, remplacement, perte, remise en stock. Le guichet ne lance jamais de paiement PSP (ADR-292) et ne rembourse aucun solde (ADR-302) | Jamais sans réseau : la recharge espèces hors ligne est interdite en base (`cash_topup_offline` toujours faux, `CL047`, ADR-137) et « Autre » est refusé sans réseau (ADR-293). Sans passerelle en V1 (ADR-304), une coupure d'Internet du site arrête le guichet |
| `PAIRED_TPE` (V2) | TPE associé à une caisse tierce. Hors V1 : la base n'accepte pas ce mode, et toute création de code d'enrôlement ou tout enrôlement dans ce mode DOIT être refusé (`422 DEVICE_MODE_NOT_ALLOWED`) | — | — |

Le SDK tiers (`packages/nfc-sdk`) est reporté en V2 (ADR-43). La base impose un type d'appareil cohérent avec le mode (`device_kind_mode_check`) : `POS` pour `CATALOG_POS` et `KEYPAD_TPE`, `TOPUP` pour `TOPUP_DESK` (ADR-267) ; elle refuse un appareil iOS en `TOPUP_DESK` (ADR-290 K5). Le mode `SELF_TOPUP_KIOSK` est retiré (ADR-302) ; il n'a jamais été ajouté au schéma du dépôt et NE DOIT PAS l'être (§14.4).

**Catalogue (mode `CATALOG_POS`).**

- Un catalogue par point de vente, avec des catégories et des articles à **prix TTC fixe**.
- Chaque article porte **son propre taux de taxe**, en points de base, et un libellé : français obligatoire, traductions facultatives (ADR-274).
- Pas de variantes, de remises ni de stock en V1.
- L'organisateur gère le catalogue ; il PEUT autoriser un commerçant à gérer le sien.
- Une vente reste une écriture `PURCHASE` du montant total. Le détail est enregistré dans `sale_line`, dans la même transaction SQL que l'écriture. Le prix et le taux sont **copiés** dans la ligne au moment de la vente, pour qu'une modification ultérieure du catalogue ne change pas l'historique.
- Les relevés commerçants DOIVENT pouvoir détailler les ventes par article et par taux de taxe.
- Le catalogue part au terminal avec sa configuration ; une modification prend effet à la synchronisation suivante.

### 8.2 Règles communes

- **iOS n'encaisse jamais en NFC** (contrainte `device`) : QR uniquement, en `CATALOG_POS` et `KEYPAD_TPE` seulement, toujours en ligne ; jamais de mot de passe de bracelet (ADR-106, ADR-290 K5). Une clé de signature iOS est liée à l'instance App Attest, sans preuve de non-exportabilité : limite acceptée (ADR-106).
- Un terminal est fourni par la plateforme, le prestataire, l'organisateur ou le commerçant (`device.provided_by`). L'organisateur est responsable du déploiement de tous les terminaux de son événement.
- **Téléphone personnel** (`device.personal_phone`) : hors ligne interdit, pas de recharge, pas de caution ; encaissement en ligne seulement.
- **Enrôlement, sans MDM** (ADR-69). Le système n'utilise pas d'outil de gestion de flotte. L'app s'installe depuis le magasin d'applications (ou par distribution privée) ; le back-office affiche un code d'enrôlement à usage unique en QR, que l'app scanne (ou qu'on saisit), lié à l'événement, au point de vente et au mode. Seul l'`ORGANIZER_ADMIN` crée un code (`createDeviceEnrollmentCode`), pour un terminal de l'un de ses événements ; **8 caractères** dans l'alphabet sans ambiguïté des bracelets (40 bits), affichés en deux groupes de 4 (`K7QM-4XPA`), valables de 5 min à 7 jours (24 h par défaut) (ADR-285, ADR-290 K8). Limites : 10 essais par code et par heure, 30 refus par adresse et par heure, `enrollment_max_failures_per_hour` par adresse et par clé de terminal, alerte au-delà de `enrollment_alert_failures_per_hour` ; chaque refus est audité, sans oracle (ADR-117, ADR-285). Refus : `CL025` à `CL031` (§5.7) ; un événement clos refuse l'enrôlement (`CL031`). Verrouillage (ADR-266) : caisses, TPE et guichets dédiés par l'épinglage d'écran d'Android, avec le code de l'appareil pour sortir (l'Accès guidé du système sur iOS) ; un téléphone personnel n'est jamais verrouillé ; l'état est déclaré au signal de vie (`lock_task_active`). Sans effacement à distance, un terminal perdu ou volé est **révoqué** (`REVOKED`) : sa clé n'est plus acceptée, il ne reçoit plus de snapshot ni de clé de contenu, et son stockage local est chiffré (SQLCipher, clé dans le Keystore). À la première ouverture, l'app crée sa paire de clés de signature (ECDSA P-256) dans l'Android Keystore (StrongBox si disponible) ou la Secure Enclave, et une paire d'accord de clé (ECDH P-256) ; puis elle s'enregistre (`POST /device-enrollments`). Un `serial` NE DOIT JAMAIS être partagé par deux terminaux actifs : la base impose l'unicité de (`operator_id`, `serial`) parmi les terminaux non révoqués (ADR-109), car un ré-enrôlement réutilise le `serial` de l'ancien terminal révoqué (`sync_protocol.md` §3.1). Pas d'intégration MDM (ADR-69) ; l'indicateur `device.personal_phone` reste obligatoire pour les téléphones personnels.
- **Authentification du terminal** (ADR-107, ADR-290 K10) : trois preuves exigées ensemble sur toute route de terminal — mTLS avec le certificat d'enrôlement, jeton d'appareil lié à la clé de signature (`cnf.jkt`) et signature RFC 9421 de chaque requête ; détail en §10.3. Le terminal ne reconnaît que l'autorité de certification de la plateforme (deux racines embarquées), jamais le magasin du système (ADR-271). Un terminal révoqué reçoit `403 DEVICE_REVOKED` à la requête suivante (ADR-115).
- **Personnel** (§3.3). Vendeurs : connexion au terminal par code PIN, session ouverte en ligne, chaque vente attribuée au vendeur (ADR-277, ADR-290 K1). Caissiers et superviseurs : session en ligne (`createStaffSession`), jeton de la personne dans `X-Staff-Authorization` sur les routes de guichet (ADR-113, ADR-286). Verrouillage par inactivité selon §9.8 (ADR-278).
- **Reçus** (ADR-268). Chaque opération affiche son résultat : nature, montant, solde après, numéro de reçu = clé `<serial>:<seq>`. Pas d'impression aux caisses et TPE. Au guichet, ticket imprimé facultatif pour les opérations d'espèces, après le succès seulement, réimpression marquée « DUPLICATA » ; un échec d'impression n'annule rien.
- **Historique** : le terminal affiche et exporte ses transactions (ADR-282) ; écrans « Mon compte » et « État du terminal » (ADR-283).
- **Révocation.** Un terminal `SUSPENDED` PEUT encore envoyer ses lots mais NE DOIT plus autoriser d'opération. Un terminal `REVOKED` est refusé ; son journal est importé par le back-office.
- **Stockage local.** Journal, snapshot, compteur de séquence et exposition dans une base SQLCipher dont la clé est enveloppée par une clé AES-GCM de l'Android Keystore ; `journal_mode = WAL`, `synchronous = FULL`.

### 8.3 Paiement par QR (toujours en ligne)

- **`MERCHANT_QR`** : le terminal affiche un QR dynamique (montant, jeton à usage unique, expiration 60 s). Le festivalier le scanne dans l'app et confirme par son **code PIN de paiement** (6 chiffres, vérifié par le serveur, `X-Customer-Pin`), sans biométrie en V1 (ADR-245).
- **`CUSTOMER_QR`** : l'app affiche, après saisie du code PIN de paiement (ADR-245), un QR à usage unique (60 s, `createCustomerQrToken`) que le terminal scanne. L'app NE DOIT PAS précharger de jetons : le téléphone du festivalier et le terminal DOIVENT être en ligne (ADR-64). Un festivalier qui ne peut pas payer par l'app paie avec son bracelet.
- Les deux sens sont toujours autorisés, sans réglage par événement (ADR-64).
- Le serveur ne stocke que le SHA-256 du jeton (`payment_request.nonce_hash`, unique). Le QR paie selon le mode de l'app (§6.7, ADR-306) : avec le portefeuille de l'app en `APP_WALLET` (`APP_SPEND` et `APP_PURCHASE`, §6.6) ; avec le portefeuille d'un bracelet rattaché, de l'événement du commerçant, en `MEDIA_TOPUP_QR` (`PURCHASE`) ; dans les autres modes, ou si l'événement l'a fermé (`app_qr_allowed`), refus `APP_USE_NOT_ALLOWED`. Le bracelet paie aussi en le présentant au terminal.

### 8.4 Caisses tierces : intentions de paiement (V2, hors périmètre V1)

Cette section décrit la cible V2 pour mémoire (ADR-43). Rien n'est à implémenter en V1.

La caisse tierce crée une intention (`POST /payment-intents` : montant, devise, point de vente ou terminal appairé, référence externe). Le `PAIRED_TPE` récupère les intentions en attente (`GET /device/payment-intents`), lit le bracelet et paie. Le résultat est notifié par webhook signé (HMAC) : `payment_intent.authorized`, `.succeeded`, `.cancelled`, `.expired`, `.failed`, `.reversed`. Le contrat en livre quatre (section `webhooks` d'`openapi.yaml`) : `payment_intent.succeeded`, `payment_intent.authorized` (capture `MANUAL`), `payment_intent.cancelled` (qui porte aussi `.expired` et `.failed`) et `payment_intent.reversed`.

Capture : en V1, seule la capture automatique (`AUTOMATIC`) existe : la vente est écrite dès que le festivalier paie. Une intention créée avec `capture_method = MANUAL` DOIT être refusée (`422 VALIDATION_FAILED`). Aucune réservation de fonds n'existe en V1 ; le solde disponible est le solde du grand livre (ADR-37).

### 8.5 Achats d'UV et identité du festivalier

- **Achats d'UV** (ADR-292, ADR-302). Trois lieux :
  - **dans l'app festivalier**, vers le portefeuille de l'app (§6.6) ou directement vers un bracelet rattaché, selon le mode de l'app (§6.7, ADR-306) : Wave, Orange Money ou carte, encaissés sur **le compte du prestataire** chez le PSP, quel que soit le détenteur des fonds des événements. Dans l'app, la page du PSP s'ouvre dans un onglet de navigateur par-dessus l'app (Chrome Custom Tabs, `SFSafariViewController`), jamais dans une vue web intégrée ; retour par `https://<domaine de l'app>/t/<topup_id>` ; l'app suit la recharge 2 min par `getPspTopup`, puis renvoie au message d'ADR-246 ; un retour falsifié ne crédite rien (ADR-247). Avant de lancer le paiement, l'API contrôle les plafonds du portefeuille de l'app ou, en achat direct, du bracelet (`wallet_topup_headroom`), ainsi que les conditions de §6.7, et refuse un achat qui ne passerait pas ; elle affiche le prix et les frais selon `customer_fee_mode` (ADR-305) ;
  - **au guichet, « Espèces »** : `TOPUP_CASH` sur la session de caisse ouverte (`createDeskTopup`, moyen `CASH`, ADR-306) ; en ligne, refusé au-delà du plafond (ADR-132) ;
  - **au guichet, « Autre »** (ADR-293, ADR-298) : le festivalier paie hors du système (Wave ou Orange Money sur son téléphone vers le compte du détenteur du guichet, carte sur un TPE bancaire, virement…) ; le caissier choisit le détail du moyen (Wave, Orange Money, carte sur TPE, virement, divers), puis valide l'achat après avoir reçu le paiement (`createDeskTopup`, moyen `OTHER` ; `TOPUP_OTHER`, compte `A-AUTRE-<moyen>`). En dessous de `other_payment_proof_threshold`, rien d'autre à saisir ; au-dessus, une preuve, au choix du caissier : photo du reçu, prise en un geste, ou quatre derniers caractères de la référence du paiement ; au-delà de `other_payment_supervisor_threshold`, un superviseur valide sur place (jeton d'approbation, §3.4). Refusé sans réseau. À la fermeture de la session, le caissier déclare le total reçu par moyen ; un écart est imputé comme un écart d'espèces (`cash_diff_bearer`), et les totaux rejoignent `A-DETENTEUR-<détenteur>` (`CASH_CLOSE`, ADR-302). Le relevé de chaque compte de réception est rapproché ligne à ligne (§11.3). La photo est une donnée personnelle : stockée chiffrée, effacée 90 jours après le rapprochement (§13.5).

  Une recharge PSP est d'abord une demande (`POST /topups/psp`) ; l'écriture `TOPUP` n'est passée qu'à la réception du webhook du PSP, signé et idempotent (source `PSP_WEBHOOK`, clé = identifiant de paiement du PSP). Wave et Orange Money en direct ; la carte passe par le PSP carte configuré (agrégateur local ou PSP international), §11.1, ADR-70 ; les configurations sont celles du prestataire (§11.1, ADR-300).
- **Envoi vers un bracelet** (ADR-302 ; mode `APP_WALLET`, §6.7) : depuis le portefeuille de l'app, vers un bracelet rattaché au compte, d'un événement `LIVE` d'un organisateur du prestataire (conditions d'activation : §7.8), confirmé par le code PIN. Les UV deviennent celles de l'événement du bracelet (`APP_LOAD`), perdues si elles ne sont pas consommées, et ne reviennent jamais dans l'app. Plafonds du portefeuille du bracelet (§6.3).
- **Pas de remboursement** (ADR-302). Ni le solde d'un bracelet ni celui de l'app ne se rembourse, par aucun canal. Les UV d'un bracelet non consommées à la fin de l'événement passent en casse (§12) ; seule une caution rendue sort en espèces (§7.9). L'app et le guichet le disent au festivalier avant chaque achat d'UV pour un bracelet.
- **Protection des codes à usage unique (OTP)** : 3 envois au plus par numéro sur 15 min, 10 demandes par adresse IP et par heure, 5 essais par code puis blocage de 30 min ; au-delà, `429 OTP_RATE_LIMITED` (contrat OpenAPI). Le quota est commun à tous les usages d'un numéro : un tiers peut l'épuiser (disponibilité, pas de perte de fonds), limite acceptée (ADR-193).
- **Identité** (ADR-304, modifie ADR-31) : bracelet anonyme toujours permis, rattachement à un compte facultatif ; le compte est exigé pour ce qui passe par l'app. Identification au guichet pour les plafonds : §6.3 (ADR-226).

**App festivalier** (ADR-42, ADR-243 à 251). Une seule app, publiée par une société de la plateforme, habillée selon l'événement (`branding`), en cinq langues (français, anglais, espagnol, italien, portugais) ; le prestataire est retrouvé depuis le code imprimé ou choisi dans la liste publique des événements (§7.8, ADR-244) ; une session par prestataire. Détail : `SPEC_APP_FESTIVALIER.md`.

- **Compte** : uniquement par numéro de téléphone (format E.164) vérifié par code à usage unique. Envoi (ADR-66) : WhatsApp d'abord ; si la livraison n'est pas confirmée en 10 s ou si le numéro n'a pas WhatsApp, le même code part par SMS, avec un fournisseur SMS principal et un fournisseur de repli (bascule si la livraison n'est pas confirmée en 20 s). L'app propose toujours « Recevoir par SMS ». Délais réglables par la plateforme ; un seul code valide par défi, quel que soit le canal. Pas de connexion par Google ou Apple. Changer de téléphone = se reconnecter avec le même numéro.
- **Code PIN de paiement** (ADR-245) : 6 chiffres propres au compte, vérifiés par le serveur (empreinte argon2id seule), exigés à chaque paiement par QR commerçant, à chaque affichage d'un QR client et à chaque envoi vers un bracelet ; PIN trop simples refusés ; 5 erreurs : blocage de 30 min ; 3 blocages en 24 h : réinitialisation après un code à usage unique. Pas de biométrie en V1.
- **Messages** (ADR-246) : pas de notifications de l'app en V1. Quatre messages au numéro vérifié (achat réussi, achat échoué, bracelet bloqué, PIN changé ; ADR-302), par WhatsApp si le client l'a accepté, sinon ou en cas d'échec par SMS (chaîne d'ADR-66) ; aucun message pour les paiements ; les deux messages de sécurité ne se désactivent pas ; un seul message par changement d'état, par une boîte d'envoi alimentée dans la transaction métier.
- **Sans réseau** (ADR-248) : l'app affiche le dernier état connu (soldes avec leur heure et la mention « provisoire », historique récent, bracelets) dans une base chiffrée ; les actions qui demandent le serveur sont grisées. Le solde porte `balance_as_of` et `pending_offline_notice` (ADR-230).
- **Rattacher un bracelet** : par le QR ou le code imprimé (§7.8) ; si le bracelet contient déjà de l'argent, confirmation au guichet (ADR-57). L'app festivalier NE DOIT JAMAIS lire la puce ni demander le mot de passe d'un bracelet : le mot de passe n'est remis qu'aux terminaux enrôlés, sinon n'importe qui pourrait obtenir de quoi copier un bracelet en connaissant seulement son UID.
- **Bracelet perdu** : la déclaration dans l'app (`reportMyMediaLost`) suspend le bracelet **immédiatement** (`SUSPENDED`, nouveau snapshot en moins de 5 s). Sans réseau, elle est mise en file et envoyée au retour du réseau avec sa clé d'idempotence ; le blocage part de l'heure de réception par le serveur (`declared_on_device_at` gardé pour information) ; l'app dit aussitôt d'aller au guichet pour un blocage immédiat (ADR-248). L'app propose aussitôt de payer par QR client en attendant, si le téléphone a du réseau (ADR-64) ; sinon, le festivalier va au guichet pour un nouveau bracelet. Le nouveau bracelet, remis au guichet, reprend le même portefeuille (`replace_media`), sans écriture comptable. La déclaration reste possible au guichet (`reportMediaLost` ; recherche des bracelets d'une personne par code imprimé ou par numéro avec code à usage unique, §7.8, ADR-269, ADR-290 K7).
- **Sans compte** (bracelet anonyme) : consultation en **lecture seule** du solde et des 10 derniers mouvements, en scannant le QR ou en saisissant le code imprimé (`POST /public/balance-lookups`). Aucune autre action : achat dans l'app, envoi vers un bracelet, perte et paiement QR exigent un compte, dont la création rattache le bracelet. Dès que le bracelet est rattaché à un compte, la consultation par code est refusée (même réponse qu'un code inconnu) : il faut se connecter. La consultation ne consomme pas le code de rattachement ; elle est limitée à 20 par code et 60 par adresse IP, par heure.

## 9. En ligne et hors ligne

**V1 sans passerelle** (ADR-304) : l'autorité de débit reste toujours au central ; les règles de la passerelle (§9.7, et les passages correspondants de `sync_protocol.md`) valent pour la V2. `sync_protocol.md` est normatif et détaille les règles de cette section ; en cas de contradiction, ce document prime (§0.3, ADR-305). Il est à aligner, notamment sur la recharge en espèces hors ligne, retirée (ADR-137) : ses passages §5.4, §7.5, §8, §11 cas 22 et 39 (écriture en deux parts, `L-ESP-A-RENDRE`) ne s'appliquent pas.

**Hors du hors ligne** : un terminal iOS n'est jamais hors ligne et ne reçoit aucun snapshot (ADR-290 K5) ; un téléphone personnel non plus (§8.2). L'app festivalier non plus : paiement et envoi depuis le portefeuille de l'app, achat direct et QR payé par un bracelet (§6.7) sont toujours en ligne (§6.6).

### 9.1 Principe

En ligne, chaque vente est autorisée par le serveur, sur le solde réel. Hors ligne, le terminal autorise seul, à partir d'un **snapshot signé** reçu avant la coupure et dans des **plafonds** qui bornent la perte possible.

| Situation | Autorisation | Solde de référence | Perte maximale |
|---|---|---|---|
| En ligne | Serveur (`register_tap` puis `post_transaction`) | Grand livre | Aucune |
| Hors ligne | Terminal, sur son snapshot | Snapshot moins les ventes hors ligne de ce terminal | `max_per_media_per_device` × nombre de terminaux isolés, par bracelet ; somme des `max_total_per_device`, par événement |
| Passerelle active (V2) | Passerelle locale, seule autorité de débit | Copie des soldes répliquée | Sans objet en V1 (ADR-304) ; en V2 : aucune, sauf la reprise forcée et la passerelle compromise (ADR-159, §9.7) |

### 9.2 Invariants du protocole

1. Une opération de terminal est écrite **au plus une fois**, quel que soit le chemin.
2. Aucune opération n'est perdue en silence : chaque numéro de séquence aboutit à un résultat final, ou à une anomalie `SEQ_GAP` levée par deux personnes.
3. **Une seule autorité** débite les portefeuilles d'un grand livre à un instant donné.
4. Le commerçant est **garanti** pour toute vente hors ligne autorisée par un terminal conforme.
5. Le festivalier n'est **jamais débité au-delà de son solde** ni pour un usage postérieur au blocage de son bracelet : la part non couverte va en `S-ATTENTE` avec une anomalie.
6. Le risque d'un terminal isolé est **borné** par sa politique hors ligne effective.

### 9.3 Politique hors ligne

Réglée par l'organisateur **de manière générale, par événement ou par terminal** (`offline_policy`, portées `ORGANIZER`, `EVENT`, `DEVICE`). Un champ vide hérite du niveau au-dessus. Le prestataire fixe des plafonds maximaux (`OPERATOR_CEILING`). La fonction `effective_offline_policy(terminal)` calcule la politique effective et signale le rabotage d'un plafond de montant par le prestataire (`capped`).

| Champ | Valeur si rien n'est réglé |
|---|---|
| `offline_enabled` | **Faux** : sans décision explicite, un terminal coupé refuse les ventes |
| `max_per_sale` | 0 |
| `max_per_media_per_device` | 0 |
| `max_total_per_device` | 0 |
| `max_snapshot_age` (API : `max_snapshot_age_seconds`) | 15 min (900 s) |
| `cash_topup_offline` | Faux, **toujours** : la base refuse la valeur vraie (contrainte `offline_policy_cash_topup_off`, `CL047`, ADR-137) ; le champ est gardé pour la compatibilité du contrat |

Une valeur 0 signifie **interdit**. La politique effective part avec chaque configuration ; une modification prend effet à la synchronisation suivante, jamais pendant une coupure. L'interface d'administration DOIT afficher à l'organisateur son risque maximal (somme des `max_total_per_device` de l'événement) quand il règle ses plafonds.

**Règle d'autorisation du terminal** (dans cet ordre, refus au premier échec ; détail en `sync_protocol.md` §5.2) : hors ligne autorisé ; snapshot présent, signé et frais ; lecture NFC réussie et `PACK` vérifié ; bracelet présent dans le snapshot avec le même UID et le même index ; bracelet et lot actifs, bon événement ; compteur supérieur au dernier vu ; montant ≤ `max_per_sale` ; montant ≤ disponible local ; exposition du bracelet + montant ≤ `max_per_media_per_device` ; exposition du terminal + montant ≤ `max_total_per_device` ; journal non plein. L'entrée DOIT être écrite durablement (fsync) avant d'afficher le succès.

**Jamais hors ligne** : paiement QR, recharge PSP, **recharge en espèces** (ADR-137) et achat en « Autre » (ADR-293), envoi depuis l'app vers un bracelet, activation, caution, restitution, remplacement, remise en stock `POOL`, confirmation de rattachement, ouverture d'une session de vendeur, de caissier ou de superviseur (§3.3, ADR-290 K1). Un `TOPUP_CASH` porté par un lot est rejeté seul (`OFFLINE_NOT_ALLOWED`), avec une anomalie `NON_COMPLIANT_OPERATION` qui porte le montant (ADR-137). Pendant une coupure, un vendeur ne peut que déverrouiller une session déjà ouverte sur le terminal, par l'empreinte propre à la session (§3.3, ADR-278).

Un refus en ligne (4xx métier) est définitif : le terminal NE DOIT PAS le contourner par une autorisation hors ligne.

### 9.4 Snapshot

- **Production** (ADR-137) : deux processus aux droits séparés (§2.3). `snapshot-content` prépare un brouillon non signé (déchiffrement des mots de passe et clé de contenu) ; `snapshot-signer` (signature seule) le vérifie, le signe et le publie ; l'API publique n'a aucun port de clé. La base calcule la version (contrainte `UNIQUE (ledger_id, version)`) ; une version par pas, `FULL` ou `DELTA` de la précédente ; au-delà de 5 pas, le dernier `FULL` est servi ; une version de maintien est publiée à `valid_until/3`. La signature passe par un faux KMS, refusé au démarrage en production, jusqu'à la mission 12b (ADR-138). La rotation de la clé de signature est une commande explicite, sans approbation à deux, deux clés au plus par signataire : limite acceptée (ADR-143).
- Contenu par bracelet (vue `offline_snapshot_rows`, §14.1) : `token_hash`, `nfc_uid`, `key_index`, statut, `batch_event_id`, `batch_status`, `wallet_status`, solde disponible, dernier compteur (`last_counter`), empreinte de la signature d'originalité (`originality_sig_sha256`, ADR-59), `pwd_pack_enc` rechiffré pour le snapshot ; `pwd_pack_sha256` dans le contenu signé (ADR-137). Une entrée dont le mot de passe ne s'ouvre pas est publiée sans mot de passe : le terminal la refuse (échec fermé, ADR-144).
- Un terminal sans droit au hors ligne (politique effective `offline_enabled = false`, dont tout téléphone personnel) n'est pas tenu de recevoir ni de tenir un snapshot (§7.6, étape 2).
- En-tête signé : `format`, `kind` (`FULL` ou `DELTA`), `operator_id`, `ledger_id`, `event_id`, `currency`, `version`, `base_version`, `generated_at`, `valid_until`, `entries`, `removed`, `content_sha256`, `authority_epoch`, `key_id`. La signature porte sur la sérialisation canonique JSON (RFC 8785) de tout l'en-tête. Algorithme : `ECDSA_P256_SHA256` par défaut (OP-N13).
- Clé de signature : les snapshots du central sont signés par une clé du KMS, dont la clé privée ne sort pas. **Exception** : les snapshots de la passerelle sont signés par une clé propre à la passerelle, hors KMS (la passerelle coupée d'internet ne le joint pas), conservée dans son stockage matériel, avec un `key_id` distinct (`snapshot_signing_key.owner = EDGE`, sans `kms_key_ref`).
- Version strictement croissante par grand livre ; nouvelle version toutes les 60 s s'il y a un changement (au plus 2,5 s de plus pour un changement non bloquant, écart accepté jusqu'à la recette, ADR-151). Après un blocage (bracelet, lot, portefeuille) ou une perte déclarée, une nouvelle version DOIT être publiée en 5 s au plus.
- Deltas : appliqués seulement si `base_version` = version locale ; sinon, demande d'un snapshot complet.
- Le terminal DOIT rejeter un snapshot de signature invalide, de clé inconnue, d'un autre grand livre ou événement, de version inférieure ou égale à la sienne, ou d'époque d'autorité inférieure à la plus grande connue.
- Mots de passe du snapshot : AES-256-GCM avec une clé de contenu propre à la version, enveloppée pour chaque terminal `ACTIVE` par ECDH-ES P-256 sur sa clé d'accord (construction `sealForRecipient` du kit, `A256GCM`, ADR-137). Un terminal révoqué ne reçoit plus de clé de contenu.
- Environ 6 Mo pour 50 000 bracelets (≈ 120 octets par entrée).

### 9.5 Numérotation et lots

- Chaque terminal tient un compteur `seq` unique, croissant de 1 en 1, **commun au mode en ligne et hors ligne**. Clé d'idempotence d'une opération : `<serial>:<seq>`, seq complété à gauche par des zéros jusqu'à 4 chiffres au moins, jamais tronqué (`TPE-FOOD-02:0087`, `TPE-FOOD-02:12345`).
- Un numéro est consommé pour toute opération qui porte un `Idempotency-Key`, avant tout envoi. Le numéro et l'entrée de journal sont écrits dans la même transaction locale. Un numéro n'est jamais réutilisé.
- Le serveur tient un **registre des numéros** par terminal (`device_seq_registry`, `record_device_seq`) ; `device.contiguous_acked_seq` = plus grand numéro N tel que 1..N ont tous un résultat final ; `device.last_seq` = plus grand numéro reçu.
- Le serveur recalcule les empreintes et la chaîne d'un lot ; un numéro au-delà de 2^53−1 est refusé sur tous les chemins ; le résultat de chaque opération est écrit dans sa transaction ; un rejet réessayable laisse une trace `RETRY` (ADR-137, ADR-139).
- **Exposition** (ADR-137) : ventes du terminal non acquittées, un acquittement de moins de 120 s étant encore compté ; les heures de référence sont bornées par le serveur (`received_at` du lot, `completed_at`).
- Un lot (`POST /offline-batches`) contient des numéros **continus**, y compris les opérations déjà confirmées en ligne (réponse `DUPLICATE`) et les numéros abandonnés (`VOID`) ; au plus 500 opérations et 1 Mio ; un seul lot en vol par terminal ; signé par la clé du terminal et chaîné (`chain_hash`).
- Le serveur traite un lot opération par opération, chacune dans sa transaction SQL, dans l'ordre des seq. Statuts : `ACCEPTED`, `DUPLICATE`, `ACCEPTED_WITH_SHORTFALL`, `REJECTED` (avec raison et `retryable`).
- Un trou de séquence ouvre une anomalie `SEQ_GAP` ; seul `waiveSeqGap` (deux personnes, fonction `waive_seq_gap`) le lève. La levée est refusée (`CL010`) si un lot en cours de traitement couvre le numéro. Un numéro renvoyé après coup clôt son anomalie.
- **Borne des numéros.** Un numéro, ou un lot dont le dernier numéro, dépasse `contiguous_acked_seq + max_seq_jump()` (10 000, valeur de plateforme) est refusé avec `CL021 SEQ_OUT_OF_RANGE`, sans anomalie `SEQ_GAP` en masse.
- **Lot abandonné.** Un lot resté `PROCESSING` plus de 15 min est passé `REJECTED` (raison `ABANDONED`) à l'ouverture du lot suivant du même terminal. Ses numéros déjà enregistrés restent ; les autres deviennent des trous, à renvoyer.
- Chaque opération autorisée hors ligne porte le `config_id` de la configuration détenue ; le serveur contrôle les plafonds de cette configuration (`policy_in_force`). Comme `snapshot_version`, `config_id` est un **champ d'état** de l'entrée du journal, pas un champ chaîné : il est posé au passage hors ligne et n'entre pas dans l'empreinte du contenu (`sync_protocol.md` §3.3). Une opération déjà écrite en ligne puis renvoyée dans un lot est donc reconnue comme doublon.
- Les opérations confirmées en ligne (`online_status = CONFIRMED`, par le central ou par la passerelle) sont **exemptées des contrôles de conformité** (`sync_protocol.md` §7.2) : elles n'ont ni `config_id` ni `snapshot_version`. Si le central ne les retrouve pas, il les traite selon `sync_protocol.md` §7.3 (commerçant garanti).

### 9.6 Conflits à la synchronisation

| Situation | Portefeuille débité | Compte d'attente | Statut |
|---|---|---|---|
| Passage `OK`, solde suffisant | Montant | 0 | `ACCEPTED` |
| Passage `OK`, solde insuffisant | Solde | Reste | `ACCEPTED_WITH_SHORTFALL` |
| Bracelet bloqué après la vente (à la tolérance d'horloge près) | Min(solde, montant) | Reste | `ACCEPTED` ou avec manque |
| Bracelet bloqué avant la vente, snapshot antérieur au blocage | 0 | Montant | `ACCEPTED_WITH_SHORTFALL` |
| Copie suspectée ou UID différent | 0 | Montant | `ACCEPTED_WITH_SHORTFALL` |
| Portefeuille bloqué ou clos | 0 | Montant | `ACCEPTED_WITH_SHORTFALL` |
| Bracelet inconnu, non activé ou d'un autre événement | — | — | `REJECTED` (terminal non conforme) |
| Plafonds de la configuration détenue dépassés, snapshot trop vieux, `PACK` non vérifié | — | — | `REJECTED` (pas de garantie) |

Une part en compte d'attente ouvre une anomalie `OFFLINE_SHORTFALL`. Les anomalies sont soldées par `ANOMALY_RESOLUTION` (deux personnes) au débit de la partie désignée par `contract.offline_loss_bearer`.

Une opération `REJECTED` pour non-conformité (plafonds dépassés, snapshot trop vieux, `PACK` non vérifié, bracelet inconnu) n'est **pas écrite** au grand livre et le commerçant n'est pas garanti. Une anomalie `NON_COMPLIANT_OPERATION` est ouverte. **Qui porte la perte** (ADR-58) dépend de qui a fourni le terminal (`device.provided_by`, obligatoire, `OPERATOR` par défaut) : plateforme ou prestataire → le prestataire ; organisateur → l'organisateur ; commerçant → le commerçant lui-même, sauf défaut du logiciel établi par l'enquête, auquel cas le prestataire. Quand la perte n'est pas portée par le commerçant, il est indemnisé par une écriture `ADJUSTMENT` validée à deux : crédit du commerçant, débit du compte de pertes de la partie désignée (`L-OPE-PERTES` ou `L-ORG-PERTES`). L'anomalie est close avec la référence de cette écriture, ou avec la décision « perte au commerçant ».

Horodatage : `occurred_at` est l'heure réelle, corrigée par l'heure de confiance du terminal ; une heure future ou antérieure au snapshot utilisé est ramenée à une borne, avec une anomalie `CLOCK_SKEW` et l'original conservé dans `metadata.device_occurred_at`. Tolérance d'horloge : 120 s.

### 9.7 Passerelle locale (V2)

**Reportée en V2** (ADR-304). En V1, aucune passerelle ne peut être inscrite ; ce qui suit décrit la V2 et le code gardé, désactivé, dans le dépôt. Pendant une coupure d'Internet du site, les stands vendent hors ligne dans leurs limites et le guichet s'arrête. La décision s'appuie sur la note « Disponibilité du système et utilité de la passerelle locale » (27/11/2026), qui compare une passerelle absente, de secours ou permanente.

V2 : option d'infrastructure activée par événement, un mini-PC sur le site, sur le réseau local des terminaux.

- **Mêmes modules, pas même moteur** (ADR-164) : la passerelle tient une base PostgreSQL locale au schéma réduit (série de migrations propre) ; les règles pures sont partagées en TypeScript (`packages/shared-rules`) et prouvées par les mêmes scénarios de référence ; seul le central tient la comptabilité.
- **Internet disponible** : elle relaie vers le central et garde une copie des soldes et des mots de passe des bracelets de l'événement (flux de réplication).
- **Internet coupé** : après bascule, elle devient **la seule autorité** qui débite les portefeuilles de l'événement (`ledger.debit_authority = EDGE`). Les terminaux restent « en ligne » sur elle, sans plafond hors ligne.
- Pendant `EDGE`, le central n'accepte que les **crédits** et refuse tout débit de portefeuille (`DEBIT_AUTHORITY_EDGE`).
- **Ce que sert la passerelle** (ADR-52) : ventes, annulations, recharges en espèces ; au guichet, activation d'un bracelet sans frais prélevés sur le solde et caution payée en espèces, transmises ensuite au central dans la file `EDGE_SYNC`. Les conditions de caution et d'activation et l'ordre de dépense sont répliqués ; sans eux, la passerelle refuse (ADR-172, ADR-185). La passerelle refuse une recharge en espèces qui dépasserait un plafond ; le cas résiduel du rejeu est à décider avec la V2 (ADR-304). L'achat en « Autre » n'est pas servi (ADR-298). Restent indisponibles pendant `EDGE` : caution prélevée sur le solde, frais d'activation prélevés sur le solde, restitution d'un bracelet, paiements par QR et envois depuis l'app (détail : `sync_protocol.md` §9.6).
- **Bascule** : par les fonctions de bascule du schéma (S12, §14.5) : `grant_edge_authority`, `ack_edge_handover`, `fail_edge_grant`, `request_edge_release`, `complete_edge_release`, `force_central_authority`. Elles seules changent l'autorité, en appelant la fonction interne `set_debit_authority`, qui prend un verrou exclusif (les écritures prennent le même verrou en partagé), attend les écritures en vol et incrémente `authority_epoch`. L'application NE DOIT PAS appeler `set_debit_authority` (§13.1). L'état `RELEASING` du handover est posé par l'API à la réception de `POST /edge/handovers/{id}/release`, avant la vérification du rattrapage. Les requêtes de débit portent `X-Authority-Epoch` ; une passerelle qui voit une époque supérieure à la sienne DOIT cesser de débiter (`STALE_AUTHORITY_EPOCH`).
- **Retour** : la passerelle cesse de débiter, vide sa file vers le central (`POST /edge/sync-batches`, source `EDGE_SYNC`, clés d'origine des terminaux, et dans `metadata` : `origin_key`, `origin_occurred_at`, `origin_mode`, §5.4), puis le central reprend l'autorité. L'autorité DOIT être revenue au central avant le passage de l'événement en `RECONCILING` (`CL019`, §12.1).
- **Ordre de verrouillage** : les fonctions de bascule et `set_event_status` prennent d'abord les verrous consultatifs, puis les lignes (`FOR NO KEY UPDATE`), pour ne pas s'interbloquer avec les écritures.
- **Ventes décidées par la passerelle** (`EDGE_ONLINE`, ADR-159, ADR-182, ADR-188) : le contrat ne relaie pas la signature du terminal. Au rejeu, le central exige la preuve du bracelet (compteur strictement croissant, UID, signature de passage vérifiée par `edge_tap_proof`), applique un plafond par vente (50 000 XOF) et par terminal et par heure (500 000 XOF), valeurs de plateforme à revoir en recette (part au-delà en compte d'attente, alerte), et rogne la part débitée au solde central sous verrou ; `pack_verified` n'est cru que d'une passerelle authentifiée (OP-N122).
- **Guichet sur la passerelle** (ADR-158) : un jeton de personne expiré est toléré, sur la passerelle seulement, s'il était encore valable à la bascule, pour la personne qui a ouvert la session de caisse, sur le même terminal, 12 h au plus après la bascule ; chaque usage est audité et versé au central.
- **Époque** (ADR-165) : une époque supérieure vue dans une requête de terminal ne fait cesser les débits (`STALE`) que si le central la confirme ou si elle est plausible (au plus l'époque détenue + 2) ; sinon `409 STALE_AUTHORITY_EPOCH` pour cette requête et alerte ; levée locale de `STALE` à deux personnes. Un rendu bloqué est tracé (`EDGE_RELEASE_STUCK`, ADR-173) ; l'abandon d'un rendu en cours est audité et demande une confirmation (ADR-170).
- **Reprise forcée** (passerelle perdue) : deux personnes et constat physique ; les terminaux renvoient tout leur journal non acquitté au central. Aucun rejeu automatique depuis la passerelle perdue : une référence à une opération inconnue du central ouvre `EDGE_REPLAY_FAILED`, rétablissement manuel (ADR-162).
- **Inscription** (ADR-160) : par une seule personne, par l'outil d'administration hors API publique ; alerte immédiate à l'inscription et à tout changement de rôle ; aucun mot de passe envoyé avant `EDGE_PACK_DELAY` (30 min) ; rien n'est servi à une passerelle `STANDBY` non promue ; échange de rôles atomique. Limite acceptée jusqu'à la mission 12b ou 13 (approbation à deux).
- **Ordres locaux** (ADR-167, ADR-169) : deux titulaires nominatifs et deux clés distinctes ; chaque ordre est versé à l'audit du central.
- **Purge** (ADR-161, ADR-186) : automatique à la clôture (statut `CLOSED` répliqué, file acquittée), ou sur ordre de deux personnes ; destruction des clés dans le port matériel, suppression des colis, des empreintes et des tables répliquées. Un mini-PC volé avant la purge garde ses secrets, et l'effacement reste incomplet sans chiffrement au repos : limites acceptées jusqu'à la mission 12b.
- **Clés** : jetons d'appareil signés par une clé propre à la passerelle, valables sur elle seule (ADR-156, ADR-157) ; stockage matériel et autorité des certificats simulés, refusés en production, jusqu'à la mission 12b (ADR-155, ADR-168).
- Sécurité : disque chiffré, certificat propre, révocation à distance, pas de clé maître. Onduleur. Wi-Fi dédié aux terminaux (5 GHz). Une seconde passerelle `STANDBY` NE DOIT PAS débiter sans promotion explicite.

### 9.8 Valeurs par défaut

Réglages de fonctionnement des terminaux (ADR-61) : colonnes de `event`, bornées par la base, envoyées dans `DeviceConfig.terminal_settings`, jamais réglables sur le terminal. Ils sont réglés par le prestataire pour chaque événement, sauf la fenêtre d'annulation et le verrouillage des caisses et TPE, réglés par l'organisateur. Une modification produit une nouvelle configuration servie (nouveau `config_id`) et s'applique au battement de cœur suivant.

| Paramètre | Défaut | Bornes | Colonne / réglé par |
|---|---|---|---|
| Délai d'une vente en ligne (connexion / total) avant repli | 2 s / 3 s | connexion 1 à 5 s ; total 2 à 6 s ; connexion < total | `online_connect_timeout_ms`, `online_total_timeout_ms` (prestataire) |
| Rejeux en ligne pendant l'interaction | 2, même clé | 0 à 3 | `online_retries` (prestataire) |
| Synchronisation des entrées en attente | 30 s | 10 à 300 s | `pending_sync_seconds` (prestataire) |
| Synchronisation de réconciliation, même en ligne | 5 min | 1 à 30 min | `reconcile_sync_seconds` (prestataire) |
| Battement de cœur | 60 s | 30 à 300 s | `heartbeat_seconds` (prestataire) |
| Fenêtre d'annulation par le terminal | 15 min | 0 à 60 min | `reversal_window_minutes` (organisateur) |
| Conservation locale après acquittement | 7 jours | 7 à 30 jours | `local_retention_days` (prestataire) |
| Délai de reconnaissance d'un renvoi de lecture | 120 s | 0 à 600 s | `tap_replay_window_seconds` (prestataire, ADR-50) |
| Validité d'un `tap_id` pour une écriture en ligne | = `tap_replay_window_seconds` (120 s) ; au moins 1 s | comme ce réglage | `consume_tap` (§7.6) |
| Tolérance d'horloge | 120 s | fixe | plateforme |
| Fraîcheur maximale du snapshot | 15 min | politique hors ligne (§9.3) | cascade, plafond du prestataire |
| Génération de snapshot | 60 s si changement ; ≤ 5 s après un blocage | fixe | plateforme |
| Taille de lot | 500 opérations ou 1 Mio | fixe | plateforme |
| Durée de vie d'un QR | 60 s | fixe | plateforme |
| Verrouillage par inactivité, caisse et TPE | 5 min | 1 à 30 min | `vendor_idle_minutes` (organisateur, ADR-278) |
| Verrouillage par inactivité, caissier et superviseur | 10 min | 1 à 30 min | `staff_session_idle_minutes` (prestataire, ADR-286, ADR-291) |
| Durée maximale d'une session du personnel | 720 min (12 h) | 60 à 720 min | `staff_session_max_minutes` (prestataire, ADR-286, ADR-291) |

**Verrouillage** (ADR-278). Caisse et TPE : le compte à rebours repart à chaque toucher et à chaque lecture, et il est suspendu pendant une opération en cours (attente du bracelet, QR, issue inconnue, validation d'un superviseur). Au verrouillage, l'écran de connexion s'ouvre avec le vendeur présélectionné ; le panier est rendu au même vendeur, vidé si un autre se connecte. Le verrouillage ne ferme pas la session ouverte côté serveur ; le déverrouillage pendant une coupure suit §3.3.

## 10. API

`openapi.yaml` est le contrat. Cette section fixe les règles transverses.

### 10.1 Conventions

- Préfixe `/v1`. JSON en UTF-8. Dates RFC 3339 en UTC.
- Montants : entiers en unités mineures, toujours accompagnés de la devise ISO 4217.
- Erreurs : `application/problem+json` (RFC 9457) avec un champ `code` pris dans l'énumération `ProblemCode`. Les codes sont stables : on en ajoute, on n'en change jamais le sens.
- Pagination par curseur (`cursor`, `limit`).
- `X-Request-Id` sur toutes les requêtes et réponses.
- Langue des messages : `Accept-Language` : `fr` et `en` pour le back-office ; `fr`, `en`, `es`, `it`, `pt` pour les apps (ADR-249, ADR-276). Cet en-tête est à ajouter aux paramètres communs du contrat.

### 10.2 Idempotence

- En-tête `Idempotency-Key` **obligatoire** sur toute opération qui écrit (`IDEMPOTENCY_KEY_REQUIRED` sinon).
- Terminaux : clé `<serial>:<seq>` (§9.5), écrite telle quelle dans `journal_transaction.idempotency_key`. Exception : la clé `Idempotency-Key` d'un lot (`POST /offline-batches`, `POST /edge/sync-batches`) est son `batch_id` ; chaque opération du lot garde sa propre clé. Webhooks PSP : `<psp>:<identifiant du paiement>` (par exemple `wave:WV-88121`). Autres clients : clé libre (UUID recommandé), que le serveur préfixe (`app:`, `pos:<client_id>:`, `bo:`).
- L'empreinte porte sur le chemin concret (paramètres de chemin compris) et la clé est liée à l'appelant qui l'a créée : même clé sur un autre objet, `409 IDEMPOTENCY_KEY_REUSED` ; un autre appelant ne rejoue jamais une réponse qu'il n'a pas obtenue (ADR-116). Un PIN n'entre dans l'empreinte que sous un dérivé argon2, avec un secret propre (ADR-126).
- Même clé et même contenu : réponse d'origine, en-tête `Idempotency-Replayed: true`. Même clé et contenu différent : `IDEMPOTENCY_KEY_REUSED`. Requête encore en cours : `IDEMPOTENCY_KEY_IN_PROGRESS`.
- Une réponse d'erreur 4xx est enregistrée et rejouée à l'identique, sauf les refus transitoires de la liste fermée `DEBIT_AUTHORITY_EDGE` et `DEBIT_AUTHORITY_MOVING` : rien n'est écrit, la clé est relâchée et un nouvel essai avec la même clé s'exécute (ADR-124). Une erreur 5xx relâche aussi la clé.
- Les opérations qui n'écrivent pas au grand livre utilisent un magasin d'idempotence applicatif (§14.2).

### 10.3 Authentification

| Appelant | Schéma |
|---|---|
| Personnel (back-office, caissiers, superviseurs) | Jeton porteur délivré par le **serveur d'identité** de la plateforme, seul émetteur des jetons de personne (ADR-289, ADR-290 K3) ; au guichet, jeton lié au certificat du terminal (RFC 8705), en-tête `X-Staff-Authorization` (ADR-113, ADR-286) |
| Festivaliers (app) | Jeton porteur après code à usage unique (JWT court + jeton de rafraîchissement) ; paiement et QR client confirmés par le PIN de paiement, en-tête `X-Customer-Pin` (ADR-245) |
| Terminaux | **Trois preuves exigées ensemble**, liées au même terminal, sur toute route de terminal : mTLS avec le certificat d'enrôlement (vérifié dans les processus Node), jeton d'appareil lié à la clé de signature (`cnf.jkt`), signature RFC 9421 de chaque requête (ADR-107, ADR-290 K10) ; lots signés. Rafraîchissement du jeton : grâce de 60 s pour le même terminal (ADR-108) ; terminal révoqué : `403 DEVICE_REVOKED` (ADR-115) |
| Passerelle (V2) | mTLS avec certificat propre |
| Caisses tierces (V2) | Identifiants client (client credentials) |
| Webhooks entrants des PSP | Signature HMAC ou mécanisme du PSP, vérifiée avant tout traitement |
| Webhooks sortants (V2) | Signature HMAC par abonnement (`webhook_endpoint.secret`) |
| Seconde personne au guichet | Jeton d'approbation à usage unique, lié à l'action, signé par le serveur d'identité et obtenu par `createApprovalToken` (l'API relaie), en-tête `X-Approval-Token` (§3.4, ADR-265, ADR-290 K4) |

Le prestataire de la session est déduit de l'identité authentifiée, jamais d'un paramètre de la requête.

### 10.4 Groupes d'opérations

| Groupe | Opérations principales |
|---|---|
| Terminaux | Codes d'enrôlement, enrôlement, rafraîchissement du jeton, configuration, battement de cœur |
| Personnel | Sessions de vendeur, de caissier et de superviseur, jetons d'approbation, activation et déblocage (§3.3) |
| Bracelets | Mot de passe chiffré d'un bracelet, lecture (`/taps`), activation, consultation, caution, rendu de caution, restitution, remplacement |
| Paiements | Paiement (bracelet ou QR client), consultation, annulation |
| Recharges | Espèces et « Autre » au guichet, sessions de caisse, demande d'achat PSP dans l'app, suivi |
| Identification | Identification au guichet, révocation (§6.3) |
| Webhooks PSP | Réception par fournisseur |
| Hors ligne | Snapshot courant ou delta, accusé, lots, résultat d'un lot, état des séquences, levée d'un trou |
| Intentions de paiement (V2) | Création, consultation, capture, annulation, intentions du terminal appairé |
| Webhooks sortants (V2) | Abonnements |
| QR commerçant | Création, consultation, paiement depuis l'app, annulation |
| App festivalier | Code à usage unique, jetons, profil, portefeuilles, historique, bracelets, rattachement, perte, QR client, portefeuille de l'app (achat, envoi vers un bracelet) |
| Versements et compensation (back-office) | Versements préparés, validation, blocage, contestation, confirmation, échec, export ; compensation entre détenteurs ; calendriers (§11.4, §11.5) |
| Moyens de paiement (back-office) | Configurations PSP du prestataire, moyens de l'app (§11.1) |
| Demandes d'approbation (back-office) | Liste, consultation, approbation et exécution, refus (§3.4) |
| Passerelle (V2) | Autorité de débit, bascule, canal de contrôle, réplication, resynchronisation |

Les opérations qu'un terminal peut aussi appeler sur la passerelle portent l'extension `x-edge-available`.

Il manque au contrat, et l'agent DOIT ajouter : les endpoints du back-office (organisateurs, événements, participations, catalogues, lots, politiques hors ligne, clôture, versements, relevés, exports). Ils suivent les mêmes conventions.

## 11. Argent réel : encaissements, caisses, rapprochements, versements

### 11.1 Prestataires de paiement (PSP)

**Encaissement** (ADR-292, ADR-302). Tout achat d'UV payé par un PSP se fait dans l'app festivalier, vers le portefeuille de l'app, et est encaissé sur **le compte du prestataire** (grand livre de l'app, §6.6). Le guichet ne lance jamais de paiement PSP (§8.5).

**Configurations** (ADR-300, ADR-303, modifient ADR-70 point 3 et ADR-72) :

- Le prestataire définit ses moyens de paiement : chaque configuration PSP (`psp_configuration` : moyen, fournisseur, identifiants rangés dans Secrets Manager, statut) lui appartient, et il en est le titulaire ; il peut en avoir plusieurs par moyen et par pays. L'activation d'une configuration demande deux personnes.
- **Moyens de l'app** (ADR-303) : le prestataire règle une fois, par devise, les moyens proposés dans l'app et, pour chacun, la configuration à utiliser et le mode de frais (`app_psp_selection`, avec `customer_fee_mode`, §4.2 ; réglée par l'`OPERATOR_ADMIN`, changement à deux personnes ; ADR-305). Un moyen sans sélection n'est pas proposé, et un achat par ce moyen est refusé (`PSP_NOT_CONFIGURED`, `CL042`). Il n'y a pas de configuration par défaut appliquée sans choix. Aucun choix de moyen par événement : un accord de sponsoring se gère hors du système.
- Une recharge garde la configuration avec laquelle elle a été lancée (`psp_topup`).
- Le dépôt rattache encore les configurations à l'organisateur et exige « titulaire = détenteur des fonds » (migration `0037`) : à aligner.

**Fournisseurs** (ADR-70) : Wave et Orange Money en direct, sans agrégateur ; carte par un agrégateur local (adaptateur V1 : PayDunya) ou un PSP international (adaptateur V1 : Stripe). Un autre fournisseur s'ajoute par un nouvel adaptateur. Adaptateurs réels et coffre AWS : mission dédiée ; les faux sont refusés au démarrage en production, et les recharges en ligne ne sont pas servies en production d'ici là (ADR-131).

**Protection contre les contestations carte** (ADR-77) : 3-D Secure obligatoire ; au plus `card_topup_daily_max_per_card` (100 000 par défaut) par carte et par jour (`422 CARD_DAILY_LIMIT`) ; anomalie `CARD_VELOCITY` dès `card_alert_cards_per_wallet` cartes (3 par défaut) sur un même portefeuille de l'app. Le compte `A-PSP` peut passer en négatif lors d'une contestation (ADR-133).

Règles communes :

- Chaque PSP est un adaptateur derrière une interface commune : initier un paiement, vérifier un webhook, interroger un statut, lire un relevé.
- Un webhook DOIT être vérifié (signature), stocké brut, puis traité de façon idempotente. Un webhook inconnu ou invalide est conservé et signalé, jamais ignoré en silence.
- Une recharge dont le webhook n'arrive pas est interrogée auprès du PSP (tâche planifiée), puis marquée `EXPIRED` après le délai du PSP ; un paiement confirmé après `EXPIRED` est crédité (ADR-305) ; en achat direct, si `APP_LOAD` ne peut plus être écrite, il va sur `L-APP-A-REMBOURSER`, avec une anomalie `APP_DIRECT_LATE_PAYMENT`, et le prestataire rembourse hors du système (§6.7, ADR-306).
- Plafonds : contrôlés avant le lancement du paiement (refus). Un achat payé qui dépasse malgré tout un plafond (deux achats simultanés) est crédité en entier, avec une anomalie `APP_TOPUP_OVER_LIMIT` à signaler au juriste (ADR-305).
- Les frais d'un achat dans l'app sont écrits dans la transaction `TOPUP`, selon `customer_fee_mode` du moyen (§5.3) ; les taux du PSP sont des règles de frais de portée `PSP_CONFIGURATION` (ADR-133), les frais de service des règles de portée `APP_PSP_SELECTION` (ADR-305).
- Avant d'activer un PSP, le prestataire DOIT vérifier qu'il peut servir un marchand établi dans son pays (l'achat dans l'app n'est lié à aucun événement) (au Sénégal : agrément BCEAO pour un acteur local, ouverture de compte et versement en XOF pour un PSP international).

### 11.2 Caisses du guichet

Une caisse du guichet (`A-CAISSE-<série>`) existe par terminal `TOPUP_DESK`, créée par la base à la première session (ADR-132). Elle fonctionne par **session de caisse** (`cash_session`) : ouverture par un caissier, opérations, comptage, fermeture. La base refuse toute écriture sur un compte `CASH_DESK` sans session ouverte. Ouverture et comptage exigent l'identité du terminal et le jeton de la personne. Le comptage se fait à l'aveugle ; la fermeture est faite par un `SUPERVISOR` qui n'a fait aucun comptage de la session (ADR-132, ADR-286).

À la fermeture, `CASH_CLOSE` met le compté et les totaux « Autre » sur `A-DETENTEUR-<détenteur>` et passe l'écart au payeur désigné par `contract.cash_diff_bearer` ; un surplus s'écrit en sens inverse. Le caissier déclare le total reçu par moyen « Autre » ; un écart s'impute de la même façon (ADR-293). Le dépôt des espèces en banque n'est plus suivi (`CASH_DEPOSIT` retiré, ADR-302).

**Dette du guichet (modèle `PLATFORM`, ADR-313).** Les espèces encaissées appartiennent à la
plateforme : le solde de `A-CAISSE-<série>` puis de `A-TRANSIT`, au nom du détenteur du guichet, est
sa **dette** (vue `desk_debt`). `CASH_CLOSE` l'arrête au compté ; `CASH_DEPOSIT` (`A-BANQUE` /
`A-TRANSIT`) la solde ; un dépôt supérieur est refusé par le solde non négatif de `A-TRANSIT`. Le
passage en `SETTLING` est refusé tant qu'elle reste (condition `DESK_DEBT_OPEN`, `CL019`, §12.1).
Après `ends_at` + 15 jours (`desk_debt_writeoff_delay_days`, provisoire, §17.2), deux
`PLATFORM_ADMIN` la passent en créance sur le prestataire (`DESK_DEBT_TO_OPERATOR`, débit
`L-OPE-PERTES`), retenue sur son versement ; aucune dette n'est effacée. Limite connue : le passage
en créance n'est pas servi à un `PLATFORM_ADMIN` par HTTP (ADR-315, OP-N237).

### 11.3 Rapprochements

Chaque relevé PSP (grand livre de l'app) ou d'un compte de réception « Autre » est importé dans `external_statement_line` et rapproché ligne à ligne avec une transaction (`matched_tx_id`). Une ligne est unique par compte, source et référence externe (ADR-200). Le rapprochement automatique n'a lieu que si la ligne a le signe du mouvement net et un montant égal au net ou au brut (ADR-202). Un compte `A-PSP-*` est rapproché quand toutes ses lignes le sont et que les soldes concordent. La plateforme n'accède à aucun compte d'un détenteur (ADR-302) : le relevé d'un compte de réception « Autre » est un export fourni par le détenteur pour la durée de l'événement ; ses autres mouvements, et ceux de ses autres comptes, ne sont pas suivis.

**Comptes « Autre »** (ADR-293, ADR-298) : chaque compte `A-AUTRE-<moyen>` se rapproche avec le relevé du compte réel qui a reçu l'argent ; un achat validé sans ligne au relevé est un écart à expliquer ; une perte confirmée s'écrit par `ADJUSTMENT`, à deux, au débit du payeur désigné par `cash_diff_bearer` et au crédit de `A-DETENTEUR-<détenteur>`. Le rapprochement se fait achat par achat, même après la fermeture de la session (ADR-302). La photo d'un reçu est effacée 90 jours après le rapprochement (§13.5).

### 11.4 Versements programmés

**Principe** (ADR-295, ADR-296). Les versements sont **préparés par le système** à leur date, **validés** par une personne habilitée, **payés hors du système** par une personne du détenteur de l'argent, puis **confirmés**. Pas de virement par l'API d'un PSP en V1.

**Date du versement** : fin de l'événement (`ends_at`) + délai (défaut du profil du pays : 3 jours ouvrés au départ, ADR-306), jamais avant le passage en `SETTLING` ; si le règlement est plus tardif, le versement est préparé à cette date. Délai : 0 (juste après la fin) ou N jours, ouvrés ou calendaires. En jours calendaires, un versement qui tombe un jour fermé est préparé ce jour-là et viré le jour ouvré suivant.

**Calendrier** (ADR-295) : un calendrier par pays, tenu par la plateforme (week-ends, jours fériés fixes, fêtes à date variable saisies chaque année, avec un rappel automatique en début d'année) ; un prestataire peut y ajouter ses jours fermés ; l'événement prend le calendrier de son pays.

**Qui valide** (ADR-306, remplace ADR-296 point 2) : **celui qui paie valide tout versement qui sort de chez lui**, et personne ne valide l'argent qu'il se verse. Le payeur est le détenteur de l'argent versé (§11.5) : le détenteur du guichet pour l'organisateur et les commerçants, le prestataire pour lui-même et pour la redevance. Deux exceptions : la redevance de la plateforme est validée par la plateforme ; le versement d'un commerçant est toujours validé par l'organisateur, qui connaît ses commerçants, quel que soit le détenteur qui paie. Un versement d'une partie à elle-même (l'argent est déjà chez elle) est écrit et confirmé par le système, sans validation humaine, comme à l'arrêté mensuel du grand livre de l'app (§6.6). Détenteur `THIRD_PARTY` : le prestataire valide le versement de l'organisateur, l'organisateur ceux des commerçants, et le tiers vire sur instruction.

**Réglages par relation** (cascade, §4.2) :

| Bénéficiaire | Délai et confirmation réglés par | Validé par (ADR-296, ADR-306) | Bloqué par (ADR-296) | Contestation vers le haut réglée par (ADR-297) |
|---|---|---|---|---|
| Plateforme (redevance) | Plateforme | **Plateforme** (accès limité à ces versements) ; le prestataire vire et confirme | — | Plateforme, pour chaque prestataire |
| Prestataire | Plateforme (défaut, et valeur par prestataire) | Celui qui paie : le système pour un versement à lui-même ; le détenteur du guichet pour la compensation (ADR-306) | Plateforme | — |
| Organisateur | Prestataire (défaut dans ses préférences, valeur par organisateur) | Le prestataire, si le détenteur du guichet est `OPERATOR` ou `THIRD_PARTY` ; le système, si l'organisateur détient l'argent (ADR-306) | Prestataire | Prestataire, pour chaque organisateur |
| Commerçant externe | Organisateur (même mécanisme) | Organisateur, toujours ; le détenteur du guichet vire et confirme (ADR-306) | Organisateur | — |
| Commerçant interne | Organisateur | Comme un commerçant externe (ADR-306) | Organisateur | — |
| Compensation entre détenteurs (§11.5) | Comme le versement de l'organisateur | Celui qui paie | Selon le bénéficiaire | — |

**Commerçant interne** (ADR-295, option C) : l'organisateur choisit, stand par stand, « ajouté à mon versement » (défaut ; le relevé garde le détail par stand) ou « versement séparé vers un autre compte ». Ajouté au versement de l'organisateur, il est validé avec lui ; versé à part, il est validé par l'organisateur, comme un commerçant externe (ADR-306).

**Grand livre de l'app** (ADR-305) : le versement du prestataire à lui-même et celui de la redevance sont préparés à l'arrêté mensuel (§6.6).

**Cycle d'un versement** :

1. **Préparé** : à sa date, le système prépare le versement du droit disponible du bénéficiaire (`available = party_position`, versements en cours déduits, ADR-204). Le montant NE DOIT JAMAIS dépasser ce droit (`CL055`). Le versement part du compte où est l'argent de son payeur (§11.5).
2. **Bloqué** (facultatif, ADR-296) : la partie au-dessus bloque un versement prévu, avec un motif obligatoire visible du bénéficiaire ; une personne bloque, la même partie débloque ; audit ; le versement repart au passage suivant.
3. **Validé, « à payer »** : une personne habilitée valide (action `PAYOUT` des demandes d'approbation, sans auteur humain de la préparation). À la validation, `PAYOUT_INITIATED` gèle le montant dans `L-VERS-ENCOURS`. Le système exporte la ligne (CSV : bénéficiaire, moyen, numéro en chiffres seuls ou IBAN, montant, référence ; IBAN chiffré et masqué hors de l'export, ADR-204, ADR-218).
4. **Payé hors système**, puis **confirmé** : `PAYOUT_CONFIRMED` (l'argent sort du pool), par une ou deux personnes selon `payout_confirmation_mode` (`ONE_PERSON` par défaut, `TWO_PERSONS`).
5. **Échec** : `PAYOUT_FAILED` recrédite le droit ; il est toujours noté par une personne distincte de celles qui ont validé et confirmé (ADR-214, non réglable) ; le versement repart au passage suivant.

**Contestation vers le haut** (ADR-297) : réglage `upward_dispute_mode`, un par relation, réglé par celui qui reçoit l'argent : `NONE` (le versement part à sa date) ; `CONTEST` (défaut : le payeur marque le versement « contesté » avec un motif, alerte au bénéficiaire et à la plateforme, le versement part quand même) ; `BLOCK` (le payeur bloque avec un motif, alerte immédiate à la plateforme, qui peut lever le blocage ; levée automatique après 15 jours, sauf prolongation par la plateforme). Un désaccord fondé se corrige par une écriture `ADJUSTMENT` validée à deux.

Table `payout` : bénéficiaire, montant, moyen (`method`, dont `ORANGE_MONEY`), date prévue, statut (préparé, bloqué avec motif, contesté, à payer, `CONFIRMED`, `FAILED`), valideur, confirmateur(s), référence externe, transactions d'initiation et de règlement. Un versement « à payer » depuis plus de 48 h sans résultat DOIT déclencher une alerte.

**Versement unique au prestataire (modèle `PLATFORM`, ADR-313).** Les droits des commerçants, de
l'organisateur et du prestataire forment **un seul versement par événement**, de la plateforme au
prestataire, qui paie ses organisateurs et commerçants hors du système ; la redevance de la
plateforme reste à part. Le montant est la **somme signée** des droits nets de ces trois parties,
créance restante comprise (retenue) ; il est refusé (`CL055`) s'il est nul ou négatif. Les lignes de
`PAYOUT_INITIATED` soldent chaque droit (débit s'il est positif, crédit s'il est négatif) contre
`L-VERS-ENCOURS`. En `PLATFORM`, les bénéficiaires admis par la base sont `OPERATOR`, `PLATFORM` et
`LEGAL` (casse due au compte légal) ; un versement à un commerçant ou à l'organisateur est refusé
(`CL001`). Le justificatif, ligne par ligne, est la vue `operator_payout_justification`
(`getOperatorPayoutJustification`). Calendrier, validation et blocage : ceux de §11.4 ci-dessus,
repris par la mission F. En `LEGACY` : inchangé.

Le dépôt sert encore le cycle d'ADR-204 (lot préparé par une personne, `requestPayoutBatch`, validé par une seconde) : préparation automatique, calendrier, réglages, blocage, contestation et validation de la redevance par la plateforme sont **à servir**.

### 11.5 Compensation entre les deux détenteurs

> **Remplacé par ADR-313 pour les grands livres `PLATFORM`** : plus de compensation entre détenteurs
> ; la plateforme est seule détentrice de l'argent, le détenteur du guichet lui doit les espèces
> (§11.2) et un seul versement va au prestataire (§11.4). Ce qui suit ne vaut que pour les grands
> livres `LEGACY`.

(ADR-294, ADR-298, ADR-302.) L'argent d'un événement est chez deux détenteurs : le prestataire (UV venues de l'app : `A-LIAISON-APP`, puis `A-DETENTEUR-OPE` après le règlement de la liaison) et le détenteur du guichet (`A-CAISSE-*`, `A-AUTRE-*`, `A-DETENTEUR-<détenteur>`). Si le détenteur des fonds est le prestataire, les deux se confondent : la liaison se règle quand même, mais aucune compensation n'est écrite.

1. **Règlement de la liaison.** Au début du règlement (`SETTLING`), jamais avant (ADR-305), `LIAISON_SETTLEMENT` fait passer tout le solde de la liaison du grand livre de l'app à l'événement (§5.3, G10).
2. **Chacun paie d'abord avec ce qu'il détient.** Le prestataire paie la redevance de la plateforme et se paie lui-même ; le détenteur du guichet paie les commerçants et l'organisateur, et rend les cautions de mode D.
3. **Position par détenteur** (vue `holder_position`) : argent qu'il détient moins les droits qu'il paie. Aucune réserve n'est gardée pour des remboursements (question Q10 sans objet, ADR-302).
4. **Un seul virement** de celui dont la position est positive vers l'autre, préparé à la date du versement de l'organisateur et soumis aux règles des versements (§11.4 : validation par celui qui paie, blocage). Écritures : `HOLDER_COMPENSATION` à l'initiation, `HOLDER_COMPENSATION_CONFIRMED` à l'arrivée, `REVERSAL` de l'initiation en cas d'échec (§5.3). Aucun droit ne change.
5. Un commerçant reçoit un seul virement, du détenteur du guichet, sans passer par l'organisateur ; ce versement est validé par l'organisateur (§11.4, ADR-306).
6. **Fin.** La casse est écrite au début du règlement, avant le calcul des positions : un seul virement suffit d'ordinaire ; un second n'est préparé que si une écriture plus tardive (synchronisation, ajustement) change une position. Avant `CLOSED`, chaque position vaut zéro, et `A-LIAISON-APP` comme `A-COMP-TRANSIT` sont à zéro (G9, G10, §12.1).

### 11.6 Remboursements des festivaliers

Retirés (ADR-302) : aucun solde n'est remboursé, ni d'un bracelet ni de l'app (§6.5). La table `refund_request`, ses canaux et ses écrans sont à retirer du dépôt (§14).

## 12. Cycle de l'événement, clôture et contrôles

### 12.1 Statuts de l'événement

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> LIVE: configuration validée
  LIVE --> CLOSING: fin des ventes
  CLOSING --> RECONCILING: terminaux synchronisés
  RECONCILING --> SETTLING: caisses, achats « Autre », anomalies soldés
  SETTLING --> CLOSED: casse passée, frais calculés, versements faits, positions soldées
```

**Qui applique quoi** (ADR-51, ADR-71). Le statut d'un événement ne change que par la fonction SQL `set_event_status(événement, statut, auteur)`. Toute autre modification est refusée (`CL018`) : le déclencheur de garde exige un marqueur de transaction **et** le rôle propriétaire de la table, ce que l'application ne peut pas obtenir par `set_config`. **Qui fait avancer l'événement** (ADR-305) : l'`ORGANIZER_ADMIN` de l'événement, par `transitionEventStatus`. `LIVE`, `SETTLING` et `CLOSED` passent par une demande d'approbation à deux (`EVENT_GO_LIVE`, `EVENT_SETTLE`, `EVENT_CLOSE`, §3.4) ; `CLOSING` et `RECONCILING` se font seul. **Rappels** (processus de maintenance), à l'organisateur, par une notification dans le back-office et par e-mail (compte d'envoi du prestataire, ADR-287, ADR-306) : événement encore `LIVE` une heure après `ends_at`, puis toutes les 6 h ; conditions de l'étape suivante remplies, chaque jour jusqu'au passage ; date limite de synchronisation passée sans `SETTLING`. Après trois rappels sans action, alerte à l'`OPERATOR_ADMIN` du prestataire. Ces délais sont des valeurs de plateforme, confirmées (ADR-306).

Dans la même transaction, la fonction :

1. vérifie que le passage est prévu (diagramme ci-dessus, sans retour en arrière ; sinon `CL018`) ;
2. prend d'abord le verrou consultatif exclusif d'autorité de chaque grand livre de l'événement (portée `EVENT`, dans l'ordre des identifiants), ce qui attend les écritures en vol, puis verrouille les lignes des grands livres en `FOR NO KEY UPDATE`. `grant_edge_authority` et `force_central_authority` suivent le même ordre (verrous consultatifs, puis lignes), pour éviter les interblocages ;
3. vérifie les conditions que la base sait calculer (sinon `CL019`, le message nomme la condition), voir ci-dessous ;
4. met à jour le statut des grands livres : `DRAFT` à `LIVE` → `OPEN` ; `CLOSING` à `SETTLING` → `CLOSING` ; `CLOSED` → `LOCKED` par `lock_settled_ledger` si toutes les positions sont soldées, sinon `CLOSING` avec `locked_until` posé (voir « Clôture avec casse due au compte légal ») ;
5. enregistre le passage dans `event_status_history` (auteur, date, total des soldes restants à la clôture).

Conditions calculées par la base :

- à partir de `RECONCILING` : l'autorité de débit de chaque grand livre DOIT être `CENTRAL` (une passerelle qui la détient encore doit la rendre d'abord) ;
- vers `SETTLING` et au-delà : compte d'attente `S-ATTENTE` à 0 ;
- vers `CLOSED` : droit net nul des commerçants, du prestataire et de la plateforme (vue `party_position`), `L-VERS-ENCOURS` à 0, `A-LIAISON-APP` à 0 (G10), `A-COMP-TRANSIT` à 0 et position de chaque détenteur nulle (`holder_position`, G9) ;
- vers `CLOSED` : **positions soldées**, hors soldes restants tolérés (règle ci-dessous).

**Règle des positions soldées** (fonction interne `ledger_unsettled(grand livre, usages tolérés)`, ADR-71). Les comptes d'une même partie se compensent : par exemple, en fin de scénario, `L-ORG-COM` vaut −4 745 et `L-ORG-VERS` +39 225, mais le droit net de l'organisateur vaut 0. On ne demande donc **pas** que chaque compte soit à zéro. On compte comme non soldée :

- chaque **partie titulaire** (`owner_party_id` renseigné) dont le **droit net** (somme de tous ses comptes de droits) n'est pas nul ;
- chaque **compte sans titulaire** (`owner_party_id` NULL : `S-ATTENTE`, `L-VERS-ENCOURS`, portefeuilles `L-WAL-*`, `L-LEGAL-CASSE`) dont le solde n'est pas nul.

Les comptes d'argent (`A-*`) ne sont pas comptés : leur total égale celui des droits (invariant G3). Seul solde restant toléré à `CLOSED` : `LEGAL_BREAKAGE` (ADR-302 : `breakage_destination = NONE` est retirée). Les crédits offerts (`WALLET_PROMO`) ne sont jamais tolérés : ils DOIVENT avoir expiré (`PROMO_EXPIRY`).

```text
set_event_status(événement, CLOSED, auteur) — pour chaque grand livre de l'événement :
  autorité de débit <> CENTRAL                         -> CL019
  solde(S-ATTENTE) <> 0                                -> CL019
  droit net d'un commerçant, du prestataire ou de la plateforme <> 0   -> CL019
  solde(L-VERS-ENCOURS) <> 0                           -> CL019
  solde(A-LIAISON-APP) <> 0                            -> CL019
  solde(A-COMP-TRANSIT) <> 0                           -> CL019
  holder_position d'un détenteur <> 0                  -> CL019
  tolérés = {LEGAL_BREAKAGE}
  ledger_unsettled(grand livre, tolérés) > 0           -> CL019
  restants = total des soldes tolérés (enregistré dans event_status_history)
  si ledger_unsettled(grand livre, {}) = 0 : lock_settled_ledger(grand livre)   -> LOCKED, scellement final
  sinon : grand livre CLOSING, locked_until = maintenant

lock_settled_ledger(grand livre) — appelée aussi plus tard, quand les soldes restants sont à 0 :
  idempotente : déjà LOCKED -> rien
  verrou consultatif d'autorité, puis ligne du grand livre
  grand livre <> CLOSING, ou événement <> CLOSED       -> CL019
  ledger_unsettled(grand livre, {}) > 0                -> CL019
  LOCKED ; seal_ledger(grand livre, 0)
```

Les autres conditions (caisses comptées, achats « Autre » rapprochés, terminaux remontés) DOIVENT être contrôlées par le back-office avant l'appel. La base applique le statut du grand livre (§5.4, étape 4). Le moteur d'écritures DOIT en plus refuser tout type qui n'est pas dans la colonne « Types acceptés » du statut de l'événement (`VALIDATION_FAILED`), avant d'appeler `post_transaction`.

**Condition `DESK_DEBT_OPEN` (modèle `PLATFORM`, ADR-313).** Le passage vers `SETTLING` est refusé
(`CL019`, 409 `CLOSING_CONDITION_NOT_MET`, motif : montant dû en XOF) tant que `A-TRANSIT` et toute
`A-CAISSE-*` du grand livre ne sont pas soldés. Avant ce passage, le serveur appelle
`check_issuance_coverage` : un écart de couverture (`converti − émis ≠ 0`) ouvre l'anomalie
`ISSUANCE_COVERAGE_GAP` et refuse le passage. En `LEGACY` : sans effet.

| Statut de l'événement | Grand livre | Types acceptés | Condition pour passer au suivant |
|---|---|---|---|
| `DRAFT` | `OPEN` | `PROMO_CREDIT` (préchargements), `DEPOSIT_*` en mode D si le guichet ouvre avant | Configuration complète et valide (détenteur des fonds, contrat, profil de législation) |
| `LIVE` | `OPEN` | Tous ; `BREAKAGE` seulement à la restitution d'un bracelet (§7.9) | Décision de l'organisateur |
| `CLOSING` | `CLOSING` | Synchronisations (`OFFLINE_SYNC` ; `EDGE_SYNC` en V2), `REVERSAL`, `CASH_CLOSE`, `DEPOSIT_REFUNDED`, `PROMO_EXPIRY`, `BREAKAGE` d'une restitution (§7.9, ADR-305) ; la base refuse les recharges, ventes, paiements et envois depuis l'app `ONLINE` | Ventes arrêtées ; la remontée des terminaux est contrôlée plus tard, au passage à `SETTLING` (ADR-73) |
| `RECONCILING` | `CLOSING` | Synchronisations (`OFFLINE_SYNC` ; `EDGE_SYNC` en V2) et leurs `REVERSAL`, `CASH_CLOSE`, `ANOMALY_RESOLUTION`, `ADJUSTMENT`, `DEPOSIT_REFUNDED`, `PROMO_EXPIRY`, `BREAKAGE` d'une restitution | Autorité de débit `CENTRAL` (base) ; caisses à 0 ; achats « Autre » rapprochés ou expliqués ; `S-ATTENTE` = 0 ; avant la date limite de synchronisation, tous les terminaux à jour (base, ADR-73) |
| `SETTLING` | `CLOSING` | D'abord `BREAKAGE`, `DEPOSIT_FORFEITED`, `PROMO_EXPIRY` ; puis `LIAISON_SETTLEMENT`, `PITCH_FEE`, `MERCHANT_DEBT_TRANSFER`, `OPERATOR_FEE`, `PLATFORM_FEE`, `PAYOUT_*`, `HOLDER_COMPENSATION*`, `DEPOSIT_REFUNDED`, `ADJUSTMENT` | Droit net nul pour les commerçants, le prestataire et la plateforme ; `L-VERS-ENCOURS` = 0 ; liaison soldée ; positions soldées (règle ci-dessus), hors casse due au compte légal |
| `CLOSED` | `LOCKED` ; ou `CLOSING` s'il reste la casse due au compte légal | `LOCKED` : rien. `CLOSING` : seulement `PAYOUT_*` depuis `L-LEGAL-CASSE` | — (`lock_settled_ledger` quand ce solde est à 0) |

Cette matrice ne régit que les grands livres d'événement. Le grand livre de l'app n'a pas de statut d'événement : il accepte tous ses types (`TOPUP`, `APP_SPEND`, `LIAISON_SETTLEMENT`, `PSP_SETTLEMENT`, `CHARGEBACK`, `ADJUSTMENT`, `REVERSAL`) ; le côté événement d'une paire liée suit la matrice (ADR-304).

**Droit de place** (ADR-40). Chaque participation d'un commerçant externe a un mode, choisi par l'organisateur (`merchant_participation.pitch_fee_mode`, défaut `DEDUCT_OR_DEBT`) :

| Mode | À la clôture |
|---|---|
| `DEDUCT_OR_DEBT` (défaut) | `PITCH_FEE` du montant total. Si le commerçant passe en négatif, `MERCHANT_DEBT_TRANSFER` le ramène à 0 : la dette devient une créance de l'organisateur (`L-ORG-CREANCES`), déduite de son versement final, et un relevé « reste dû » est envoyé au commerçant |
| `DEDUCT_CAPPED` | `PITCH_FEE` du minimum entre le droit de place et le solde du commerçant ; le reste est abandonné |
| `PREPAID` | Aucune écriture : le droit de place a été payé d'avance, hors système. Le back-office enregistre la référence du paiement |

**Synchronisations tardives** (ADR-49). Une vente hors ligne ou de la passerelle est écrite automatiquement tant que l'événement est en `CLOSING` ou `RECONCILING`. Le passage à `SETTLING` exige donc, en plus de ses conditions, que tous les terminaux et passerelles de l'événement aient remonté leur dernier numéro, ou que la date limite de synchronisation soit atteinte (ADR-73). La base le contrôle dans `set_event_status` : date limite = `event_sync_deadline(événement)` = fin de l'événement (`ends_at`, à défaut l'heure du passage en `CLOSING`) + `event.sync_deadline_hours` (72 h par défaut, réglé par le prestataire). Avant cette date, `SETTLING` est refusé (`CL019`) tant qu'un terminal n'est pas à jour au sens de `event_device_sync_status` : manifesté depuis le passage en `CLOSING` (`last_seen_at`), aucun trou de numéros, aucun lot en cours, aucune anomalie `SEQ_GAP` ouverte ; les terminaux révoqués (journal importé à part) et les téléphones personnels (jamais hors ligne) sont exclus. Dès le passage en `CLOSING`, chaque terminal DOIT remonter ses opérations en attente puis envoyer un signal de vie. Après la date limite, `SETTLING` est permis même si un terminal manque (perdu, cassé). À partir de `SETTLING`, une opération synchronisée est rejetée (`SYNC_DEADLINE_PASSED`, rien n'est écrit) et ouvre une anomalie `LATE_OFFLINE_SYNC`. Le commerçant reste garanti : le back-office DOIT écrire la vente par une écriture `ADJUSTMENT` validée à deux (crédit du commerçant ; débit du portefeuille dans la limite de son solde ; le reste au débit de la partie désignée par `contract.offline_loss_bearer`), puis compléter le versement du commerçant. Seules les ventes et leurs annulations sont rejetées ainsi. En V1, aucune recharge ni caution n'est faite hors ligne : le cas d'une recharge ou d'une caution en espèces synchronisée en retard n'existe qu'avec la passerelle (V2, ADR-304). Un grand livre `LOCKED` refuse tout (`LEDGER_LOCKED`).

**Expiration des crédits offerts** (ADR-49). `PROMO_EXPIRY` (nécessaire à la restitution d'un bracelet) est accepté dans tous les statuts de clôture, jusqu'à `CLOSED`. Les contestations carte touchent le grand livre de l'app, jamais celui d'un événement (§6.6, ADR-302).

**Clôture avec casse due au compte légal** (ADR-49). Si la casse va au compte légal (`LEGAL_ACCOUNT`) et n'est pas encore versée, l'événement PEUT passer en `CLOSED` alors que `L-LEGAL-CASSE` n'est pas nul ; toute autre position DOIT être soldée. Le back-office produit un **relevé du solde restant**. Le grand livre ne passe pas en `LOCKED` : il reste en `CLOSING`, avec `locked_until` posé à la date de clôture, et n'accepte plus que `PAYOUT_*` depuis le compte légal. Le moteur d'écritures applique cette liste ; la base refuse seulement les écritures datées d'avant `locked_until`. Quand ce solde est à 0, le back-office appelle `lock_settled_ledger` : le grand livre passe en `LOCKED` et reçoit son scellement final (§13.7).

**Casse définitive** (ADR-302, remplace ADR-67 et ADR-75). La casse est écrite au début du règlement et ne s'annule pas : pas de réclamation tardive, pas de `late_claim_years`, pas de `late_claims_until`, pas de `BREAKAGE_REVERSAL`. Dans la même étape, chaque bracelet encore rattaché à l'événement passe `RETIRED` (ADR-305).

Le passage d'un statut au suivant DOIT être refusé tant que ses conditions ne sont pas vérifiées ; le back-office affiche la liste des conditions et leur état.

Ordre de clôture de référence (ADR-302 ; le scénario est à refaire, §5.8) : fermeture des caisses, rapprochement des achats « Autre », résolution des anomalies, casse et retrait des bracelets, cautions acquises, expiration des crédits offerts, règlement de la liaison, droits de place, frais du prestataire, redevance, versements, compensation entre détenteurs, versement final à l'organisateur et au prestataire, passage en `CLOSED` et verrouillage (`LOCKED`).

### 12.2 Contrôles permanents

Tâches planifiées ; tout échec DOIT déclencher une alerte à l'exploitation.

| Contrôle | Source | Fréquence |
|---|---|---|
| Somme des comptes d'un grand livre = 0 | `ledger_invariant.must_be_zero` | 5 min pendant `LIVE` |
| Droits nets = argent détenu | `party_position` et comptes `A-*` | 5 min pendant `LIVE` |
| Solde en cache = recalcul | `balance_drift` vide | Horaire |
| Liaison app ↔ événement (G10) | `liaison_drift` vide | 5 min pendant `LIVE` |
| Comptes chauds du bon côté | `hot_account_side_check` vide | Horaire |
| PSP : grand livre de l'app = relevé | `external_statement_line` non rapprochées | Quotidien et à la clôture |
| Caisse : compté = théorique | Session de caisse | À chaque fermeture |
| Versements initiés > 48 h | `payout.status = INITIATED` | Quotidien |
| Anomalies ouvertes | `anomaly.status = OPEN` | Continu |
| Scellement des grands livres, y compris le grand livre de l'app | Vue `ledgers_to_seal`, puis `seal_ledger` (§13.7) | 5 min |
| Trous de séquence | Registre des numéros | À chaque synchronisation |
| Échantillon de mots de passe stockés = recalcul KMS | §7.4 | Quotidien |

**Types d'anomalie** (`anomaly.kind`). Liste fermée, imposée par une contrainte `CHECK` ; ajouter un type exige une migration, une ligne dans ce tableau et un test. `LATE_CHARGEBACK` et `KIOSK_RATE_LIMIT` sont retirés (ADR-302), ainsi que `CASH_TOPUP_OVER_LIMIT` (ADR-304) ; `PSP_TOPUP_OVER_LIMIT` devient `APP_TOPUP_OVER_LIMIT` (ADR-305) ; les types propres à la passerelle ne se produisent qu'en V2.

| Type | Sens |
|---|---|
| `OFFLINE_SHORTFALL` | Vente hors ligne synchronisée dont une part n'est pas couverte par le portefeuille ; la part va en `S-ATTENTE` (§9.6) |
| `COUNTER_DUPLICATE` | Même valeur de compteur vue deux fois pour un bracelet : copie suspectée (§7.6) |
| `COUNTER_TIME_INVERSION` | Compteur plus petit sur un passage plus récent, au-delà de la tolérance (§7.6) |
| `UID_MISMATCH` | UID lu différent de celui lié au bracelet (§7.6) |
| `RETIRED_IDENTITY` | Passage avec une ancienne identité d'un bracelet `POOL` réattribué (§7.8) |
| `SEQ_GAP` | Numéro de séquence d'un terminal sans résultat final ; levé par `waiveSeqGap` à deux (§9.5) |
| `CHAIN_BROKEN` | Chaîne d'un lot de terminal ou de la passerelle différente de celle calculée par le central (§5.7) |
| `CLOCK_SKEW` | Heure d'une opération hors bornes, ramenée à une borne ; original dans `metadata.device_occurred_at` (§9.6) |
| `VOID_CONFLICT` | Numéro transmis abandonné (`VOID`) par le terminal alors que la clé existe déjà au central (`sync_protocol.md`, cas limites) |
| `ONLINE_CONFIRMED_MISSING` | Opération confirmée en ligne (central ou passerelle) introuvable au central, traitée selon `sync_protocol.md` §7.3 (§9.5) |
| `IDEMPOTENCY_CONFLICT` | Dans un lot, même clé ou même numéro qu'une opération existante, avec un autre contenu |
| `NON_COMPLIANT_OPERATION` | Opération de lot rejetée pour non-conformité du terminal (`sync_protocol.md` §7.2), non garantie (§9.6) |
| `LATE_OFFLINE_SYNC` | Opération hors ligne ou de passerelle synchronisée après le début du règlement (`SETTLING`) : vente ou annulation non écrite, à écrire par le back-office ; en V2, recharge ou caution en espèces de la passerelle écrite et signalée (§12.1) |
| `PSP_MISMATCH` | Notification PSP qui ne correspond pas à la recharge initiée (configuration, montant ou devise) : rien n'est écrit (§11.1) |
| `APP_TOPUP_OVER_LIMIT` | Achat d'UV dans l'app payé alors qu'il dépasse un plafond réglementaire (achats simultanés) : crédité en entier, à signaler au juriste (§11.1, ADR-305, ADR-306 ; aussi pour un achat direct sur un bracelet ; remplace `PSP_TOPUP_OVER_LIMIT`) |
| `APP_DIRECT_LATE_PAYMENT` | Achat direct sur un bracelet confirmé par le PSP alors que `APP_LOAD` ne peut plus être écrite (événement sorti de `LIVE`, bracelet bloqué, perdu ou retiré, interrupteur fermé, premier crédit devenu insuffisant) : argent sur `L-APP-A-REMBOURSER`, remboursement hors système par le prestataire, puis `ADJUSTMENT` à deux (§6.7, ADR-306) |
| `EDGE_REPLAY_FAILED` (V2) | Activation ou caution en espèces décidée par la passerelle et impossible à rejouer au central : espèces au compte d'attente (sync_protocol §9.6) |
| `CARD_VELOCITY` | Plusieurs cartes différentes (au moins `card_alert_cards_per_wallet`) ont rechargé un même portefeuille de l'app (§11.1, ADR-77) |
| `SIGNATURE_MISMATCH` | Signature d'originalité lue différente de celle enregistrée à la personnalisation : une autre puce se fait passer pour le bracelet (§7.6, ADR-59). Aussi : opération hors ligne reçue sans signature pour une puce qui en a une enregistrée (opération gardée, sans liste noire) |
| `PERIOD_CLOSED_OPERATION` | Opération de lot rejetée parce que sa date est dans une période close ou que le grand livre est `LOCKED` ; le terminal n'est pas fautif, traitement manuel au back-office (`sync_protocol.md` §7.2, contrôles de période) |
| `CASH_DIFF` | Écart de caisse (compté différent du théorique) à la fermeture d'une session (§11.2) |

### 12.3 Relevés et exports

- **Commerçant** : ventes brutes, annulations, commissions, droit de place, versements, solde.
- **Festivalier** (dans l'app) : portefeuille de l'app (achats d'UV, paiements, envois vers un bracelet) ; par bracelet : recharges, crédits offerts, frais, cautions, achats, casse.
- **Organisateur** : ventes internes, commissions, droits de place, frais festivaliers, casse, cautions acquises, moins frais du prestataire, crédits offerts consommés et pertes ; cautions encore détenues.
- **Prestataire** : frais facturés, part de casse, moins la redevance. **Plateforme** : redevance par prestataire et par devise.
- **Export comptable** par entité, par la table `account_mapping` (entité, `purpose`, type de transaction → compte légal), qui DOIT être configurable et non codée. Correspondance indicative SYSCOHADA pour un organisateur émetteur et détenteur des fonds (à valider, OP-N3) :

| Opération | Débit | Crédit |
|---|---|---|
| Recharge mobile money ou carte (prestataire, grand livre de l'app) | Créance sur PSP (classe 4) ou 585 | 4191 Clients, avances reçues |
| Recharge en espèces | 571 Caisse | 4191 |
| Vente chez un commerçant externe | 4191 | Compte de tiers « fonds à reverser » (classe 4) |
| Vente interne | 4191 | 701 / 706 + 443 |
| Commission, droit de place, frais festivalier | Tiers commerçant ou 4191 | 706 + 443 |
| Frais PSP | 631 | Créance sur PSP |
| Frais du prestataire | Classe 6 + 445 | 401 |
| Crédits offerts consommés | Charge selon la nature (classe 6) | 4191 |
| Casse | 4191 | Classe 7 (part organisateur) ; tiers (part prestataire) |
| Caution encaissée | 4191 (mode C) ou 571 (mode D) | Dépôts et cautionnements reçus (classe 4) |
| Caution acquise | Dépôts et cautionnements reçus | Classe 7 |
| Versement à un commerçant | Tiers commerçant | 521 |

La recharge n'est pas du chiffre d'affaires, ni les ventes des commerçants externes. Si le prestataire est émetteur, c'est lui qui porte 4191 et les comptes de tiers.

## 13. Sécurité et données personnelles

### 13.1 Isolation

- RLS forcée sur toutes les tables métier, filtrée sur `app.operator_id`.
- Toute fonction `SECURITY DEFINER` exposée au rôle applicatif et qui reçoit un identifiant DOIT appeler `assert_tenant(tenant_of_<objet>(id))` en premier. Un objet d'un autre prestataire renvoie la même erreur qu'un objet inexistant, sans détail.
- Les fonctions internes, appelées seulement par des fonctions déjà gardées, DOIVENT être retirées au rôle applicatif : `set_debit_authority` (seules les fonctions de bascule de S12 l'appellent, §9.7), `check_wallet_limits`, `wallet_currency`, `ledger_jurisdiction`, `deposit_accounts`, `advance_device_seq`, `advance_device_chain`, `ledger_purpose_balance`, `ledger_unsettled` et les fonctions `tenant_of_*`. Le schéma de référence fait `REVOKE EXECUTE … FROM PUBLIC` sur chacune (le droit par défaut de `PUBLIC` suffirait sinon à les appeler) ; une migration NE DOIT PAS le rendre au rôle applicatif.
- La table `party` est sous RLS : un prestataire voit ses parties, sa propre fiche et la plateforme. Les configurations et règles de frais de niveau plateforme (`operator_id` NULL) sont lisibles par tous les prestataires, jamais modifiables par eux.
- Les vues sont en `security_invoker = true`.
- Un test DOIT échouer si `assert_tenant` est neutralisé (le test existe dans la suite pgTAP ; il DOIT être conservé).

### 13.2 Clés et secrets

- Clés maîtres et clés de signature dans AWS KMS ; jamais dans le code, les variables d'environnement ou la base en clair.
- Rôles IAM séparés (§2.3) : API publique (sans `kms:Decrypt` ni `kms:GenerateMac` sur les clés des bracelets) ; service des clés de bracelet (`/media/auth-keys` et snapshots, `kms:Decrypt`) ; service de personnalisation ; service du contrôle quotidien ; service de signature.
- Exception (V2) : la clé de signature des snapshots de la passerelle n'est pas dans le KMS (§9.4).
- Secrets applicatifs (identifiants PSP, secrets de webhooks) dans AWS Secrets Manager, rattachés au prestataire, titulaire des configurations PSP (ADR-300).
- Clés des terminaux dans l'Android Keystore (non exportables) ; données locales chiffrées (SQLCipher).

### 13.3 Journal d'audit

Toute action d'administration et toute action à double validation DOIT être écrite dans un journal d'audit en ajout seul : acteur, rôle, action, objet, valeurs avant et après, valideur, date, adresse IP ou terminal.

### 13.4 Terminaux

Appareil rooté, attestation invalide ou application altérée : révocation. Code PIN vendeur obligatoire. Verrouillage de l'écran en mode kiosque sur les terminaux dédiés.

### 13.5 Données personnelles

- Minimisation : un festivalier anonyme n'a aucune donnée personnelle ; un compte a un numéro de téléphone vérifié.
- Durée de conservation des historiques des festivaliers identifiés : paramètre du profil de législation (`rules.retention_days`). À l'échéance, les données personnelles sont anonymisées ; les écritures comptables sont conservées, sans lien nominatif. Valeurs : OP-N12. Exception (ADR-305) : un compte dont le portefeuille de l'app a un solde non nul n'est jamais anonymisé ; il garde son numéro vérifié, et seuls ses historiques plus anciens que le délai sont détachés de la personne.
- Localisation des données : région paramétrable ; `eu-west-3` (Paris) à titre provisoire (ADR-65).

### 13.6 Audit de sécurité externe

Un audit externe en deux temps est prévu (ADR-44) :

1. **Revue de conception**, dès maintenant, sur les documents : cloisonnement entre prestataires, gestion des clés KMS, format et protection des bracelets, protocole hors ligne et passerelle. Ses conclusions peuvent modifier cette spécification.
2. **Test d'intrusion** de l'API, de l'app terminal, et de l'app festivalier (la passerelle en V2), avant le premier événement pilote. Aucun argent réel ne DOIT être encaissé avant la correction des failles jugées critiques ou élevées.

Les outils automatiques de sécurité en CI (dépendances vulnérables, analyse statique, détection de secrets) ne sont pas exigés à ce stade. Le test de cloisonnement sur toutes les routes reste un critère d'acceptation (§16).

### 13.7 Scellement du journal

Toutes les 5 minutes, une tâche DOIT parcourir la vue `ledgers_to_seal` (grands livres qui ont des lignes après leur dernier scellement, **quel que soit leur statut**, `LOCKED` compris, et le grand livre de l'app, qui ne se clôt jamais) et sceller chacun (ADR-46), par `seal_ledger(grand_livre)` :

1. **Plage.** Du dernier `posting.id` scellé + 1 jusqu'à `W` = plus grand `posting.id` du grand livre dont la transaction a été enregistrée (`recorded_at`) il y a plus de 5 minutes. Sans nouvelle ligne, rien n'est scellé.
2. **Durée maximale d'une transaction SQL : 60 s** (ADR-55). Le rôle applicatif DOIT avoir `transaction_timeout = 60s` (PostgreSQL 17), `statement_timeout = 30s` et `idle_in_transaction_session_timeout = 10s`. Les tâches d'exploitation (migrations, scellement, exports) utilisent un autre rôle et NE DOIVENT PAS écrire au grand livre. En filet de sécurité, une tâche de surveillance DOIT, toutes les 10 s, repérer dans `pg_stat_activity` toute transaction du rôle applicatif ouverte depuis plus de 60 s, l'interrompre (`pg_terminate_backend`) et lever une alerte. Avec un délai d'au moins deux fois cette durée, aucune écriture ne peut encore apparaître sous `W` après le scellement. Un délai trop court ne perd rien en silence : l'écriture tardive fait échouer la vérification (alerte).
3. **Ligne canonique** d'une écriture, en UTF-8, champs séparés par `|`, terminée par `\n` : `posting.id | transaction_id | line_no | account_id | amount | memo | type | idempotency_key | request_hash | occurred_at | source | event_id | reverses_id | created_by | approved_by | device_id | media_id | config_version_id | metadata` (`occurred_at` en UTC, `AAAA-MM-JJTHH:MI:SS.ffffff` ; `metadata` en texte JSON ; un champ NULL est omis avec son séparateur, comme le fait `concat_ws` dans `ledger_lines_sha256`, qui fait foi). Modifier l'auteur, le valideur, la source ou les métadonnées d'une écriture scellée est donc détecté (ADR-71). `lines_sha256` = SHA-256 de la concaténation des lignes de la plage, dans l'ordre de `posting.id`.
4. `seal_hash = SHA-256(seal_hash précédent ‖ ledger_id ‖ premier posting.id ‖ dernier posting.id ‖ lines_sha256)`, identifiants de grand livre sur 16 octets bruts, bornes sur 8 octets gros-boutistes. Le premier scellement part de `SHA-256("CASHLESS/SEAL/v1" ‖ ledger_id)` (`ledger_seal_genesis`).
5. Enregistrer le scellement (`ledger_seal`, en ajout seul) et le copier **hors de la base**, dans un stockage en écriture unique (S3 Object Lock, mode conformité), sous un compte AWS distinct de celui de la base ; renseigner ensuite `external_ref` (une seule fois).
6. Une tâche quotidienne DOIT exécuter `verify_ledger_seals` sur les 24 dernières heures (lignes modifiées, supprimées ou ajoutées dans une plage scellée, chaîne rompue) et comparer chaque `seal_hash` à sa copie externe ; tout écart déclenche une alerte critique.

Le scellement n'intervient pas dans l'écriture des transactions et ne ralentit pas les ventes. Un grand livre qui passe `LOCKED` reçoit un scellement final (`seal_ledger(grand_livre, interval '0')`, appelé par `lock_settled_ledger`).

## 14. Schéma : existant, ajouts et retraits

Le schéma en vigueur est le schéma de référence plus les migrations `0001` à `0099` du commit `4ea39d7` (§0.2). Cette section dit ce qui existe déjà, ce que la 2.0 change, ajoute ou retire, et ce qui reste en V2. Chaque changement passe par une nouvelle migration (à partir de `0100`), avec la RLS forcée, `operator_id`, les gardes `assert_tenant` et des tests pgTAP pour chaque contrainte. Un test ou une migration du dépôt qui contredit ce document est modifié en citant l'ADR de la règle (§0.3, ADR-305). Le dépôt n'est pas en production : un retrait se fait directement, sans reprise de données. Les noms des nouveaux objets sont indicatifs ; les contenus minimaux sont normatifs.

### 14.1 Déjà dans le schéma de référence

Les éléments critiques du protocole hors ligne, de la passerelle et du scellement sont écrits dans `schema_grand_livre_cashless.sql` (section 18, ADR-47), avec leurs tests pgTAP. L'agent NE DOIT PAS les réécrire ; il les appelle depuis l'API et peut les compléter par migrations sans en affaiblir les contrôles.

| # | Élément | Contenu | Utilisé par |
|---|---|---|---|
| S4 | `device` (colonnes) | `contiguous_acked_seq`, `last_seq` (plus grand reçu), `next_seq_floor`, `last_chain_seq`, `last_chain_hash`, `agreement_public_key` (ECDH P-256), `cert_sha256`, `personal_phone` | §9.4, §9.5 |
| S6 | `device_seq_registry` | Registre en ajout seul ; `record_device_seq` (idempotent, CL002 si autre contenu, avance la plage continue, clôt `SEQ_GAP`), `device_missing_seqs`, `waive_seq_gap` (deux personnes ; `CL010` si un lot en cours couvre le numéro) ; borne `max_seq_jump()` (10 000, `CL021`) | §9.5 |
| S7 | `offline_batch` | `open_offline_batch` (idempotent sur `batch_id`, un lot en cours, 1 à 500 opérations, chaînage, anomalies `SEQ_GAP` et `CHAIN_BROKEN`), `complete_offline_batch` (chaque numéro a un résultat final) ; lot `PROCESSING` depuis plus de 15 min passé `REJECTED` (`ABANDONED`) à l'ouverture du suivant ; borne `CL021` | Reprise d'un lot |
| S8 | `offline_snapshot` (en-tête) et `snapshot_signing_key` | En-tête complet stocké et contrôlé (version croissante, delta sur base connue, époque courante, clé centrale active) ; ajout seul ; une clé active par signataire | §9.4 |
| S9 | `offline_snapshot_rows` (vue) | Une ligne par rattachement ouvert (un seul par bracelet, ADR-304) ; `last_counter`, statut du portefeuille, mot de passe chiffré | §9.4 |
| S10 | `offline_policy_history`, `device_config_served` | Version de politique et historique automatiques ; `record_config_served` (`config_id` stable), `policy_in_force` | §9.5, contrôle « plafonds en vigueur » |
| S11 | `effective_offline_policy` | Terminal sans événement : une politique, hors ligne interdit (testé) | §9.3 |
| S24 | `kyc_verification` | Ajout seul (seule la révocation, avec auteur et motif) ; 4 derniers caractères seulement ; `customer_kyc_level`, `wallet_kyc_level` calculés (ADR-54), utilisés par `check_wallet_limits` | §6.3 |
| S25 | `ledger_seal` | `seal_ledger`, `verify_ledger_seals`, `ledger_seal_genesis`, vue `ledgers_to_seal` ; ajout seul, `external_ref` renseignée une fois ; le grand livre de l'app est scellé comme les autres | §13.7 |
| — | Statut de l'événement (schéma, section 19) | `event_status_transition`, `event_status_history`, `set_event_status`, `ledger_unsettled`, `lock_settled_ledger` (ADR-51, ADR-71) ; contrôles de clôture à compléter (S31) | §12.1 |
| — | Passages et marge de recharge | `register_tap` (renvoie `tap_id`), `consume_tap`, `wallet_topup_headroom` | §7.6, §6.3 |
| — | `approval_request` (schéma, section 18h) | Demandes d'approbation du back-office (ADR-74) : action (liste fermée), objet visé, paramètres figés, auteur, expiration 24 h, statut (`PENDING`, `APPROVED`, `REJECTED`, `EXPIRED`, `EXECUTED`, `FAILED`), valideur ≠ auteur, transaction exécutée ou raison de l'échec ; `decide_approval_request` ; garde ; `CL023`. Liste des actions à mettre à jour (S34) | §3.4 |
| — | `payout`, `external_statement_line`, `anomaly`, `media_batch`, `jurisdiction_profile` | Tables du schéma de référence ; `payout` et `anomaly` sont étendues par S33 et S34 | §11, §12 |

### 14.2 Déjà dans les migrations du dépôt

| # | Élément (migration) | Contenu au commit `4ea39d7` | Changement exigé par la 2.0 |
|---|---|---|---|
| S1 | `app_user`, `role_assignment` (`0003`) | Personnes, rôles et portées (§3.2) | `SUPERVISOR` et `CASHIER` en portée `EVENT` seulement ; pas de cumul des deux sur un même événement ; l'`OPERATOR_ADMIN` n'attribue plus ces rôles, mais attribue `PERSONALIZER` (ADR-291 Q1, ADR-305) |
| S2 | `vendor`, sessions de vendeur (`0031`) | Vendeur, empreinte du PIN, session ouverte en ligne | Code d'activation et PIN choisi (`vendor_pin_mode`), changement de PIN, blocage et déblocage (ADR-277, ADR-279) |
| S3 | `audit_log` (`0004`) | Ajout seul | — |
| S5 | `device_enrollment_code`, `device_refresh_token` (`0022`) | Code d'enrôlement et jeton de rafraîchissement | Code de 8 caractères, créé par l'`ORGANIZER_ADMIN` seul ; limites d'échecs (ADR-285) |
| S14 | `psp_topup`, `psp_event` (`0038`) | Recharge PSP en attente et webhook brut | Achat vers le portefeuille de l'app, ou directement vers un bracelet rattaché (`media_id`, achat direct, ADR-306) ; montant demandé, surcoût ou frais de service selon `customer_fee_mode` ; plafond contrôlé à la demande ; passage `EXPIRED` → `SUCCEEDED` permis pour un paiement confirmé en retard (ADR-302, ADR-305) |
| S16 | `refund_request` (`0081`) | Demandes de remboursement | **À retirer** (§14.4) |
| S17 | `customer_identity`, `otp_challenge` (`0080`) | Compte par numéro vérifié, défi à usage unique | Code PIN de paiement (S35) ; un compte par prestataire (ADR-244, ADR-245) |
| S18 | `catalog_category`, `catalog_item`, `sale_line` (`0032`) | Catalogue et lignes de vente | Libellé français obligatoire, traductions facultatives (ADR-274) |
| S19 | `claim_code`, `media_claim`, `claim_attempt`, colonnes de `media` (`0010`) | Codes imprimés, demandes de rattachement, essais | Compte rattaché avant activation (S30) ; le code imprimé ne fait plus que rattacher (ADR-304) |
| S20 | `cash_session` (`0036`) | Session de caisse, comptage, fermeture | Déclaration par moyen « Autre » ; fermeture par un `SUPERVISOR` qui n'a pas compté ; `CASH_CLOSE` vers `A-DETENTEUR-<détenteur>` (ADR-286, ADR-293, ADR-302) |
| S21 | `api_idempotency` (`0002`) | Magasin d'idempotence | — |
| S22 | `account_mapping` (`0088`) | Correspondance comptable | Entrées pour le grand livre de l'app et les nouveaux types (§12.3) |
| S26 | `psp_configuration` (`0037`) | Configurations PSP rattachées à l'organisateur, titulaire = détenteur des fonds, une par défaut | Configurations du **prestataire**, titulaire le prestataire ; plus de configuration par défaut (`is_default` retiré) ; activation et suspension à deux (ADR-300, ADR-303) |
| — | `tag_key_job` (`0012`), `approval_token_use` (`0033`) | Travaux de clé ; jetons d'approbation déjà utilisés | — |

### 14.3 À ajouter par migration

| # | Élément | Contenu minimal | Utilisé par |
|---|---|---|---|
| S26b | `app_psp_selection` (remplace `event_psp_selection`) | Par prestataire, devise et moyen : configuration S26 retenue (appartenant au prestataire, `ACTIVE`, contrôlé en base) et `customer_fee_mode` (`SURCHARGE` par défaut, `SERVICE_FEE`). Sans ligne : moyen non proposé (`PSP_NOT_CONFIGURED`), jamais de repli. Changement à deux (`APP_PSP_SELECTION`), valable pour les achats suivants (ADR-303, ADR-305) | §11.1 |
| S27 | Grand livre et portefeuille de l'app | `ledger.scope_type` accepte `APP` (portée : le prestataire ; unique par prestataire et devise ; titulaire de l'argent le prestataire ; émetteur provisoirement le prestataire, à confirmer par le juriste) ; `wallet.kind` (`MEDIA`, `APP`) ; un portefeuille `APP` par client, prestataire et devise (unique), avec un seul compte `APP_WALLET` ; comptes du grand livre de l'app (§5.2) créés à sa création (ADR-302) | §5.1, §6.6 |
| S28 | Transactions liées et nouveaux types | `journal_transaction.link_id` ; types `APP_SPEND`, `APP_PURCHASE`, `APP_LOAD`, `LIAISON_SETTLEMENT`, `TOPUP_OTHER`, `HOLDER_COMPENSATION`, `HOLDER_COMPENSATION_CONFIRMED` ajoutés à la liste fermée ; `post_linked_pair` (deux transactions dans la même transaction SQL, une annulation annule la paire) ; vue `liaison_drift` ; comptes `A-LIAISON-APP`, `L-LIAISON-<événement>` (froid), `A-AUTRE-<moyen>`, `A-DETENTEUR-<titulaire>`, `A-COMP-TRANSIT`, et leur grand livre (§5.2) ; `CL066` à `CL068` (ADR-298, ADR-302, ADR-305) | §5.2 à §5.4 |
| S29 | Détenteurs et compensation | Vue `holder_position` ; compensation en deux temps (`HOLDER_COMPENSATION`, confirmation, annulation en cas d'échec) ; contrôles de `set_event_status` vers `CLOSED` : `A-LIAISON-APP`, `A-COMP-TRANSIT` et chaque position de détenteur à zéro (ADR-294, ADR-298, ADR-305) | §11.5, §12.1 |
| S30 | Activation et caution | `media.claimed_customer_id` (compte rattaché avant activation) ; `activate_media` appelée au guichet pour un lot à crédits offerts ou à caution de mode D, sinon par le premier crédit payé, dans la même transaction ; frais d'activation et caution de mode C pris sur ce crédit, refus `CL068` s'il ne les couvre pas ; `media.deposit_status` sans `DUE` ; `event.deposit_policy` (`REFUNDABLE`, `NONE`, `NON_REFUNDABLE`, modifiable en `DRAFT` seulement) et ses contrôles avec la caution du lot (ADR-302, ADR-304, ADR-305) | §7.8, §7.9 |
| S31 | Fin de l'événement | Au passage en `SETTLING`, dans `set_event_status` : retrait (`RETIRED`) de tout bracelet encore rattaché à l'événement, après la casse ; `BREAKAGE` d'une restitution accepté en `CLOSING` et `RECONCILING` ; `LIAISON_SETTLEMENT` accepté au seul début du règlement (ADR-305) | §12.1 |
| S32 | Arrêté mensuel du grand livre de l'app | `app_ledger_period` (grand livre, mois, statut, transactions de redevance et de versement), unique par grand livre et par mois, idempotent ; versement du prestataire à lui-même confirmé par le système (ADR-305) | §6.6 |
| S33 | Versements programmés | `payout` étendu : date prévue, statuts (préparé, bloqué avec motif, contesté, à payer, `CONFIRMED`, `FAILED`), valideur, confirmateurs, préparation sans auteur humain ; calendrier par pays et jours fermés du prestataire ; réglages `payout_delay`, `payout_day_type`, `payout_confirmation_mode`, `upward_dispute_mode`, `internal_payout_destination` (ADR-295 à 297) | §11.4 |
| S34 | Listes fermées | `approval_request.action` : ajouter `APP_PSP_SELECTION`, `EVENT_SETTLE`, `EVENT_CLOSE`, `OFFLINE_LIMITS_CHANGE` ; retirer `EVENT_PSP_SELECTION`, `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK`, `CASH_DEPOSIT`. `anomaly.kind` : ajouter `APP_TOPUP_OVER_LIMIT`, `APP_DIRECT_LATE_PAYMENT` (ADR-306) ; retirer `LATE_CHARGEBACK`, `KIOSK_RATE_LIMIT`, `CASH_TOPUP_OVER_LIMIT`, `PSP_TOPUP_OVER_LIMIT` et les anomalies d'espèces dues (ADR-302, ADR-304, ADR-305) | §3.4, §12.2 |
| S35 | Festivalier | Code PIN de paiement (empreinte argon2id, essais, blocages) ; boîte d'envoi des quatre messages, alimentée dans la transaction métier (ADR-245, ADR-246, ADR-302) | §8.5 |
| S36 | Personnel et messagerie | Code d'activation des caissiers (empreinte, usage unique, 72 h, 5 essais) ; compte d'envoi des e-mails du prestataire (référence dans Secrets Manager) ; mode SMS (ADR-286 à 288) | §3.3 |
| S37 | Achats « Autre » | Détail du moyen, preuve (photo chiffrée, effacée 90 jours après le rapprochement, ou quatre derniers caractères de la référence), jeton d'approbation au-delà du seuil ; rapprochement achat par achat (ADR-293, ADR-298) | §8.5, §11.3 |
| S38 | Rappels de clôture | `event_reminder` : événement, étape attendue, nombre de rappels, dernier envoi, escalade au prestataire (ADR-305) ; canal de chaque envoi : e-mail et notification du back-office (ADR-306) | §12.1 |
| S39 | Usages de l'app et défauts par pays | `jurisdiction_profile` : `app_modes_allowed`, `default_payout_delay`, `default_payout_day_type` ; réglages `customer_app_mode` (prestataire), `app_load_allowed`, `app_qr_allowed` (événement) ; compte `L-APP-A-REMBOURSER` (purpose `APP_TO_REFUND`) ; refus `APP_USE_NOT_ALLOWED` (ADR-306) | §4.2, §6.7, §11.4 |

### 14.4 À retirer par migration

| Retrait | Remplacé par | Source |
|---|---|---|
| `refund_request` (S16), ses canaux, sa liaison aux versements ; types `WALLET_REFUND`, `BREAKAGE_REVERSAL` ; statut d'événement `REFUND_WINDOW` ; `late_claims_until`, `check_late_claim` | Plus de remboursement ; casse définitive (§12.1) | ADR-302 |
| `refund_cash_due`, compte `L-ESP-A-RENDRE`, anomalies et gardes d'espèces dues (migration `0082` comprise) | Refus au plafond (§6.3) | ADR-302, ADR-304 |
| Type `CASH_DEPOSIT` | `A-DETENTEUR-<détenteur>` à la fermeture de caisse | ADR-302 |
| `event.activation_modes`, `event.identity_mode` | Activation de §7.8 ; anonymat toujours permis | ADR-304, ADR-305 |
| `wallet_scope` et `ledger.scope_type = ORGANIZER` | Un grand livre par événement ; portefeuille de l'app | ADR-302, ADR-305 |
| `contract.chargeback_bearer`, `contract.operator_fee_basis` | Contestations au prestataire ; assiette brute | ADR-302, ADR-305 |
| `media_batch.reuse_policy = PERSONAL` | `SINGLE_USE`, `POOL` | ADR-304 |
| `media.deposit_status = DUE` | Premier crédit couvrant frais et caution | ADR-305 |
| `attach_wallet`, `media_wallet` ; index `media_assignment_one_open (media_id, currency)` | Un rattachement ouvert par bracelet : index unique sur `media_id` | ADR-304 |
| `event_psp_selection`, `psp_configuration.is_default` | `app_psp_selection` (S26b) | ADR-300, ADR-303 |
| `allow_negative` forcé des comptes de casse dans le déclencheur de création des comptes | Casse sans négatif | ADR-302 |
| Nom `event.cash_refund_single_max` (et `_cap`) | `deposit_cash_return_single_max` : il ne porte que sur la caution rendue en espèces | ADR-305 |
| Réglage `app_wallet_enabled` | `customer_app_mode` et `app_modes_allowed` du pays (S39) | ADR-306 |

Le mode `SELF_TOPUP_KIOSK` n'a jamais été ajouté au schéma du dépôt (`device.app_mode`) : rien à retirer, et il NE DOIT PAS être ajouté.

### 14.5 V2 : à garder désactivé ou à ne pas implémenter

- **Passerelle locale** (ADR-304) : S12 (`debit_authority_handover`, colonnes de `edge_gateway`, fonctions de bascule), S13 (`edge_sync_registry`), clés de site et source `EDGE_SYNC` restent dans le schéma, désactivés. Une migration DOIT refuser toute inscription de passerelle en V1 (garde sur `edge_gateway`), avec un test ; l'autorité de débit reste `CENTRAL`.
- **Caisses tierces** (ADR-43) : S15 (`payment_intent`, `webhook_endpoint`, `webhook_delivery`) n'est pas créé en V1.

S23 : retiré (numéro non réutilisé).

## 15. Exigences non fonctionnelles

| Sujet | Exigence |
|---|---|
| Charge | Cible V1 (ADR-45) : 200 terminaux par événement, 50 ventes par seconde sur l'ensemble du site, 20 par seconde sur un même stand. Le test de charge DOIT démontrer **deux fois** cette cible (400 terminaux, 100 ventes par seconde sur le site, 40 sur un stand) pendant 30 minutes, sans interblocage, sans écart dans `balance_drift` ni `liaison_drift`, en respectant les objectifs de latence « serveur seul » ci-dessous. Une part des ventes DOIT passer par QR depuis l'app (transactions liées) |
| Latence (ADR-60) | Paiement en ligne, du bracelet présenté au succès affiché, découpé en trois tranches. **De bout en bout** : p95 ≤ 1,2 s, p99 ≤ 2 s. **NFC** (lecture, séquence de paiement) : p95 ≤ 300 ms (niveau « recommandé » d'ADR-39). **Réseau + serveur** (un seul aller-retour, `POST /payments` avec la lecture intégrée, jusqu'à la réponse reçue par le terminal) : p95 ≤ 800 ms, p99 ≤ 1,5 s. **Serveur seul** (de la réception de la requête par l'API à l'envoi de la réponse) : p95 ≤ 200 ms, p99 ≤ 500 ms, y compris pendant le test de charge. Le parcours nominal en ligne DOIT être un seul aller-retour pour le paiement lui-même. Il n'exige pas de snapshot : un terminal sans droit au hors ligne (§7.6, étape 2) obtient d'abord `PWD` et `PACK` par `POST /media/auth-keys`, appel qui n'entre pas dans la tranche « réseau + serveur ». Le chiffre de bout en bout est à confirmer par la mesure de latence réseau depuis Dakar (OP-N11) ; au-delà de 3 s sans réponse, le terminal bascule hors ligne (§9.8) |
| Lecture NFC | Deux niveaux par modèle de téléphone, mesurés par le banc (ADR-39). « Recommandé » : 95 % des lectures en 300 ms ou moins et au plus 2 % d'échecs au premier essai. « Toléré » : 500 ms et 5 %. Le back-office DOIT tenir la liste des modèles avec leur niveau et signaler à l'organisateur un terminal enrôlé dont le modèle est « toléré » ou non testé |
| Disponibilité | L'API centrale DEVRAIT viser 99,9 % pendant les événements `LIVE`. Pendant une coupure, les stands vendent hors ligne dans leurs limites ; le guichet, les paiements par QR et l'app s'arrêtent (passerelle en V2, ADR-304) |
| Volumétrie | `posting` DEVRAIT être partitionné par grand livre ou par mois au-delà de quelques millions de lignes ; le grand livre de l'app, qui ne se clôt jamais, est le premier concerné |
| Langues | Back-office en français et en anglais ; apps terminal et festivalier en français, anglais, espagnol, italien et portugais (ADR-249, ADR-276) |
| Observabilité | Journaux structurés avec `X-Request-Id`, métriques (latence, erreurs, taille des files hors ligne), alertes des contrôles §12.2 et des rappels de clôture (§12.1) |
| Sauvegardes | Sauvegardes chiffrées, copiées dans une seconde région, restauration testée |

## 16. Critères d'acceptation

La V1 est acceptée quand :

1. Toutes les suites pgTAP passent en CI sous PostgreSQL 17 : suite de référence et suites du dépôt, alignées sur la 2.0 (§0.3), et tests des migrations de §14.3 à §14.5.
2. Les 19 cas du moteur (§5.5) passent en tests unitaires TypeScript.
3. Le scénario de référence, refait pour les ADR-302 à 305 (§5.8 : grand livre de l'app et liaison, paiement et envoi depuis l'app, achat « Autre », deux détenteurs et compensation dont une échouée, casse et retrait des bracelets au règlement, arrêté mensuel de l'app), est rejoué par l'API avec exactement les soldes attendus ; un second rejeu ne crée rien.
4. Les apps Flutter et le serveur produisent et vérifient les vecteurs du format B, de la dérivation et du chiffrement.
5. Test de charge (§15) réussi, à deux fois la cible.
6. Test de coupure : 10 terminaux hors ligne pendant 30 minutes, puis synchronisation ; zéro doublon, anomalies ouvertes, `S-ATTENTE` = somme des dépassements ; le guichet refuse toute opération pendant la coupure.
7. Les tests minimaux de `sync_protocol.md` §13 passent, hors passerelle (V2) : rejeu de lots, panne au milieu d'un lot, horloges faussées, bracelet bloqué pendant un isolement.
8. Un utilisateur d'un prestataire ne peut lire ni modifier aucun objet d'un autre prestataire, par aucune route de l'API (test automatisé sur toutes les routes).
9. Les parcours de la 2.0 sont testés de bout en bout : activation au premier crédit, au guichet pour un lot préchargé et pour un lot à caution de mode D ; refus d'un premier crédit trop petit ; envoi depuis l'app vers un bracelet rattaché ; restitution après la fin des ventes ; clôture à deux avec les rappels ; aucune passerelle inscriptible.
10. Pour chaque valeur de `customer_app_mode`, seuls les usages de §6.7 aboutissent, et un événement qui ferme `app_load_allowed` ou `app_qr_allowed` les refuse ; avec `NONE`, aucun achat dans l'app, paiement par QR ni envoi n'aboutit ; un achat direct confirmé après la sortie de `LIVE` crédite `L-APP-A-REMBOURSER` et ouvre `APP_DIRECT_LATE_PAYMENT` (tests).

## 17. Valeurs par défaut

Deux tables : les valeurs **décidées** (une fiche ADR les fixe ; l'agent les code telles quelles, paramétrables quand c'est indiqué) et les valeurs **à confirmer** (défaut provisoire, à coder et à rendre paramétrable, sans le présenter comme validé).

### 17.1 Valeurs décidées

| Point | Valeur à implémenter | Paramètre |
|---|---|---|
| OP-B1 Paiements | Décidé (ADR-70, ADR-300, ADR-303) : configurations du prestataire, titulaire le prestataire ; Wave et Orange Money en direct ; carte par PayDunya ou Stripe en V1 ; moyens de l'app réglés par le prestataire. En attendant les accès de test : faux PSP | `psp_configuration` (S26), `app_psp_selection` (S26b), Secrets Manager |
| Frais des achats dans l'app | `SURCHARGE` par défaut ; `SERVICE_FEE` au choix du prestataire, par moyen (ADR-305) | `app_psp_selection.customer_fee_mode` |
| OP-B2 Envoi des codes à usage unique | Décidé (ADR-66) : WhatsApp puis SMS, deux fournisseurs SMS. Fournisseurs à choisir sur devis ; en attendant, port `OtpSender` avec chaîne de canaux et faux fournisseurs | Port `OtpSender` |
| Casse (partie d'OP-N3) | Décidé (ADR-302, remplace ADR-67) : casse au début du règlement, définitive, avec le retrait des bracelets (ADR-305) | — |
| OP-N6 Assiette des frais du prestataire | Décidé (ADR-68, ADR-302) : brut seulement ; réglage retiré (ADR-305) | — |
| OP-N7 MDM | Décidé (ADR-69) : pas de MDM ; téléphone personnel jamais hors ligne (`personal_phone`, §8.2) | — |
| Passerelle locale | Reportée en V2 (ADR-304) : aucune inscription en V1 | Garde sur `edge_gateway` (§14.5) |
| Caution rendue en espèces à une personne | 50 000 XOF (ADR-53, ADR-190), réglé par l'organisateur dans la limite fixée par le prestataire | `event.deposit_cash_return_single_max` (ex-`cash_refund_single_max`, §14.4) |
| Renvoi d'une lecture, validité d'un `tap_id` en ligne | 120 s, de 0 à 600 s (ADR-50) | `event.tap_replay_window_seconds` |
| Saut maximal de numéro de séquence | 10 000 (ADR-71) | `max_seq_jump()` (plateforme) |
| Lot hors ligne abandonné | 15 min en `PROCESSING` (ADR-71) | Schéma (`open_offline_batch`) |
| Taille d'une tranche (préchargement, cautions acquises) | 500 bracelets par appel (ADR-71) | Paramètre `p_limit` |
| Date limite de synchronisation | 72 h après la fin de l'événement, contrôlée au passage à `SETTLING` (ADR-73) | `event.sync_deadline_hours`, `event_sync_deadline` |
| OP-N9 Contestations carte | Dans le grand livre de l'app, supportées par le prestataire au-delà du solde (ADR-77, ADR-302) | `card_topup_daily_max_per_card`, `card_alert_cards_per_wallet` (prestataire) |
| Double validation par l'API | Jeton d'approbation sur place au guichet (5 min), demande puis approbation au back-office (24 h) (ADR-74) | `X-Approval-Token`, `approval_request` |
| Rappels de clôture | Une heure après `ends_at`, puis toutes les 6 h ; chaque jour quand l'étape suivante est possible ; escalade au prestataire après trois rappels ; par e-mail et notification du back-office (ADR-305, ADR-306) | Valeurs de plateforme |
| Arrêté du grand livre de l'app | Le premier jour de chaque mois (UTC), pour le mois écoulé (ADR-305) | Valeur de plateforme |
| Validation de la puce (décidée par ADR-39 ; en attente de l'action 1 de POINTS_OUVERTS §7) | Séquence de lecture du §7.6, compteur 2, jusqu'au résultat de la validation ; le code de lecture NFC attend ce résultat | Réglages de lecture par modèle de téléphone |

### 17.2 Valeurs à confirmer

| Point | Défaut provisoire | Paramètre | Qui confirme |
|---|---|---|---|
| Plafonds réglementaires (ADR-48) | Sénégal : 200 000 XOF par mois non identifié, 2 000 000 identifié ; pas de plafond de solde ; comptés par portefeuille (D4) | `jurisdiction_profile` | Juriste |
| Usages de l'app (ADR-302, ADR-306) | Sénégal : `NONE` seul tant que l'avis écrit manque ; le juriste dit quels modes ajouter (`MEDIA_TOPUP`, `MEDIA_TOPUP_QR`, `APP_WALLET`) | `jurisdiction_profile.app_modes_allowed` | Juriste |
| Émetteur des UV de l'app (D5) | Le prestataire, pour le grand livre de l'app | `ledger.issuer_id` (S27) | Juriste |
| OP-N3 Taxes, caution acquise, SYSCOHADA | TVA 18 % TTC sur frais et commissions ; caution acquise sans taxe ; correspondance SYSCOHADA indicative (§12.3) | `jurisdiction_profile.rules`, `account_mapping` | Expert-comptable |
| `payout_delay`, `payout_day_type` | 3 jours ouvrés au départ, par pays (ADR-295, ADR-306) | `jurisdiction_profile.default_payout_delay`, `default_payout_day_type` | Plateforme |
| OP-N11 Région | `eu-west-3` (Paris), provisoire (ADR-65) | Paramètre de déploiement, par prestataire | Mesure de latence et juriste |
| OP-N12 Conservation | 5 ans pour les écritures ; données personnelles anonymisées 13 mois après la dernière activité, sauf un compte de l'app dont le solde n'est pas nul (ADR-305) | `rules.retention_days` | Juriste |
| OP-N13 Signature des snapshots | ECDSA P-256 dans KMS, algorithme indiqué dans l'en-tête | `snapshot_signing_key.algorithm` | Agent (vérification technique) |

## Annexe A — Glossaire

| Terme | Sens |
|---|---|
| Pool | Réserve d'argent réel dans une devise, avec la liste des droits sur cet argent ; un grand livre |
| Prestataire | Opérateur cashless ; unité d'isolation des données (tenant) |
| Détenteur des fonds | Titulaire des comptes d'argent d'un événement |
| Émetteur | Partie qui doit les crédits aux festivaliers |
| Casse | UV d'un bracelet non consommées à la fin de l'événement, perdues et partagées selon le contrat (ADR-302) |
| Compte chaud | Compte à très fort volume, sans solde en cache ni verrou |
| Compte de contrepartie | Sous-compte de droit à solde normal débiteur (charges, versements reçus) |
| Snapshot | Liste signée des bracelets et soldes envoyée aux terminaux pour le hors ligne |
| Marge de recharge | Montant qu'une recharge peut encore créditer à un portefeuille sans dépasser le plafond de solde ni le plafond mensuel : `wallet_topup_headroom(portefeuille, date)` (§5.3, ADR-63) |
| Droit net | Somme de tous les comptes de droits d'une partie dans un grand livre (vue `party_position`) |
| Position soldée | Droit net nul pour une partie titulaire ; solde nul pour un compte sans titulaire. Condition de `CLOSED` (§12.1) |
| Passage (`tap_id`) | Lecture d'un bracelet enregistrée par `register_tap` ; sert à une seule écriture (`consume_tap`, §7.6) |
| Portefeuille de l'app | Portefeuille du compte du festivalier, par prestataire et par devise, sans date de fin ; paie chez tous les organisateurs du prestataire et recharge leurs bracelets (§6.6) |
| Liaison | Comptes `L-LIAISON-<événement>` (app) et `A-LIAISON-APP` (événement) qui relient les deux grands livres (G10) |
| Passerelle | Serveur local d'un site qui peut prendre l'autorité de débit pendant une coupure (V2, ADR-304) |
| Époque d'autorité | Entier incrémenté à chaque bascule de l'autorité de débit |
| `seq` | Numéro d'opération d'un terminal, unique et croissant |
| PSP | Prestataire de services de paiement (Wave, Orange Money, carte) |
| HT, TTC | Hors taxe, toutes taxes comprises |
| Activation | Passage d'un bracelet à `ACTIVE`, avec création de son portefeuille : au premier crédit payé, ou au guichet pour un lot préchargé ou à caution de mode D (§7.8) |
| Mode de l'app | Ce que l'app festivalier peut faire chez un prestataire, selon son pays : rien, achat direct sur un bracelet, avec ou sans QR payé par le bracelet, ou portefeuille de l'app (`customer_app_mode`, §6.7, ADR-306) |
| Achat direct | Achat d'UV dans l'app crédité tout de suite sur un bracelet rattaché, sans solde dans l'app (§6.7) |
| Premier crédit payé | Premier `TOPUP_CASH`, `TOPUP_OTHER` ou `APP_LOAD` d'un rattachement ; il paie les frais d'activation et une caution de mode C (§7.8) |
| Arrêté mensuel | Calcul mensuel de la redevance et versement du prestataire à lui-même dans le grand livre de l'app (§6.6) |
