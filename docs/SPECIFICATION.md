# Spécification normative — système cashless multi-tenant (V1)

| | |
|---|---|
| Statut | Normatif. Ce document dit ce que l'agent DOIT implémenter. Il ne contient ni historique ni justification : les raisons sont dans `DECISIONS_ADR.md`, les questions non tranchées dans `POINTS_OUVERTS.md`. |
| Version | 1.12 — 30 décembre 2026 |
| Langue du code | Identifiants, tables, types et codes d'erreur en anglais ; textes d'interface en cinq langues (§15). |

**Journal des modifications.**

| Version | Date | Changements |
|---|---|---|
| 1.0 | Septembre 2026 | Première version normative : grand livre, bracelets, hors ligne, passerelle, API. |
| 1.1 | 30 septembre 2026 | Corrections de la revue de cohérence n° 1. Décisions du 1er et du 2 octobre intégrées ensuite sous le même numéro (ADR-49 à ADR-70 : clôture, remboursements, passerelle, PSP, codes à usage unique, casse réversible). |
| 1.2 | 2 octobre 2026 | Corrections de la revue de cohérence n° 2 (`REVUE_COHERENCE_2.md`, ADR-71) : clôture par partie (§12.1), comptes de casse en négatif permis (§5.2), `consume_tap` et `SIGNATURE_MISSING` (§7.6), rendu des espèces dues (`refund_cash_due`, §8.5), caution qui suit le bracelet remplacé (§7.8), borne des numéros de séquence (§9.5), codes `CL020` à `CL022` (§5.7), scellement étendu (§13.7), §17 en deux tables. Questions Q1 à Q6 en attente (`POINTS_OUVERTS.md` §9). |
| 1.2 | 2 octobre 2026 (suite) | Q1 à Q6 tranchées (ADR-72 à ADR-77). Contestations carte (ADR-77, §11.1, §12.1). Remboursement vers un autre numéro (ADR-76, §8.5). Bornes des réclamations tardives en base (ADR-75, `CL024`). Double validation par l'API (ADR-74) : jeton d'approbation sur place au guichet, demande puis approbation au back-office (§3.2), table `approval_request` (§14.1), code `CL023` (§5.7) ; `approved_by` du corps ignoré. |
| 1.2 | 2 décembre 2026 (mission B) | Plus aucun remboursement de solde (ADR-302, ADR-307, ADR-309) : casse définitive, guichet de retour sans remboursement ni espèces dues, cycle `… SETTLING → CLOSED` sans fenêtre de remboursement, recharge au guichet refusée au plafond (§3.2, §4.2, §5, §6.3, §6.5, §7.9, §8.5, §11.4, §12.1, §12.2, §14.3). Passages des missions 9a, 9b (partie tardive) et 9c retirés. |
| 1.2 | 2 décembre 2026 (mission A) | Passerelle locale reportée en V2 (ADR-304, ADR-307, ADR-308) : V1 sans passerelle, autorité toujours au central (§1.2, §1.3, §9), hors ligne des stands limité aux ventes et annulations, recharge en espèces hors ligne non permise (§6, §9.2), §9.7 marqué V2, garde `CL070` (§14.1). Seuls les passages de la passerelle et du hors ligne de `SPECIFICATION-2.0-CIBLE.md` sont reportés. |
| 1.2 | 13 décembre 2026 (mission E) | « Qui gère qui », connexion du personnel et jeton d'approbation (§3.2 à §3.4, reportés de `SPECIFICATION-2.0-CIBLE.md`) : l'`OPERATOR_ADMIN` perd `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN`, la création de commerçants et de vendeurs ; `SUPERVISOR` et `CASHIER` en portée `EVENT` seule ; session du caissier liée au terminal, PIN dans un royaume dédié, jeton d'approbation lié à l'action (ADR-358 à ADR-370). |
| 1.2 | 18 décembre 2026 (audit, D-001) | Règle de priorité (§0.3) : un ADR « Acceptée » postérieur au schéma prime sur lui ; rang du PRD et des ADR « Proposée » écrits (ADR-394). |
| 1.3 | 21 décembre 2026 (phase 3 de l'audit) | Décisions D-001 à D-046 reportées dans tout le document. Principaux changements : modèle de fonds et création du grand livre (§4.4), actions à deux personnes (§3.4), casse et remise à zéro annuelle (§12.1), caution (§7.9), conservation (§13.5), exigences chiffrées (§15), critères d'acceptation (§16), glossaire (annexe A). Les règles décidées et pas encore codées portent la mention « à coder ». ADR-397 à ADR-408. |
| 1.4 | 21 décembre 2026 (décision du porteur) | Règle de priorité (§0.3) : ce document passe au premier rang, au-dessus des tests, du schéma et du contrat (ADR-411, R1 d'ADR-305). Mission RS : restes de C, D, F et G de la SPEC 2.0, avant MU (ADR-412). |
| 1.4 | 21 décembre 2026 (suite, mission RS) | 1.4 (suite) : règles de la mission RS (C, D, F, G), écrites avant le code (ADR-351, ADR-352, ADR-411, ADR-412, ADR-413). Guichet « Autre » : `createDeskTopup`, `TOPUP_OTHER`, comptes `A-AUTRE-<moyen>`, seuils de preuve et de superviseur, photo chiffrée, déclaration et fermeture par moyen, dette du guichet, perte à deux (§3.4, §4.2, §5.2, §5.3, §5.7, §8.1, §8.5, §11.2, §11.3, §13.2). Caution et casse : `confirmed_breakage` vérifié par le serveur, mode C jamais rendu, caution figée après la publication (§7.9). Versement unique préparé par le système, validé par une personne de la plateforme, résultat à deux, jours fermés du partenaire, redevance liée (§3.2, §3.4, §4.3, §11.4). Rappels de clôture, alertes du tableau de bord, limites d'enrôlement (§4.2, §8.2, §12.1, §12.2, §17.1). |
| 1.5 | 25 décembre 2026 (mission MU) | Modèle d'argent unique : l'ancien modèle et ses cas sont retirés (§3.2, §3.4, §4.4, §5.4, §11.4, §12.1, annexe A ; ADR-407, ADR-428). Virement d'un PSP vers la banque, à deux personnes de la plateforme (§3.4, §5.4, §5.8, §11.3 ; ADR-429, ADR-430). Résultat à deux personnes pour tout versement (ADR-397) ; justificatif d'un versement refait (ADR-431). Schéma consolidé (§0.2, §0.3, §14 ; ADR-400). |
| 1.6 | 26 décembre 2026 (mission AL) | Alignement du code et de ce document (ADR-411). Textes corrigés là où le code est juste (§4.2, §5.2, §5.3, §5.4, §8.1, §8.2, §10.2, §12.1, §12.2, §14.3, §15). Décisions du porteur (codées depuis par la mission AL) : écritures manuelles bornées (§3.4, §5.3, §9.6, §12.1 ; ADR-433), compte SMS du partenaire (§3.2 ; ADR-434), contenu des notifications refusées (§11.1, §13.5 ; ADR-435), coupure des transactions longues (§13.7 ; ADR-436), casse destinée au partenaire (§4.2 ; ADR-438), destruction des clés et vues (§7.7, §13.1 ; ADR-439). Pas de guichet de recharge sur iOS (§8 ; ADR-437). |
| 1.7 | 29 décembre 2026 (mission AL, clôture) | Marques des règles restant à coder par AL retirées. Ajouts décidés par le porteur en cours de mission : annulations en liste fermée (§5.1 G4, §5.3, §5.4 ; ADR-447), blocage d'un vendeur après des ouvertures simultanées (§3 ; antérieur, gardé), taxe et hors taxe du relevé par article (ADR-445), lecture de `cashless_edge` retirée (§13.1). |
| 1.8 | 29 décembre 2026 (décisions du porteur des 21 et 22/12/2026) | Reprise des règles de l'audit : trois environnements dont une recette (ADR-451, remplace ADR-406), accessibilité (ADR-452), droits des personnes par l'API (ADR-453, remplace ADR-404), libellés du catalogue en cinq langues (ADR-454, remplace ADR-274), règles de journaux, conservation, sessions, migrations, versions et disponibilité (ADR-455). Nouvelle section 18 : règles de produit du 22/12/2026, à coder (ADR-456 à 473). Les règles en vigueur de §3 à §17 ne changent pas tant que la mission porteuse n'a pas réécrit leur section. |
| 1.9 | 29 décembre 2026 (vocabulaire, ADR-474) | « Prestataire » devient « partenaire » (rôle `OPERATOR`). Aucune règle ne change ; les identifiants techniques et « prestataire de paiement » restent. |
| 1.10 | 29 décembre 2026 (mission RE, écrit avant le code) | Correction et annulation d'une recharge en espèces, à deux personnes (§3.2, §3.4, §5.3, §5.4, §5.6, §6.3, §8.5, §11.2, §12.3, §13.5, §18.3, §18.5 ; ADR-471, ADR-475), notification et alerte dans l'application (§13.5 ; ADR-476). |
| 1.11 | 30 décembre 2026 (mission PE, écrit avant le code) | Pertes « Autre » : jamais avant que les autres achats d'une caisse en manque aient une issue, demande groupée, annulation à deux quand l'argent arrive (§3.4, §5.3, §5.4, §8.5, §11.3, §12.1, §13.5 ; ADR-427, ADR-477). |
| 1.12 | 30 décembre 2026 (décisions du porteur avant la mission VQ) | Versement quotidien : ordre de paiement, choix du mode avant `LIVE`, jours fermés, versement final validé par une personne (§18.5 ; ADR-479). À coder. |

## 0. Comment utiliser ce document

### 0.1 Mots normatifs

| Mot | Sens |
|---|---|
| **DOIT** / **NE DOIT PAS** | Exigence absolue. Un écart est un défaut. |
| **DEVRAIT** / **NE DEVRAIT PAS** | Recommandation forte. S'en écarter exige une raison écrite dans le code ou la PR. |
| **PEUT** | Facultatif. |

### 0.2 Fichiers livrés avec ce document

L'agent DOIT traiter les fichiers normatifs comme faisant partie de la spécification. Ils sont exécutables ou vérifiables automatiquement. Le kit `kit_agent_cashless.zip` les range à leur place dans le monorepo (§2.1).

| Fichier | Emplacement dans le kit | Rôle | Statut |
|---|---|---|---|
| `schema_grand_livre_cashless.sql` | `packages/ledger-sql/` | Schéma PostgreSQL de référence : tables, contraintes, déclencheurs, fonctions, vues, RLS | **Historique**, plus normatif (ADR-400) : point de départ des migrations. Le schéma réel est le résultat de toutes les migrations ; toute évolution passe par une migration et garde les tests verts |
| `schema_consolide.sql` | `packages/ledger-sql/` | Schéma réel complet d'une base neuve, droits compris, produit depuis les migrations (`npm run check:schema -w @cashless/ledger-sql -- --write`) | Lecture seule (ADR-400). La CI échoue s'il est périmé ; en cas d'écart, les migrations font foi |
| `roles.sql` | `packages/ledger-sql/` | Rôle applicatif `cashless_app` : droits (écriture du grand livre et des registres seulement par les fonctions, colonnes protégées), durées de transaction | Normatif. Exécuté après le schéma, en CI comme en production |
| `tests_grand_livre_cashless.sql` | `packages/ledger-sql/` | Assertions pgTAP sur les règles du schéma | Normatif. DOIT passer en CI à chaque commit |
| `scenario_reference.json` | `packages/ledger-sql/` | Scénario de bout en bout : soldes attendus en fin de festival et en fin de clôture, puis passage de l'événement en `CLOSED` et du grand livre en `LOCKED` | Normatif. **Source** du scénario |
| `scenario_reference_test.sql` | `packages/ledger-sql/` | Rejeu pgTAP du scénario (jusqu'à la clôture et au verrouillage), généré depuis le JSON | Normatif. DOIT passer en CI |
| `gen_tests.py`, `gen_golden.py` | `packages/ledger-sql/` | Générateurs des deux suites pgTAP | Modifier le générateur (ou le JSON), jamais le fichier généré |
| `moteur_ecritures_reference.py` | `packages/ledger-sql/` | Calculs de référence : arrondis, frais, taxes, partages | Normatif. Les mêmes cas DOIVENT exister en tests TypeScript |
| `openapi.yaml` | `packages/contracts/` | Contrat de l'API (OpenAPI 3.1 ; opérations V2 et webhooks sortants V2 marqués `x-release: V2`) | Normatif. Source des types partagés |
| `sync_protocol.md` | `docs/` | Protocole hors ligne, lots, passerelle locale, bascule d'autorité | Normatif |
| `vecteurs_test_bracelet.py` | `packages/tag-format/` | Vecteurs du format de bracelet, de la dérivation et du chiffrement | Normatif. Les implémentations TypeScript et Dart DOIVENT les reproduire |
| `ledger-tests.yml` | `.github/workflows/` | CI : charge le schéma et lance `pg_prove` sur les deux suites | Outil |
| `nfc-bench/` | `tools/` | Banc de mesure NFC (Kotlin, Flutter) et protocole de test terrain | Prototype, non testé sur appareil |
| `modele_comptable_cashless.xlsx` | `reference/` | Tableur illustratif, sans lien avec le scénario | Non normatif |

Les nombres d'assertions, de transactions et de cas ne sont pas écrits ici : la sortie de la CI fait foi (audit, D-005).

**Suites de test normatives (ADR-455).** Sont normatifs les tests des fichiers marqués « Normatif » dans le tableau ci-dessus : les deux suites pgTAP, le rejeu du scénario de référence, les cas du moteur d'écritures en TypeScript, les vecteurs du format de bracelet, et le balayage de cloisonnement de toutes les routes (§16, critère 8). Un test qui n'est pas dans cette liste peut être modifié ou retiré avec une justification écrite dans la PR ; un test de la liste ne l'est jamais pour faire passer un changement : c'est le changement qui s'aligne (§0.3).

### 0.3 Règle de priorité en cas de contradiction

1. Ce document fait foi (ADR-411, R1 d'ADR-305).
2. Puis les tests exécutables (pgTAP, cas du moteur, vecteurs).
3. Puis le **schéma réel** (résultat des migrations de `packages/ledger-sql/migrations/`, lisible dans `schema_consolide.sql`, et non `schema_grand_livre_cashless.sql`, ADR-400), `openapi.yaml` et `sync_protocol.md`.
4. Puis `PRD.md`.

Un test, une migration ou un contrat qui contredit ce document est en défaut : il est aligné sur lui par une modification qui cite l'ADR de la règle et ADR-411. Une règle marquée « à coder » reste un écart connu jusqu'à la mission qui la porte. Un alignement qui affaiblit la sécurité reste soumis au porteur avant d'être codé.

**ADR et schéma (ADR-394).** Un ADR « Acceptée » postérieur au schéma prime sur lui : le schéma en retard est un défaut, corrigé par une migration qui cite l'ADR. Un ADR « Proposée » n'a aucun rang. Les ADR-243 à ADR-306 (SPEC 2.0) sont triés par l'ADR-408 : en vigueur, portés par une mission, ou abandonnés ; en cas de doute, ce document l'emporte.

L'agent qui constate une contradiction NE DOIT PAS choisir en silence. Il DOIT la signaler (issue ou commentaire de PR) et appliquer la règle ci-dessus en attendant.

### 0.4 Points non tranchés

Chaque point ouvert a un identifiant dans `POINTS_OUVERTS.md` :

- **OP-Bn** : bloque le code d'un module. L'agent DOIT coder l'interface (port) et un faux pour les tests, mais NE DOIT PAS coder l'adaptateur réel avant la décision.
- **OP-Nn** : ne bloque pas le code. L'agent DOIT coder la valeur par défaut indiquée et la rendre paramétrable.
- **Q1 à Q6 (revue 2)** : questions de `REVUE_COHERENCE_2.md` ; toutes sont tranchées (ADR-72 à ADR-77) (`POINTS_OUVERTS.md` §9). Là où ce document écrit « en attente de Qx (revue 2) », l'agent NE DOIT PAS choisir de règle : il code ce qui n'en dépend pas et signale le reste.

## 1. Périmètre de la V1

### 1.1 Ce que le système fait

Un système de paiement fermé (cashless) pour des événements (festivals, concerts) et des lieux (cinémas, hôtels, supermarchés). Un festivalier charge de l'argent sur un portefeuille, et paie avec un bracelet NFC ou un QR code. Ce qu'il ne dépense pas est perdu à la fin de l'événement (§6.5) ; seule une caution peut lui être rendue. Le système tient la comptabilité en partie double de chaque réserve d'argent, calcule les frais de chaque intervenant et prépare les versements.

### 1.2 Composants à livrer

| Composant | Technologie | Contenu |
|---|---|---|
| API centrale | TypeScript, NestJS | API publique, API des terminaux, moteur d'écritures, synchronisation, tâches planifiées de contrôle |
| Base de données | PostgreSQL 17 au minimum (AWS RDS ; ADR-55) | Schéma de référence et migrations |
| Gestion des clés | AWS KMS | Dérivation des mots de passe des bracelets, chiffrement enveloppe, signature des snapshots |
| Back-office web | React, Next.js | Interfaces plateforme, partenaire, organisateur, commerçant |
| App terminal | Flutter (Android, iOS) | Caisse à catalogue, TPE clavier, caisse de recharge |
| App festivalier | Flutter (Android, iOS) | Seule interface festivalier en V1 (pas de portail web) |
| Passerelle locale | **V2** (ADR-304) : code gardé dans le dépôt, désactivé (ADR-308). NestJS empaqueté en Docker | Même moteur d'écritures, base PostgreSQL locale |

### 1.3 Hors périmètre V1

- **Caisses tierces** (cinémas, hôtels, supermarchés équipés) : intentions de paiement, TPE associé (`PAIRED_TPE`), webhooks sortants et SDK de lecture sont reportés en V2 (ADR-43). Le contrat d'API correspondant reste dans `openapi.yaml`, marqué `x-release: V2`, et NE DOIT PAS être implémenté en V1.
- **Contrôle d'accès et billetterie.** Les bracelets servent exclusivement au paiement cashless : pas de bracelet-billet, pas de contrôle d'entrée, pas d'import de billets (ADR-41).
- Versements automatiques : en V1, le système calcule, exporte et enregistre ; le paiement est fait hors système par une personne (§11.4).
- Portail web festivalier.
- Paiement NFC sur iOS (QR uniquement).
- Puces anti-clonage cryptographiques (Ultralight AES, NTAG 424 DNA). Le champ de version du bracelet permet de les ajouter plus tard.
- Conversion de devises à l'intérieur d'un grand livre.
- **Passerelle locale** (§9.7) : reportée en V2 (ADR-304). Pendant une coupure d'Internet du site, les stands vendent hors ligne dans leurs limites (ventes et annulations) et le guichet s'arrête. Le code de la passerelle reste dans le dépôt, désactivé (§14.1, ADR-308).

## 2. Architecture et organisation du code

### 2.1 Monorepo

Le dépôt DOIT suivre cette arborescence :

```text
/apps/api              NestJS : API publique, API terminaux, moteur d'écritures, synchronisation, tâches
/apps/gateway          Passerelle locale (réutilise les modules de l'API) : V2, gardée désactivée (ADR-304)
/apps/back-office      Next.js : plateforme, partenaire, organisateur, commerçant
/apps/terminal         Flutter : caisse catalogue, TPE clavier, recharge (TPE associé : V2, ADR-43)
/apps/customer         Flutter : app festivalier
/packages/contracts    openapi.yaml et types générés (TypeScript, Dart)
/packages/ledger-sql   schéma, migrations, tests pgTAP et générateurs
/packages/shared-rules règles partagées entre l'API et les outils
/packages/tag-format   format B, CRC, dérivation, vecteurs de test (TypeScript et Dart)
/docs                  SPECIFICATION.md, DECISIONS_ADR.md, POINTS_OUVERTS.md, sync_protocol.md
/tools/nfc-bench       banc de mesure NFC (prototype)
/reference             tableur illustratif (non normatif)
/.github/workflows     CI
```

**Applications mobiles : non commencées (audit, D-040).** `/apps/terminal` et `/apps/customer` n'existent pas dans le dépôt. La V1 n'est donc pas complète, et c'est son premier chemin critique. Elles partiront du contrat d'API de la mission v3. Avant de les lancer, écrire où vit leur code, qui les tient, la version du contrat suivie et les règles à prouver à la recette (hors ligne, NFC, perte affichée au guichet).

**Règles partagées (ADR-455).** La base SQL est la source de vérité de l'argent. `/packages/shared-rules` porte en TypeScript les règles de dépense, de solde effectif et d'autorisation hors ligne que l'API et les outils réutilisent ; le terminal en a une version en Dart. Les trois implémentations (SQL, TypeScript, Dart) DOIVENT passer les mêmes vecteurs de test, rejoués dans chacun des trois langages ; une règle qui change met à jour les vecteurs d'abord. À coder (vecteurs communs).

Éléments V2 (ADR-43), qui NE DOIVENT PAS être créés en V1 : `/packages/nfc-sdk` (SDK de lecture pour les caisses tierces) et le mode TPE associé de `/apps/terminal`.

### 2.2 Règles d'architecture

1. **Point d'écriture unique.** Seule la fonction SQL `post_transaction` écrit dans `journal_transaction`, `posting` et `account_balance`. Le rôle applicatif NE DOIT PAS avoir `INSERT`, `UPDATE` ni `DELETE` sur ces trois tables. Il écrit les autres tables métier sous RLS.
2. **Fonctions métier en base.** Les opérations sur les supports, lots et cautions DOIVENT passer par les fonctions SQL du schéma (`activate_media`, `release_media`, `take_deposit`, etc.). Le code NestJS les appelle ; il ne réimplémente pas leurs règles.
3. **Isolation par partenaire.** Chaque transaction SQL de l'application DOIT commencer par `SELECT set_config('app.operator_id', '<uuid>', true)` (portée : la transaction), avec le partenaire de l'utilisateur ou du terminal authentifié. Un `SET` de session est interdit : avec un pool de connexions, il fuirait d'une requête à l'autre. La RLS est forcée sur les tables métier. Les tâches de niveau plateforme (création des partenaires, profils de législation) utilisent un rôle de base distinct, réservé à ces tables.
4. **Idempotence partout.** Toute opération qui écrit DOIT porter une clé d'idempotence (§10.2).
5. **Types partagés.** Les types TypeScript et Dart DOIVENT être générés depuis `openapi.yaml`, jamais écrits à la main.
6. **Région paramétrable.** La région AWS DOIT être un paramètre de déploiement, par partenaire. Les sauvegardes DOIVENT être copiées dans une seconde région. Région retenue à titre provisoire : **Paris (`eu-west-3`)** (ADR-65), sous réserve de la mesure de latence depuis Dakar et de l'avis du juriste ; la seconde région des sauvegardes reste à choisir. Le code NE DOIT PAS supposer une région particulière.
7. **Horodatage.** Toutes les dates sont stockées en `timestamptz` UTC. L'affichage utilise `event.timezone`.

### 2.3 Processus de l'API

Un seul code, plusieurs processus aux droits séparés : chacun a son rôle de base et ne reçoit que ses secrets. Commandes : `README.md`. **Un processus oublié au déploiement arrête sa fonction sans erreur visible.**

| Processus | Rôle | Base | Appelé par |
|---|---|---|---|
| API publique | Toutes les routes, sauf celles ci-dessous | `DATABASE_URL_APP`, `DATABASE_URL_PLATFORM` | Internet, par l'aiguillage |
| `tag-keys` | `POST /media/auth-keys` | `DATABASE_URL_TAGKEYS` | Internet, par l'aiguillage |
| `personalization` | Personnalisation des bracelets | `DATABASE_URL_PERSO` | Poste de personnalisation |
| `vendor-pin` | Vérification du PIN des vendeurs | `DATABASE_URL_PIN` | API publique seulement, écoute locale |
| `maintenance` | Purges, scellement, contrôles, alertes, rappels | `DATABASE_URL_MAINT` | Planifié |
| `psp-poller` | Interrogation des PSP | `DATABASE_URL_APP` | Planifié |
| `snapshot-content` | Contenu des snapshots | `DATABASE_URL_SNAPCONTENT` | Planifié |
| `snapshot-signer` | Signature des snapshots | `DATABASE_URL_SNAPSIGN` | Permanent |
| `tag-check` | Contrôle quotidien des mots de passe de bracelets | `DATABASE_URL_TAGCHECK` | Quotidien |
| `notifier` | Notifications | `DATABASE_URL_NOTIFIER` | Planifié |
| `key-admin` | Administration des clés | `DATABASE_URL_KEYADMIN` | Exploitant, à la main |
| `edge` | Passerelle | `DATABASE_URL_EDGE` | V2 ; refuse de démarrer en production |

L'aiguillage des requêtes vers le bon processus (OP-N45), les fréquences et le schéma de déploiement sont à écrire par la mission d'hébergement ; ils bloquent la production.

## 3. Acteurs, entités et droits

### 3.1 Hiérarchie

```mermaid
flowchart TD
  P[Plateforme] --> O1[Partenaire cashless<br/>tenant]
  P --> O2[Partenaire cashless<br/>tenant]
  O1 --> G1[Organisateur]
  G1 --> E1[Événement<br/>devise, configuration]
  G1 --> M1[Commerçant interne]
  G1 --> M2[Commerçant externe]
  E1 -.participation.-> M1
  E1 -.participation.-> M2
  M2 --> POS[Point de vente<br/>terminaux]
```

| Entité | Table | Rattachement | Rôle |
|---|---|---|---|
| Plateforme | `party` (`PLATFORM`) | Racine | Éditeur du logiciel ; **émetteur des UV** et titulaire de l'argent reçu en ligne et en banque (ADR-313) ; perçoit une redevance sur chaque partenaire |
| Partenaire | `party` (`OPERATOR`) | Plateforme | **Unité d'isolation (tenant).** Fournit bracelets et terminaux ; perçoit ses frais |
| Organisateur | `party` (`ORGANIZER`) | Partenaire | Perçoit commissions, droits de place, frais festivaliers, casse |
| Événement | `event` | Organisateur | Porte le pays (dont la devise se déduit, §4.1), la configuration, et le détenteur du guichet recopié du contrat (§4.4) |
| Tiers | `party` (`THIRD_PARTY`) | Partenaire | Établissement agréé ou compte cantonné, si le contrat le désigne détenteur du guichet (§4.4) |
| Commerçant | `party` (`MERCHANT`) | Organisateur (ADR-284, ADR-372) | Participe à des événements via `merchant_participation` (`INTERNAL` ou `EXTERNAL`) |
| Point de vente | `point_of_sale` | Participation | Porte les terminaux |
| Terminal | `device` | Partenaire, affecté à un événement et un point de vente | Encaisse |
| Festivalier | `party` (`CUSTOMER`), facultatif | Partenaire | Titulaire d'un ou plusieurs portefeuilles |
| Portefeuille | `wallet` | Grand livre | Droit du festivalier ; séparé du support |
| Support | `media` | Portefeuille (via `media_assignment`) | Bracelet NFC, carte ou QR ; simple identifiant, sans montant |

Chaque ligne métier DOIT porter `operator_id`. Les conditions d'un commerçant (commission, droit de place) sont portées par sa participation, jamais par le commerçant.

### 3.2 Rôles humains

Les personnes sont dans `app_user`, leurs rôles dans `role_assignment` (rôle, type de portée `PLATFORM`, `OPERATOR`, `ORGANIZER`, `EVENT` ou `MERCHANT`, objet de la portée, auteur, dates), sous RLS ; chaque attribution et chaque retrait est journalisé (`audit_log`). Le partenaire, le statut et les rôles d'une personne sont relus en base à chaque requête, jamais pris du jeton. Les vendeurs (`vendor`) et les festivaliers (`customer_identity`) ont leurs propres tables et ne passent pas par le serveur d'identité.

| Rôle | Portée | Peut |
|---|---|---|
| `PLATFORM_ADMIN` | Plateforme | Gérer les partenaires, les contrats plateforme–partenaire, la redevance, la supervision globale ; valider, bloquer et débloquer le versement unique préparé par le système, saisir et valider le résultat de tout versement, lire le justificatif du versement unique (§11.4, ADR-413) ; demander et valider, à deux, l'enregistrement d'un virement d'un PSP vers la banque (§11.3, ADR-429) ; écrire les profils de législation (ADR-81) ; configurer le serveur d'identité (ADR-289) et le choix du compte SMS (`sms_operator_choice`, ADR-288) |
| `OPERATOR_ADMIN` | Partenaire | Gérer ses organisateurs ; accepter ou refuser les événements que ses organisateurs publient (motif obligatoire au refus) ; définir, proposer et supprimer des contrats et des modèles de contrat ; ne crée aucun événement ; les index de clés, les plafonds maximaux ; lire les profils de législation ; lire ses versements, leur date et leur motif de blocage, et tenir ses jours fermés (modèle `PLATFORM`, §11.4 : il ne les prépare, valide, bloque ni règle plus) ; demander et valider, à deux personnes, le versement de la redevance (`PLATFORM`) et de la casse due au compte légal (`LEGAL`) (tableau ci-dessous, ADR-418) ; enregistrer le compte d'envoi des e-mails (ADR-287) et le mode SMS du partenaire (ADR-288, sous la condition d'ADR-434 ci-dessous). Ne crée ni code d'enrôlement (ADR-285), ni commerçant (ADR-284), ni vendeur (ADR-277), ni caissier (ADR-286), et n'attribue ni `SUPERVISOR`, ni `CASHIER`, ni `MERCHANT_ADMIN` (ADR-280) : `403 FORBIDDEN` (ADR-291, décision Q1 du 24/11/2026, `CHANGEMENTS_2.0.md` §12) |
| `ORGANIZER_ADMIN` | Organisateur | Créer et gérer ses événements, les publier ou retirer leur publication ; lire le contrat que le partenaire lui soumet pour un événement et l'accepter ou le refuser, sans en modifier les termes ; gérer ses commerçants (création, invitation du premier `MERCHANT_ADMIN` d'un commerçant externe, ADR-284), les catalogues, les terminaux et leurs codes d'enrôlement (seul à les créer, ADR-285), la politique hors ligne ; gérer les vendeurs d'un commerçant interne (ADR-277) ; créer, modifier, habiliter, réactiver et retirer les caissiers, et lui seul (ADR-286) ; donner le rôle `SUPERVISOR` sur ses événements (ADR-280) ; débloquer vendeurs et caissiers ; consulter les relevés ; aucun accès aux versements (§11.4). Voit la liste des corrections de recharge d'un événement (ADR-475). |
| `SUPERVISOR` | Événement (un ou plusieurs événements d'un même organisateur), jusqu'au passage en `CLOSED` ou un retrait plus tôt (ADR-280) | Sur tous les stands et guichets de son événement, jamais ailleurs. Valider sur place, par jeton d'approbation : annulation hors délai, caution rendue en espèces au-delà du plafond, achat « Autre » au-delà du plafond, sortie de liste noire, fermeture d'une session de caisse, déblocage d'un vendeur ou d'un caissier. Au back-office : lever un trou de séquence, importer le journal d'un terminal révoqué, sortir un bracelet de la liste noire (avec un second valideur), demander une annulation (`SALE_REVERSAL`, ADR-122), fermer une session de caisse (`closeCashSession`), consulter et débloquer vendeurs (`unlockVendor`, ADR-279) et caissiers (`unlockCashier`, ADR-286), prendre en charge les appels des stands (ADR-281). Ne gère ni vendeurs, ni caissiers, ni catalogues, ni commerçants, ni réglages, ni versements. Sur un terminal, il n'agit que par jeton d'approbation. Correction ou annulation d'une recharge en espèces (§11.2, ADR-475) : la valider sur place et voir au back-office la liste des corrections de son événement, par caissier et par superviseur. |
| `CASHIER` | Événement, jusqu'au passage en `CLOSED` (ADR-286) | Au guichet (`TOPUP_DESK`) : achats d'UV en espèces et en « Autre », cautions, restitutions, remplacements, identification d'un festivalier (KYC, §6.3), déclaration de perte (`reportMediaLost`, ADR-269), remise en stock d'un bracelet `POOL` (`reassignPoolMedia`, ADR-270). Compte du serveur d'identité sans accès au back-office. Une personne NE DOIT PAS être `CASHIER` et `SUPERVISOR` sur le même événement (contrainte en base, `409 CONFLICT_STATE`). Il corrige ou annule une recharge en espèces de sa session ouverte, avec la validation d'un superviseur (§11.2, ADR-475). |
| `MERCHANT_ADMIN` | Commerçant | Consulter ses ventes et relevés ; gérer ses vendeurs (création, habilitation par point de vente, réinitialisation, retrait, déblocage ; ADR-277, ADR-279) ; inviter d'autres administrateurs du commerçant (ADR-284) ; si l'organisateur l'autorise, gérer son catalogue ; régler `vendor_pin_mode` pour sa participation (ADR-277, ADR-291, décision Q2 du 24/11/2026) |
| `VENDOR` | Commerçant (fiche `vendor`, non attribuable par `grantRole`) | Encaisser sur un terminal de caisse ou TPE, dans une session ouverte en ligne par son PIN (§3.3) |
| `CUSTOMER` | Partenaire (`customer_identity`, non attribuable par `grantRole`) | App festivalier : portefeuille de l'app (achat d'UV, envoi vers un bracelet), soldes, historique, paiement QR, perte ; paiement et envoi confirmés par son code PIN (ADR-245, ADR-302) |
| `PERSONALIZER` | Partenaire | Poste de personnalisation des bracelets, et rien d'autre : seul à appeler `registerPersonalizedMedia` et `associateClaimCode` (ADR-85) |

**Compte SMS du partenaire (ADR-288, ADR-434 ; modifie ADR-336).** Fermé par défaut (`sms_operator_choice = PLATFORM_ONLY`) ; le `PLATFORM_ADMIN` l'ouvre (`OPERATOR_CHOICE`). L'`OPERATOR_ADMIN` de ce partenaire, reconnecté, saisit alors ses identifiants : scellés, jamais réaffichés ni journalisés. Le compte n'est actif qu'après un SMS d'essai réussi. Si la plateforme retire l'autorisation, les envois suivants repartent par son compte, un bandeau d'avertissement s'affiche au back-office du partenaire (aucun message n'est envoyé ; porteur, 28/12/2026) et son compte reste enregistré. Les droits du `PLATFORM_ADMIN` sur ces comptes ne changent pas.

**Qui attribue quoi** (`grantRole`, `revokeRole`). `PLATFORM_ADMIN` → `OPERATOR_ADMIN` ; `OPERATOR_ADMIN` → `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` et `PERSONALIZER` dans son partenaire (ADR-305) ; `ORGANIZER_ADMIN` → `SUPERVISOR` et `CASHIER` sur ses événements (ADR-280, ADR-286), `MERCHANT_ADMIN` sur ses commerçants ; `MERCHANT_ADMIN` → `MERCHANT_ADMIN` du même commerçant (ADR-380). Personne ne s'attribue de rôle ni n'élargit ses propres droits ; le dernier `PLATFORM_ADMIN` ne peut pas être retiré. `SUPERVISOR` et `CASHIER` ne s'attribuent qu'avec la portée `EVENT`, un événement à la fois ; la portée `ORGANIZER` est refusée pour ces deux rôles (`422 VALIDATION_FAILED`). Les vendeurs sont créés par le `MERCHANT_ADMIN` du commerçant, ou par l'`ORGANIZER_ADMIN` pour un commerçant interne (ADR-291, décision Q1 du 24/11/2026). Le contrat et le code sont alignés sur cette table (mission E, ADR-370) ; la portée `EVENT` de `SUPERVISOR` et `CASHIER` est imposée par l'API, la contrainte en base restant large (ADR-358, OP-N331).

**Serveur d'identité** (ADR-289, ADR-290 K3, K4). Un seul pour toute la plateforme ; les comptes de chaque partenaire y sont séparés par `operator_id`. Il DOIT permettre : un compte sans e-mail obligatoire ; le code d'activation et ses trois méthodes d'envoi (`IN_PERSON`, `SMS`, `EMAIL`) ; la connexion par nom et PIN depuis un terminal authentifié ; le blocage après 5 PIN faux ; la révocation immédiate ; des rôles par événement ; des jetons de session liés au terminal par l'API, en base (ADR-361, OP-N334 : la liaison par certificat, RFC 8705, reste une cible), sans compte de service autre que ceux listés (ADR-359, OP-N332) ; le PIN du personnel est vérifié dans un royaume dédié, par échange direct (ADR-360, OP-N333). Il est le seul émetteur des jetons de personne et des jetons d'approbation ; l'API ne signe ni les uns ni les autres.

### 3.3 Connexion du personnel sur un terminal

| Personne | Où | Ouverture | Vérification du PIN | Pendant une coupure |
|---|---|---|---|---|
| Vendeur | Caisse à catalogue, TPE | En ligne seulement, `openVendorSession` ; session liée au terminal, 12 h au plus (ADR-121, ADR-290 K1) | Par le processus `vendor-pin` (ADR-217). Le terminal ne reçoit **aucune empreinte** de PIN : `listTerminalVendors` ne rend que les vendeurs actifs habilités sur son point de vente, 100 au plus (ADR-277) | Déverrouillage d'une session déjà ouverte sur ce terminal, sur une empreinte de session (ADR-278) |
| Caissier | Guichet | En ligne seulement, `createStaffSession` : l'API fait vérifier le PIN par le serveur d'identité et rend le jeton délivré par celui-ci, lié au terminal en base (`staff_session`, ADR-361), 12 h au plus ; il passe ensuite dans `X-Staff-Authorization` (ADR-113, ADR-286, ADR-290 K3) | Par le serveur d'identité. Le guichet reçoit `DeviceConfig.cashiers` (identifiant, nom, état `ACTIVE`, `TO_ACTIVATE` ou `LOCKED` avec l'heure de fin), sans empreinte | Comme le vendeur |
| Superviseur | Tout terminal de son événement | Jamais de session : jeton d'approbation (`createApprovalToken`, ADR-265) | Par le serveur d'identité | Aucune approbation sans réseau |

- **Double authentification (ADR-403).** Un second facteur est obligatoire pour `PLATFORM_ADMIN`, `OPERATOR_ADMIN` et `ORGANIZER_ADMIN`, configuré à la première connexion dans le serveur d'identité ; sans lui, pas de session. Perte du téléphone : remise à zéro à deux personnes. La démo n'est pas concernée. À configurer (mission d'hébergement) : aujourd'hui un mot de passe suffit.
- **PIN.** 6 chiffres. Les PIN trop simples sont refusés (`422 PIN_TOO_WEAK`) : six chiffres identiques, suites croissantes ou décroissantes, et une liste de refus d'au moins 20 codes courants tenue par le serveur (ADR-277, ADR-286).
- **Choix du PIN d'un vendeur** (`vendor_pin_mode`, §4.2, ADR-277). `GENERATED` (défaut) : le serveur tire le PIN à la création et à chaque réinitialisation, l'affiche une seule fois à l'administrateur ; le vendeur ne le change pas. `SELF_CHOSEN` : le vendeur est créé sans PIN ; le serveur tire un code d'activation de 8 chiffres (usage unique, 72 h, 5 essais), affiché une seule fois ; à sa première connexion, en ligne, le vendeur saisit ce code puis choisit son PIN (`activateVendor`) ; il PEUT ensuite le changer en ligne (`changeVendorPin`, un ancien PIN faux compte comme un essai faux). L'administrateur ne tape jamais le PIN d'un vendeur (`VendorCreate.pin` retiré). Un changement de mode vaut pour les créations et réinitialisations suivantes.
- **Premier accès d'un caissier** (`cashier_access_method`, ADR-286). Code d'activation de 8 chiffres (usage unique, 72 h, 5 essais), vérifié en ligne, jamais envoyé aux guichets, remis en personne au back-office ou envoyé par SMS (ADR-288) ou e-mail (ADR-287). `resendCashierAccess` en envoie un nouveau, annule le précédent et retire le PIN existant.
- **Blocage.** 5 PIN faux bloquent la personne côté serveur, sur tous les terminaux : jusqu'au déblocage pour un vendeur, 15 min pour un caissier. L'essai d'un vendeur est compté avant d'être vérifié : 5 ouvertures de session simultanées ou plus, même avec le bon PIN, peuvent donc aussi le bloquer (comportement gardé, porteur, 28/12/2026). `unlockVendor` et `unlockCashier` lèvent le blocage sans toucher au PIN, au back-office ou sur le terminal avec un jeton d'approbation ; celui qui débloque n'est jamais la personne bloquée ; chaque déblocage est audité (ADR-279, ADR-286).
- **Empreinte de session** (ADR-278). À l'ouverture d'une session, le terminal calcule une empreinte argon2id du PIN saisi, avec un sel tiré pour l'occasion, et la garde dans sa base chiffrée ; elle est effacée à la fin de la session (déconnexion, 12 h, retrait, révocation). Le verrouillage par inactivité ne ferme pas la session ; en ligne, le PIN de déverrouillage est vérifié par le serveur, pendant une coupure sur l'empreinte de session ; 5 PIN faux hors ligne ferment la session sur ce terminal et sont déclarés au signal de vie suivant.
- **Retrait.** Un vendeur désactivé (`setVendorStatus`) ou un caissier retiré ne peut plus ouvrir de session ; sa session ouverte est refusée à la requête suivante (`401`). Une opération déjà envoyée se termine. Hors ligne, une opération faite dans une session ouverte avant le retrait est acceptée (jugée sur la configuration détenue, sync_protocol §7.2).
- **Vendeur sur les opérations.** Chaque vente, annulation, QR commerçant et opération hors ligne porte le vendeur de la session ; en ligne, le serveur vérifie qu'il est actif et habilité sur le point de vente du terminal (`403 VENDOR_NOT_ALLOWED`) (ADR-277).
- **Relève au guichet.** Une session de caisse appartient à qui l'a ouverte ; les opérations en espèces ne désignent qu'une session du caissier connecté (`409 CONFLICT_STATE`). À la relève, le sortant compte, un superviseur ferme (`closeCashSession`), l'entrant ouvre une nouvelle session (ADR-286).

### 3.4 Double validation

**Double validation.** Les actions suivantes DOIVENT être validées par une seconde personne, distincte de l'auteur, et journalisées (auteur, valideur, date, avant, après) :

- versement (initiation), et résultat d'un versement, payé comme en échec (§11.4, ADR-397). Exception du versement unique au partenaire : l'initiation est validée par une seule personne de la plateforme (écart accepté, ADR-413, OP-N378) ; le résultat reste à deux, pour tout versement ;
- enregistrement d'un virement d'un PSP vers la banque (`PSP_SETTLEMENT`, §11.3, ADR-429), par deux `PLATFORM_ADMIN` ;
- écriture manuelle (`source = BACKOFFICE` : `ADJUSTMENT`, `ANOMALY_RESOLUTION`, indemnisation d'un commerçant) ; la base exige `approved_by` différent de `created_by` ;
- changement de plafond hors ligne ou réglementaire ;
- création, rotation ou retrait d'une clé ;
- activation d'une configuration PSP (S26, auteur et valideur) ;
- sortie de liste noire (`reinstate_media`, refusée par la base si auteur = valideur) ;
- levée d'un trou de séquence (`waive_seq_gap`, opération `waiveSeqGap` ; contrainte du registre) ;
- reprise forcée de l'autorité de débit (`force_central_authority`) ;
- caution rendue en espèces au guichet au-delà de `event.deposit_cash_return_single_max` (§7.9, ADR-53) ;
- perte confirmée sur un achat « Autre » (`OTHER_PAYMENT_LOSS`, §11.3, ADR-351), perte groupée (`OTHER_PAYMENT_GROUP_LOSS`) et annulation d'une perte (`OTHER_PAYMENT_LOSS_CANCELLATION`, §11.3, ADR-477) ;
- correction ou annulation d'une recharge en espèces : le caissier la demande, un `SUPERVISOR` de l'événement, distinct de lui, la valide sur place (§11.2, ADR-471, ADR-475).

**Transport de la seconde validation par l'API (ADR-74).** Le valideur vient toujours d'une authentification de la seconde personne. L'API NE DOIT JAMAIS prendre le valideur dans le corps de la requête : un champ `approved_by` reçu est ignoré. La base exige toujours valideur ≠ auteur (contraintes existantes). Deux mécanismes, selon le lieu :

1. **Sur le terminal : jeton d'approbation sur place** (immédiat, les deux personnes sont présentes). La seconde personne saisit son identifiant et son code personnel sur le même terminal ; le terminal appelle `createApprovalToken`, l'API fait vérifier le code par le serveur d'identité (authentification renforcée) et rend le jeton signé par celui-ci (ADR-265, ADR-290 K4) :
   - durée de vie 5 min, usage unique (`jti` mémorisé jusqu'à l'expiration, `approval_token_use`) ;
   - lié à l'action précise : `sub` = valideur, `act` = nom de l'opération (`operationId`), `act_hash` = SHA-256 de la requête canonique (méthode, chemin, corps en JSON canonique JCS, RFC 8785, sans le jeton) ;
   - envoyé dans l'en-tête `X-Approval-Token`.

   Le serveur DOIT vérifier la signature, l'expiration, que le `jti` n'a pas servi, `act` et `act_hash`, `sub` ≠ appelant et le rôle du valideur (`SUPERVISOR` de l'événement seul sur un terminal : l'`ORGANIZER_ADMIN`, sans PIN, n'y est jamais valideur, ADR-362, OP-N336), la liaison du jeton à l'action et au terminal tenue en base (`approval_token_grant`, ADR-362, OP-N335) ; le valideur transmis à la base est le `sub` du jeton. Aucun jeton dont le valideur est la personne connectée sur le terminal. Jeton absent alors qu'il est requis : `403 APPROVAL_REQUIRED`. Jeton invalide, expiré, déjà utilisé, d'une autre action ou de la même personne : `403 APPROVAL_INVALID`. Opérations concernées :
   - caution rendue en espèces au guichet au-delà de `event.deposit_cash_return_single_max` (§7.9) : `releaseMedia` ;
   - annulation d'une vente hors de la fenêtre du terminal ou d'un autre vendeur, par jeton sur place (`SUPERVISOR` seul valideur, ADR-122) ;
   - sortie de liste noire faite sur place au guichet (`reinstate_media`, rôle `SUPERVISOR`), quand l'opération sera ajoutée au contrat ;
   - fermeture d'une session de caisse au guichet (`closeCashSession`, ADR-286, ADR-290 K4) ;
   - achat d'UV en « Autre » au-delà de `event.other_payment_supervisor_threshold` (`SUPERVISOR`, ADR-293) ;
   - déblocage d'un vendeur (`unlockVendor`, ADR-279) ou d'un caissier (`unlockCashier`, ADR-286) sur le terminal bloqué ;
   - correction ou annulation d'une recharge en espèces (`correctDeskTopup`, §11.2, ADR-475) : jeton toujours exigé, `SUPERVISOR` seul valideur, lié à cette recharge et à ce montant.
2. **Au back-office : demande puis approbation** (asynchrone). L'appel d'une opération à deux personnes ne l'exécute pas : il crée une demande (`approval_request`, schéma section 18h : action, objet visé, paramètres exacts figés, auteur, expiration 24 h) et répond `202 Accepted` avec la demande `PENDING`. Une seconde personne connectée l'approuve (`POST /approval-requests/{id}/approve`) ou la refuse (`POST /approval-requests/{id}/reject`, note obligatoire). À l'approbation, le serveur appelle `decide_approval_request(demande, sub de SA session, true, note)`, puis exécute l'action une seule fois, avec ce valideur et les paramètres figés ; la demande passe `EXECUTED` (avec le résultat) ou `FAILED` (avec la raison). Demande expirée, déjà décidée ou décidée par son auteur : `CL023`, `409 APPROVAL_INVALID`. Le valideur DOIT avoir le rôle exigé pour l'action, sur la même portée (sinon `403 FORBIDDEN`). Actions (`approval_request.action`) :

| Action | Opération | Rôle exigé (auteur et valideur, deux personnes distinctes) |
|---|---|---|
| `PAYOUT` | Demande d’un lot de versements (`requestPayoutBatch`), pour la redevance de la plateforme et la casse due au compte légal (ADR-418, ADR-420) | `OPERATOR_ADMIN` |
| `ADJUSTMENT`, `ANOMALY_RESOLUTION` | Écriture manuelle (`source = BACKOFFICE`) sur une anomalie, indemnisation d'un commerçant comprise (`requestAnomalyResolution`, ADR-433) | `OPERATOR_ADMIN` |
| `PSP_CONFIGURATION` | Activation ou suspension d'une configuration PSP (`requestPspConfigurationChange`, S26). Si le titulaire est la plateforme, un administrateur du partenaire ne peut ni la créer ni demander son activation (ADR-313, précision E5 ; OP-N237) | `OPERATOR_ADMIN` |
| `EVENT_PSP_SELECTION` | Changement de configuration PSP d'un événement pendant `LIVE` (`setEventPspSelection`, S26b) | `ORGANIZER_ADMIN` |
| `APP_PSP_SELECTION` | Moyen de paiement de l'app du partenaire (`setAppPspSelection`, à ajouter au contrat) | À fixer avec l'opération |
| `REINSTATE_MEDIA` | Sortie de liste noire depuis le back-office (`requestMediaReinstatement`) | `SUPERVISOR` |
| `WAIVE_SEQ_GAP` | Levée d'un trou de séquence (`waiveSeqGap`) | `SUPERVISOR` |
| `DEVICE_JOURNAL_IMPORT` | Import du journal d'un terminal révoqué (`importDeviceJournal`) | `SUPERVISOR` |
| `FORCE_CENTRAL_AUTHORITY` | Reprise forcée de l'autorité de débit (`requestDebitAuthorityChange`, `force = true` ; V2) | `OPERATOR_ADMIN` |
| `KYC_REVOCATION` | Révocation d'une identification (`revokeKycVerification`) | `OPERATOR_ADMIN` ou `ORGANIZER_ADMIN` |
| `SALE_REVERSAL` | Annulation d'une vente depuis le back-office (`reversePayment`, source `BACKOFFICE`) | Demande : `SUPERVISOR` ou `ORGANIZER_ADMIN` de l'événement de la vente (ADR-122) ; approbation : une seconde personne distincte |
| `WALLET_UNBLOCK` | Déblocage d'un portefeuille (`requestWalletUnblock`) | `OPERATOR_ADMIN` |
| `CASH_DEPOSIT` | Dépôt d'espèces en banque (`requestCashDeposit`) | `OPERATOR_ADMIN` ou `ORGANIZER_ADMIN` |
| `DESK_DEBT_WRITEOFF` | Passage en créance de la dette du guichet (`requestDeskDebtWriteoff`, ADR-313) | `PLATFORM_ADMIN` |
| `PSP_SETTLEMENT` | Virement d'un PSP vers la banque (`requestPspSettlement`, ADR-429) | `PLATFORM_ADMIN` |
| `OTHER_PAYMENT_LOSS` | Perte confirmée sur un achat « Autre » (`requestOtherPaymentLoss`, §11.3, ADR-351) | `ORGANIZER_ADMIN` ou `OPERATOR_ADMIN` |
| `OTHER_PAYMENT_GROUP_LOSS` | Perte groupée de tous les achats « Autre » restants d'une session et d'un moyen (`requestOtherPaymentGroupLoss`, §11.3, ADR-477) | `ORGANIZER_ADMIN` ou `OPERATOR_ADMIN` |
| `OTHER_PAYMENT_LOSS_CANCELLATION` | Annulation entière d'une perte « Autre » (`requestOtherPaymentLossCancellation`, §11.3, ADR-477) | `ORGANIZER_ADMIN` ou `OPERATOR_ADMIN` |
| `EVENT_GO_LIVE`, `EVENT_SETTLE`, `EVENT_CLOSE` | Passage de l'événement à `LIVE`, `SETTLING`, `CLOSED` (`transitionEventStatus`, ADR-373) | `ORGANIZER_ADMIN` |
| `EVENT_SETTINGS_CHANGE` | Réglages de l'organisateur, événement `LIVE` (`updateEvent`) | `ORGANIZER_ADMIN` |
| `EVENT_OPERATOR_SETTINGS_CHANGE` | Réglages du partenaire, événement `LIVE` (`updateEvent`) | `OPERATOR_ADMIN` |
| `PARTICIPATION_CHANGE` | Participation d'un commerçant, événement `LIVE` (`createParticipation`, `updateParticipation`) | `ORGANIZER_ADMIN` |
| `FEE_RULE_CHANGE` | Règle de frais de l'organisateur, événement `LIVE` (`createFeeRule`, `replaceFeeRule`) | `ORGANIZER_ADMIN` |
| `CONTRACT_VERSION` | Nouvelle version du contrat d'un organisateur (`createOrganizerContractVersion`) | `OPERATOR_ADMIN` |
| `PLATFORM_CONTRACT_VERSION` | Nouvelle version du contrat plateforme–partenaire (`createPlatformContractVersion`) | `PLATFORM_ADMIN` |
| `JURISDICTION_LIMITS_CHANGE` | Plafond réglementaire modifié (`createJurisdictionProfileVersion`) | `PLATFORM_ADMIN` |
| `OFFLINE_LIMITS_CHANGE` | Plafonds hors ligne (`setOfflineCeiling`, `setEventOfflinePolicy` ; ADR-373, ADR-393) | `OPERATOR_ADMIN` pour le plafond du partenaire, `ORGANIZER_ADMIN` pour l'événement |
| `TAG_KEY_CREATE`, `TAG_DEK_ROTATE`, `TAG_KEY_RETIRE` | Clés des bracelets (`requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement`) | `OPERATOR_ADMIN` |

**Écritures manuelles sur anomalie (ADR-433 ; ADR-411).** La résolution d'une anomalie (`ANOMALY_RESOLUTION` ou `ADJUSTMENT`) est demandée par un `OPERATOR_ADMIN` du partenaire et approuvée par un autre, tous deux reconnectés depuis moins de 5 minutes, avec un motif obligatoire. Le serveur calcule le montant et la partie débitée depuis l'anomalie : rien n'est saisi. `ADJUSTMENT` se limite à deux cas : la vente arrivée trop tard (§12.1) et l'indemnisation d'un commerçant (§9.6) ; la perte « Autre », simple ou groupée, suit ses propres règles (§11.3, ADR-351, ADR-477). Une seule écriture par anomalie. Aucune écriture manuelle ne crédite un portefeuille ; seule la vente tardive en débite un, dans la limite de son solde. Une résolution ne se contre-passe qu'avec l'annulation de la vente dont elle a soldé le manque (§9.6). Pour la vente tardive et l'indemnisation, le montant est figé à la réception de l'opération et plafonné à 50 000 XOF par règlement, plafond réglable hors de l'API ; au-dessus, ou dans une devise sans plafond, le règlement est refusé et l'anomalie reste ouverte. La base le refuse, même sans passer par l'API.

La liste fermée est `ApprovalAction` du contrat ; une action nouvelle s'y ajoute avec la migration de `approval_request.action` et une ligne ici.

**Versements et demandes d’approbation (ADR-397, ADR-413, ADR-418, ADR-420).** La ligne `PAYOUT` ne couvre que la demande d’un lot : bénéficiaires `PLATFORM` (redevance) et `LEGAL` (casse) ; le partenaire est refusé (`409 PAYOUT_TRANSITION_REFUSED`), son versement unique étant préparé par le système (ADR-413). Ce versement unique est validé par `validatePayout`, sans demande d’approbation : une seule personne de la plateforme engage l’argent (écart accepté, ADR-413, OP-N378). Le résultat de tout versement, payé ou en échec, est saisi par un `PLATFORM_ADMIN` (`confirmPayout`) et validé par un autre (`validatePayoutResult`), sans demande d’approbation (ADR-397, ADR-418 ; §11.4).

**Un seul administrateur (ADR-398, OP-N372).** Ces actions supposent deux comptes actifs du même rôle. Un organisateur ou un partenaire qui n'a qu'un administrateur actif voit un avertissement au back-office ; rien n'est bloqué avant `LIVE`. Le second compte NE DOIT PAS être fictif : il désigne une autre personne.

**Annulation hors délai demandée par le terminal (ADR-333, OP-N303).** Exception au principe de la double validation, écart qui affaiblit un contrôle, accepté par le porteur le 10/12/2026. Le terminal de la vente demande l'annulation en ligne (`createSaleReversalRequest`, session de vendeur ouverte). Un `SUPERVISOR` de l'événement, réauthentifié depuis moins de 300 s, la valide ou la refuse seul (`validateSaleReversalRequest`), sans seconde personne ni plafond de montant. L'écriture est l'inverse exact de la vente ; la demande et la validation sont refusées hors `LIVE` et `CLOSING`.

**Statuts où une vente s'annule (audit, D-019).** En ligne, quelle que soit la voie (terminal, demande hors délai, back-office) : `LIVE` et `CLOSING` seulement. En `RECONCILING`, seules passent les annulations venues d'une synchronisation. Dès `SETTLING` : aucune. **À coder par la mission v3.** Aujourd'hui, la demande du terminal est refusée hors `LIVE` et le back-office ne contrôle pas le statut.

**Acteurs non humains** (`x-roles` du contrat).

| Acteur | Qui | Accès |
|---|---|---|
| `DEVICE` | Terminal enrôlé, authentifié par son certificat et son jeton (§8, §10.3) | Opérations du terminal, dans son événement et son point de vente |
| `GATEWAY` | Passerelle locale | V2 seulement (ADR-304) ; aucun accès en V1 |
| `PUBLIC` | Appelant sans compte : webhook signé d'un PSP, demande de code | Seulement les opérations marquées ainsi, chacune avec son propre contrôle |
| Détenteur des fonds `THIRD_PARTY` | Établissement ou compte cantonné (§4.4) | Aucun compte ni accès décrit en V1 |

**Services techniques et droits KMS** (rôles IAM distincts, §7.4, §13.2) :

| Service | Droits sur les clés des bracelets |
|---|---|
| API publique | Aucun (ni `kms:Decrypt` ni `kms:GenerateMac`) |
| Service des clés de bracelet : sert `POST /media/auth-keys` et construit les snapshots | `kms:Decrypt` sur la clé d'emballage (déchiffrement de la DEK) |
| Service de personnalisation | `kms:GenerateMac` sur la clé de dérivation ; `kms:GenerateDataKey` sur la clé d'emballage |
| Service du contrôle quotidien (échantillon, §7.4) | `kms:GenerateMac` sur la clé de dérivation et `kms:Decrypt` sur la clé d'emballage, pour recalculer et comparer |
| Service de signature | Signature des snapshots (`kms:Sign`) |


## 4. Configuration

### 4.1 Cascade

La configuration se résout du plus général au plus précis : **plateforme → partenaire → organisateur → événement → participation du commerçant**. La valeur la plus précise l'emporte. Chaque niveau est versionné (`config_version` : `scope_type`, `scope_id`, `version`, `valid_from`, `settings`).

Le **profil de législation** (`jurisdiction_profile`, par pays et versionné) fixe des bornes que la cascade NE DOIT PAS franchir. Une configuration qui les viole DOIT être refusée à l'enregistrement, avec un message qui cite la règle. Exemple : si la loi impose un plafond de solde de 200 000 par portefeuille non identifié, un réglage à 500 000 est refusé.

Le profil dépend du pays. Chaque profil appartient à un seul pays et porte un numéro de version. Une version ne peut pas avoir un `valid_from` antérieur à sa date de création : aucune règle légale ne s'applique rétroactivement. Le profil actif à une date est la version du pays la plus récente dont `valid_from` est antérieur ou égal à cette date. **À tout moment, un événement est soumis au profil de législation actif dans son pays d'organisation** (`event.country_code`). Personne ne le choisit ni ne le remplace, et il n'est pas figé sur l'événement : à chaque contrôle (plafonds, taxes, casse, conservation) et à chaque écriture, la base retrouve le profil actif du pays à la date de l'opération (`occurred_at`), et l'écriture garde la version utilisée (`journal_transaction.jurisdiction_profile_id`). La date de référence est celle de `occurred_at` en UTC, comme les limites mensuelles (§6.3). Les versions d'un profil ne sont jamais supprimées ni modifiées : on en ajoute une. Un pays qui a eu un profil actif en a donc toujours un, et un pays sans profil n'accepte aucun événement. Quand une nouvelle version entre en vigueur, elle s'applique donc aussi aux événements déjà `LIVE`, pour les opérations postérieures à son `valid_from`. Un événement sans profil actif dans son pays ne peut être ni publié ni passer `LIVE` (`JURISDICTION_SET` non remplie).

L'événement porte son pays (`event.country_code`, ISO 3166-1 alpha-2, obligatoire à la création), sa devise (`event.currency`) et son fuseau horaire (`event.timezone`). **La devise de l'événement est toujours celle du profil de législation de son pays** (`jurisdiction_profile.currency`) : elle n'est pas saisie, elle se déduit du pays, et un changement de pays change la devise. Les plafonds du profil sont des montants en UV (§6.3). La devise d'un pays est la même dans toutes les versions de son profil. Tant que la valeur d'une UV n'est fixée que pour le franc CFA (OP-N360), un profil dont la devise n'est ni XOF ni XAF DOIT être refusé : l'exposant de la devise changerait les plafonds d'un facteur 100 (audit, C-D05-007 ; garde à coder par la mission v3). Le fuseau horaire est fixé par défaut à celui de la capitale du pays (`jurisdiction_profile.default_timezone`) ; il est réappliqué quand l'organisateur change le pays, et il peut ensuite le modifier. Pays et fuseau sont modifiables par l'organisateur tant que l'événement est `DRAFT`, non publié et sans contrat accepté ; ensuite ils sont figés. Aucune écriture n'existant avant l'acceptation du contrat (§12.1), changer le pays ne peut jamais toucher des écritures passées.

Chaque transaction DOIT enregistrer la version de configuration qui a servi à la calculer (paramètre `p_config_version` de `post_transaction`, stocké dans `journal_transaction.config_version_id`) ; chaque ligne de frais DOIT enregistrer sa règle (champ `fee_rule_id` de la ligne, stocké dans `posting.fee_rule_id`).

**Qui règle chaque niveau (décisions du porteur du 11/12/2026, ADR-347 et ADR-349)** : la plateforme règle son niveau ;
le **partenaire** règle le sien **et celui de chacun de ses organisateurs**, toutes clés comprises (l'organisateur lit sa
configuration, il ne la publie pas) ; à l'événement, chaque clé est réglée par le rôle que désigne le catalogue (les
paramètres marqués « partenaire » ci-dessous, par le partenaire ; les autres par l'organisateur).

### 4.2 Paramètres

| Paramètre | Niveau | Valeurs | Défaut | Effet |
|---|---|---|---|---|
| `wallet_scope` | Organisateur ou événement | `EVENT`, `ORGANIZER` | `EVENT` | Périmètre du grand livre : un par événement, ou un par organisateur (lieu permanent). `ORGANIZER` n'est permis que si tous les événements du grand livre ont le même pays et le même détenteur du guichet (audit, D-015, ex OP-N355 ; garde en base à coder par la mission v3) |
| `funds_holder` | Contrat | `ORGANIZER`, `OPERATOR`, `THIRD_PARTY` | **Aucun : choix obligatoire** | En modèle `PLATFORM` : détenteur du guichet, titulaire de `A-CAISSE-<série>` et de `A-TRANSIT` (§4.4) ; il ne verse pas. Il est fixé par le contrat `OPERATOR_ORGANIZER` (§4.3) et recopié dans `event.funds_holder`, qui fait foi pour le grand livre ; ce n'est pas un réglage de la cascade (§4.4) |
| `identity_mode` | Événement | `ANONYMOUS_ALLOWED`, `ACCOUNT_REQUIRED` | `ANONYMOUS_ALLOWED` | Compte festivalier facultatif ou obligatoire dès l'activation |
| `activation_modes` | Événement | Sous-ensemble de `DESK`, `SELF_APP`, `FIRST_TOPUP` | `{DESK}` | Modes d'activation autorisés (§7.8) |
| `lost_media_policy` | Événement | `END_OF_LIFE`, `REACTIVATE` | `END_OF_LIFE` | Sort d'un bracelet perdu puis retrouvé |
| `deposit_cash_return_single_max` | Événement (colonne `event.deposit_cash_return_single_max`) ; réglé par l'organisateur, dans la limite d'un maximum fixé par le partenaire | Montant ≥ 0 (unités mineures) | 50 000 XOF | Caution rendue en espèces au guichet : une seule personne jusqu'à ce montant, deux au-delà (§7.9, ADR-53) |
| `other_payment_proof_threshold` | Événement (colonne) ; réglé par l'organisateur, dans la limite d'un maximum fixé par le partenaire (`other_payment_proof_threshold_cap`, défaut 10 000) | Montant ≥ 0 (UV) | 10 000 XOF | Achat d'UV en « Autre » au guichet : au-dessus, une preuve est exigée (photo du reçu ou quatre derniers caractères de la référence). La base lit le seuil de l'événement à l'écriture (§8.5, ADR-351) |
| `other_payment_supervisor_threshold` | Événement (colonne) ; réglé par l'organisateur, dans la limite d'un maximum fixé par le partenaire (`other_payment_supervisor_threshold_cap`, défaut 50 000) | Montant ≥ 0 (UV) | 50 000 XOF | Achat d'UV en « Autre » au guichet : au-dessus, jeton d'approbation d'un superviseur distinct du caissier (§3.4, §8.5, ADR-351) |
| `payout_delay`, `payout_day_type` | Contrat `OPERATOR_ORGANIZER` (§4.3) | Jours (0 à `payout_delay_max`) ; `BUSINESS`, `CALENDAR` | Profil du pays : `default_payout_delay` (3), `default_payout_day_type` (`BUSINESS`) | Date due du versement unique : fin de l'événement + délai (§11.4, ADR-413) |
| `enrollment_max_failures_per_hour` | Partenaire | 3 à 10 | 6 | Échecs d'enrôlement par code et par heure avant refus (`429`), à la place du seuil fixe de 10 ; jamais au-delà de 10 (décision du porteur du 21/12/2026, aucun élargissement) |
| `enrollment_alert_failures_per_hour` | Partenaire | 5 à 200 | 20 | Échecs d'enrôlement de l'heure au-delà desquels l'alerte `ENROLLMENT_FAILURES` s'affiche au tableau de bord du partenaire (§12.2) |
| `tap_replay_window_seconds` | Événement | 0 à 600 s (0 = désactivé) | 120 s | Délai dans lequel un renvoi réseau de la même lecture est reconnu (§7.6, ADR-50) |
| `spend_order` | Cascade : plateforme, partenaire, organisateur, événement (§4.1, ADR-10, ADR-411) | `PROMO_FIRST`, `PAID_FIRST` | `PROMO_FIRST` | Ordre de débit entre crédits offerts et payés |
| `sync_deadline_hours` | Événement (partenaire) | Heures, 1 à 720 | 72 | Date limite de synchronisation = fin de l'événement (`ends_at`, à défaut passage en `CLOSING`) + ce délai (`event_sync_deadline`, ADR-73, §12.1) |
| `card_topup_daily_max_per_card` | Événement (partenaire) | Montant | 100 000 | Recharge par carte : plafond par carte et par jour (ADR-77, §11.1). **Un jour** est le jour calendaire du fuseau de l'événement (`event.timezone`), de 00:00 à 24:00 ; les relevés et exports qui s'y rapportent sont rendus dans ce fuseau, nommé (ADR-455). À coder |
| `card_alert_cards_per_wallet` | Événement (partenaire) | Nombre, 2 à 20 | 3 | Alerte `CARD_VELOCITY` à partir de ce nombre de cartes sur un portefeuille (ADR-77) |
| `psp_fee_bearer` | Contrat `OPERATOR_ORGANIZER` (§4.3) : proposé par le partenaire, accepté ou refusé par l'organisateur, qui ne peut ni le choisir ni le modifier (ADR-347, ADR-391) | `ORGANIZER`, `OPERATOR`, `CUSTOMER` | `ORGANIZER` | Compte débité par les frais du prestataire de paiement |
| `breakage_destination` | Législation | `ORGANIZER`, `OPERATOR`, `LEGAL_ACCOUNT` | Selon le profil | Destination de la casse. `ORGANIZER` ou `OPERATOR` : partage selon le contrat (`OPERATOR` compris, ADR-438) ; `LEGAL_ACCOUNT` : compte `L-LEGAL-CASSE` ; `NONE` est retirée (ADR-302, ADR-309) : refusée par la base ; une ligne existante reste lisible |
| `uv_deadline` | Plateforme | Jour et mois | 31 janvier | Remise à zéro annuelle : ce jour-là, les UV encore présentes des événements terminés, portefeuilles communs compris, passent en casse définitive. Un événement non terminé n'est pas touché (§12.1 ; audit, D-016, qui précise ADR-389). **À coder par la mission v3.** |
| `offline_policy` | Partenaire (autorisation et plafonds par événement), organisateur (acceptation et plafonds de l'événement), terminal | §9.3 | Hors ligne interdit | Autorisation et plafonds du hors ligne. Au passage à ce réglage par événement, les plafonds en vigueur sont recopiés dans chaque événement non clos : la valeur effective de chaque terminal ne change pas (audit, D-025) |
| Plafonds réglementaires | Législation | §6.3 | Provisoires, §6.5 et §17.2 | Refus des recharges au-delà |
| Taxes et arrondis | Législation (`rules`) | Taux en points de base, mode d'arrondi | 18 %, arrondi §5.5 (OP-N3) | Lignes de taxe |
| Durée de conservation des données | Législation (`rules`) | Jours | Voir OP-N12 | Purge ou anonymisation (§13.5) |

### 4.3 Contrats

| Contrat (`contract.kind`) | Champs obligatoires | Effet |
|---|---|---|
| `PLATFORM_OPERATOR` | `platform_fee_mode` (`IN_POOL` : prélevée dans le pool par écriture `PLATFORM_FEE` ; `INVOICED` : facturée hors grand livre) | Redevance de la plateforme |
| `OPERATOR_ORGANIZER` | `offline_loss_bearer`, `cash_diff_bearer` (`ORGANIZER` ou `OPERATOR`), `breakage_organizer_bps` (0 à 10 000) ; `operator_fee_basis` (`GROSS` par défaut ; `NET_OF_REFUNDS` gardée au contrat, sans remboursement elle vaut `GROSS`, ADR-309) ; `chargeback_bearer` (`ORGANIZER` par défaut, ou `OPERATOR`) ; `psp_fee_bearer` (`ORGANIZER` par défaut, `OPERATOR` ou `CUSTOMER`) ; `funds_holder` (`ORGANIZER`, `OPERATOR` ou `THIRD_PARTY`, sans défaut) et `funds_holder_party_id` (obligatoire si `THIRD_PARTY`, interdit sinon) ; `payout_delay` (nombre de jours) et `payout_day_type` (jours ouvrés ou calendaires), au plus `payout_delay_max` du profil ; `event_id` (l'événement couvert) ; `status` (§4.3) | Qui tient les espèces du guichet (§4.4) ; délai du versement unique de la plateforme au partenaire, préparé par le système à la fin de l'événement plus ce délai (§11.4) ; le partenaire paie ses organisateurs et commerçants hors du système ; qui supporte les pertes hors ligne et les écarts de caisse ; part de la casse revenant à l'organisateur, le reste au partenaire ; assiette des frais du partenaire assis sur les recharges (§5.6, ADR-68) ; qui supporte les contestations carte non couvertes par le solde (ADR-77) ; compte débité par les frais du prestataire de paiement (§5.6) |

Les contrats sont versionnés (`version`, `valid_from`). Pour un contrat `OPERATOR_ORGANIZER`, `valid_from` n'est pas saisi : c'est la date d'acceptation par l'organisateur, renseignée par le système. Un contrat ne se modifie pas : on en crée une nouvelle version. Chaque contrat `OPERATOR_ORGANIZER` porte l'événement qu'il couvre (`event_id`), son statut (`status` : `PROPOSED`, `ACCEPTED`, `REFUSED`), le détenteur des fonds (`funds_holder`, `funds_holder_party_id`) et les dates d'acceptation (`operator_accepted_at`, `organizer_accepted_at`).

**Ce que porte le contrat, et ce que porte le profil.** Le profil dit ce que la loi impose ; le contrat dit ce que les parties conviennent.
- Le **profil** (par pays, posé par la plateforme) porte : la devise, le fuseau de la capitale, les plafonds et limites (en UV), le seuil KYC, les taxes et arrondis (`rules`), la conservation des données, la destination de la casse (`breakage_destination`), les modes d'app permis (`app_modes_allowed`), les détenteurs de fonds permis (`funds_holders_allowed`) le délai maximal de versement (`payout_delay_max`) et les défauts du délai et du type de jour (`default_payout_delay`, 3 au départ ; `default_payout_day_type`, `BUSINESS`).
- Le **contrat** porte : le détenteur des fonds (dans `funds_holders_allowed`), `offline_loss_bearer`, `cash_diff_bearer`, `chargeback_bearer`, `psp_fee_bearer`, `breakage_organizer_bps` (utile seulement si la destination de la casse est `ORGANIZER` ou `OPERATOR`), `operator_fee_basis`, le délai de versement (`payout_delay`, `payout_day_type`, au plus `payout_delay_max`) et **les frais et commissions du partenaire**.
- Les frais et commissions sont les règles `fee_rule` de portée `OPERATOR_CONTRACT` rattachées au contrat. Elles sont négociées avec lui, figées à `LIVE`, et supprimées avec lui (archivées s'il a été accepté). Dès `LIVE`, `createFeeRule` et `replaceFeeRule` DOIVENT refuser la portée `OPERATOR_CONTRACT` ; `FEE_RULE_CHANGE` (§3.4) ne sert qu'aux frais de l'organisateur. **À coder par la mission v3.**
- Le contrat est validé contre le profil quand le partenaire le propose. Une nouvelle version du profil peut contredire un contrat déjà accepté (détenteur interdit, délai trop long) : la loi l'emporte. Avant `LIVE`, le contrat touché est signalé et DOIT être renégocié ; le passage à `LIVE` est refusé d'ici là. Pour un événement déjà `LIVE`, la règle attend l'avis du juriste (OP-N358).

**Négociation du contrat `OPERATOR_ORGANIZER`.** Chaque version a un statut (`contract.status`) : `PROPOSED`, `ACCEPTED` ou `REFUSED`.
1. Le partenaire (`OPERATOR_ADMIN`) propose une version : statut `PROPOSED`. Sa proposition vaut son acceptation (`operator_accepted_at`).
2. L'organisateur (`ORGANIZER_ADMIN`, une seule personne, réauthentifiée depuis moins de 300 s ; décision journalisée ; ADR-398, OP-N371) lit le contrat qui lui est soumis, sans pouvoir en modifier aucun terme, et l'accepte (`ACCEPTED`, `organizer_accepted_at`) ou le refuse (`REFUSED`, motif facultatif). Une version décidée ne change plus.
3. Après un refus, le partenaire propose une nouvelle version (`version` + 1). Les versions refusées restent consultables jusqu'à la suppression du contrat (retrait ou refus de l'événement).
4. Un contrat est en vigueur seulement si ses deux parties l'ont accepté (`ACCEPTED`).
5. Un événement ne peut passer de `DRAFT` à `LIVE` que si son contrat est `ACCEPTED`. Une fois l'événement `LIVE`, son contrat ne peut plus être remplacé ni modifié.

| État de la version | Vers | Par | Condition |
|---|---|---|---|
| (aucun) | `PROPOSED` | `OPERATOR_ADMIN` | Événement accepté par le partenaire, contrat conforme au profil |
| `PROPOSED` | `ACCEPTED` | `ORGANIZER_ADMIN` | Réauthentification récente (ADR-398) ; crée le grand livre (§4.4) |
| `PROPOSED` | `REFUSED` | `ORGANIZER_ADMIN` | Motif facultatif ; le partenaire peut proposer la version suivante |
| `PROPOSED`, `REFUSED` | supprimée | Retrait ou refus de l'événement | Sans archive |
| `ACCEPTED` | archivée puis supprimée | Retrait ou refus de l'événement avant `LIVE` | Conditions du retrait (§12.1) |

Toute autre transition est interdite ; en particulier `ACCEPTED` et `REFUSED` ne redeviennent jamais `PROPOSED`.

**Publication et acceptation de l'événement.** Seul l'organisateur crée un événement ; le partenaire n'en crée jamais et ne modifie ni son nom, ni ses dates, ni son pays ou son fuseau. L'événement est `DRAFT`. L'organisateur le **publie** vers son partenaire (`event.published_at`, sans nouveau statut). Le partenaire l'**accepte** (`event.accepted_at`) ou le **refuse** avec un motif obligatoire (`event.refusal_reason`, non vide, enregistré avec l'auteur et la date). Le refus retire la publication : l'identité de l'événement redevient modifiable et l'organisateur le republie après correction. Après la publication, l'organisateur ne peut plus modifier l'**identité** de l'événement (nom, dates, pays, fuseau) : un report passe par le retrait de la publication, et une prolongation n'est pas prévue (audit, D-023 annulée, choix d'ADR-387 gardé). Si un événement dure plus longtemps que prévu, seul `sync_deadline_hours` allonge le délai de synchronisation. Ses **réglages d'exploitation** (modes d'activation, mode d'identité, politique des bracelets perdus, plafond de caution rendue en espèces, délai d'annulation, etc.) restent modifiables, avant et après `LIVE`, dans les bornes du profil et du partenaire (§4.2). Pour changer l'identité, il retire la publication (`published_at` remis à nul), tant que l'événement est `DRAFT`. **Écritures déjà faites (audit, D-020)** : un événement accepté qui a des écritures (préchargements, cautions) ne peut être retiré ou refusé que si elles ont toutes été annulées et qu'aucun solde, aucune caution détenue ni aucune caisse n'est différent de zéro ; sinon `409`. Le grand livre est en ajout seul : il est alors verrouillé (`LOCKED`) et ne ressert jamais ; l'acceptation suivante en crée un nouveau. Les bracelets déjà activés sont rendus au stock (`POOL`) ou retirés. **À coder par la mission v3.** Le retrait et le refus suppriment le contrat de l'événement, quel que soit son statut (`PROPOSED`, `ACCEPTED` ou `REFUSED`) et toutes ses versions : l'événement n'a plus de contrat, `event.contract_id`, `event.funds_holder` et `event.funds_holder_party_id` sont remis à nul. Un contrat qui n'a jamais été accepté (`PROPOSED`, `REFUSED`) est supprimé sans archive. Un contrat qui a été `ACCEPTED` est archivé en lecture seule (`contract_archive`) avant sa suppression. Dans les deux cas, la suppression est inscrite au journal d'audit (contrat supprimé, auteur, motif). Après l'acceptation de l'événement, le partenaire définit le contrat à adosser à l'événement (à partir d'un modèle ou à la main), puis le propose ; le profil de législation est celui du pays de l'événement (§4.1) et ne se change pas. `event.contract_id` est renseigné dès que le partenaire propose le contrat ; `event.funds_holder` et `event.funds_holder_party_id` ne sont recopiés qu'à son acceptation (`ACCEPTED`, §4.4). Un contrat ne peut être proposé que pour un événement accepté par le partenaire.

**Un contrat par événement.** Chaque événement a son propre contrat `OPERATOR_ORGANIZER` : un contrat ne couvre jamais deux événements. Le détenteur des fonds, la négociation et le gel à `LIVE` valent donc pour un seul événement.

**Modèles de contrat.** Pour faciliter la saisie, le partenaire (`OPERATOR_ADMIN`) définit des modèles de contrat (`contract_template`), propres à son compte et à un pays (`country_code`).
- Un modèle a un nom (`name`, obligatoire, unique par partenaire et par pays) et porte les mêmes champs que le contrat (§4.3 ci-dessus), y compris le délai de versement, `psp_fee_bearer` et les règles de frais et commissions du partenaire (copiées en règles `OPERATOR_CONTRACT` du nouveau contrat à l'application), sauf `funds_holder_party_id` si le détenteur est `THIRD_PARTY` et que la partie dépend de l'événement.
- Le partenaire crée un modèle par duplication d'un modèle existant, puis l'édite : la copie reçoit un nouveau nom et n'a aucun lien avec l'original. Un modèle peut aussi être créé de zéro.
- Un modèle peut être modifié librement : il n'est pas un contrat et n'engage personne.
- Le partenaire applique un modèle à un événement accepté dont le pays est celui du modèle (`event.country_code`) : les valeurs du modèle sont copiées dans un nouveau contrat `PROPOSED` de cet événement ; il peut les surcharger dans la même demande, car un contrat proposé ne se modifie plus. Modifier ou supprimer le modèle ensuite ne touche aucun contrat déjà créé.

Ces règles ne visent pas le contrat `PLATFORM_OPERATOR`, qui n'est pas négocié. À la migration, les contrats `OPERATOR_ORGANIZER` existants passent `ACCEPTED` (ADR-384), et le contrat en vigueur est copié pour chaque événement non clos, puisque chacun a désormais le sien (audit, C-D14-003). Utile à la démo seulement : la production part d'une base neuve (ADR-407).

### 4.4 Détenteur des fonds

**Modèle `PLATFORM` (ADR-313, ADR-385, audit D-013), seul modèle.**

| Argent ou droit | Titulaire |
|---|---|
| UV des festivaliers | La plateforme en est l'**émetteur** : elle les doit |
| Argent reçu en ligne et en banque (`A-PSP-<canal>`, `A-BANQUE`) | Plateforme ; les comptes marchands des PSP sont à son nom |
| Espèces du guichet (`A-CAISSE-<série>`, `A-TRANSIT`) | **Détenteur du guichet**, désigné par le contrat ; leur solde est sa **dette** envers la plateforme (§11.2) |

`funds_holder` désigne donc le détenteur du guichet, et rien d'autre : `OPERATOR` (le partenaire), `ORGANIZER` (l'organisateur) ou `THIRD_PARTY` (compte cantonné ou établissement agréé, avec mandat). Il est un élément du contrat `OPERATOR_ORGANIZER` (§4.3) : proposé par le partenaire, accepté ou refusé par l'organisateur, figé comme le reste du contrat. Il ne se saisit ni ne se modifie sur l'événement, et aucune configuration de la cascade ne le remplace.

**Versements.** Les droits des commerçants, de l'organisateur et du partenaire forment un seul versement, de la plateforme au partenaire (§11.4). Le détenteur du guichet n'initie aucun versement. Un versement NE DOIT JAMAIS dépasser le droit net du bénéficiaire dans le grand livre.

**Création du grand livre (audit, D-014, ex OP-N354).** Le grand livre d'un événement est créé à l'acceptation de son contrat (`ACCEPTED`), pas à la création de l'événement. À ce moment, `funds_holder` et `funds_holder_party_id` sont recopiés dans l'événement, où ils font foi pour le grand livre, et les comptes `A-*` reçoivent leur titulaire. Avant, l'événement n'a pas de grand livre (`ledger_id` nul) et aucune écriture n'est possible (ADR-390). Avec `wallet_scope = ORGANIZER`, le premier contrat accepté crée le grand livre commun ; les suivants s'y rattachent si le pays et le détenteur du guichet sont les mêmes, sinon l'acceptation est refusée (§4.2). **À coder par la mission v3** : aujourd'hui `createEvent` crée encore le grand livre.

La base vérifie les titulaires à l'ouverture et à tout changement : un grand livre ou un compte `A-BANQUE` ou `A-PSP-*` qui n'est pas au nom de la plateforme est refusé (`CL001`). Le champ `issuer` est retiré (ADR-307). Concentration des fonds chez la plateforme : écart accepté (OP-N236) ; production fermée (OP-B3).

**Historique.** Un premier modèle, `LEGACY`, donnait tous les comptes `A-*` au détenteur des fonds et versait par bénéficiaire. Aucun événement réel ne l'a utilisé ; la mission MU l'a retiré, avec la colonne `funds_model` qui les distinguait (ADR-407, ADR-428). Une base qui en contient un grand livre refuse la migration.

## 5. Grand livre et moteur d'écritures

### 5.1 Invariants

Le système tient un grand livre en partie double par **pool de fonds** : une réserve d'argent réel dans une seule devise, avec la liste de tous ceux qui ont un droit sur cet argent.

| # | Invariant | Garanti par |
|---|---|---|
| G1 | Chaque transaction a au moins deux lignes et la somme de ses lignes signées vaut zéro (débit positif, crédit négatif) | `post_transaction` et déclencheur différé `check_balanced` |
| G2 | Un grand livre = un pool = une devise. Une transaction ne traverse jamais deux grands livres | Clés étrangères composites `(ledger_id, …)` |
| G3 | Argent détenu = somme des droits : la somme de tous les comptes d'un grand livre vaut zéro | Vue `ledger_invariant.must_be_zero` |
| G4 | Rien ne s'efface. Une erreur se corrige par une contre-passation (`REVERSAL`) liée à l'original, pour les seuls types qui s'annulent (§5.3) | Déclencheurs `forbid_mutation` sur `posting` et `journal_transaction` |
| G5 | Une clé d'idempotence n'est écrite qu'une fois par grand livre ; la même clé avec un autre contenu est refusée | `UNIQUE (ledger_id, idempotency_key)` et `request_hash` |
| G6 | Montants entiers en unités mineures (`bigint`), jamais de flottant | Types SQL, §5.5 |
| G7 | Un compte non autorisé en négatif ne passe jamais du mauvais côté | Contrôle agrégé par compte dans `post_transaction` ; vue `hot_account_side_check` pour les comptes chauds |
| G8 | Solde en cache = recalcul | Vue `balance_drift` |

Unités mineures : exposant ISO 4217 de la devise (XOF 0, XAF 0, EUR 2, USD 2).

### 5.2 Plan de comptes

Le grand livre ne contient que des comptes d'**argent** (`ASSET`, solde normal débiteur), des comptes de **droits** (`CLAIM`) et un compte d'**attente** (`SUSPENSE`). Les produits et charges d'une partie sont des sous-comptes de ses droits, identifiés par leur `purpose`. Le droit net d'une partie est la somme de ses sous-comptes (vue `party_position`).

Chaque compte est une ligne `account` : `code`, `family`, `purpose`, `owner_party_id`, `wallet_id` (portefeuilles), `participation_id` (commerçants), `normal_side`, `allow_negative`, `hot`. Les comptes DOIVENT être créés à la demande (création du grand livre, activation d'un portefeuille, création d'une participation).

| Code (modèle) | `family` | `purpose` | Titulaire | Granularité | Solde normal | Négatif permis | Chaud |
|---|---|---|---|---|---|---|---|
| `A-PSP-<canal>` | ASSET | `PSP` | Plateforme | Un par canal (Wave, Orange Money, carte) | D | Non | Oui |
| `A-CAISSE-<n>` | ASSET | `CASH_DESK` | Détenteur du guichet | Un par caisse de recharge | D | Non | Non |
| `A-TRANSIT` | ASSET | `CASH_TRANSIT` | Détenteur du guichet | Espèces comptées et totaux « Autre » déclarés, non déposés | D | Non | Non |
| `A-AUTRE-<moyen>` | ASSET | `OTHER_PAYMENT` | Détenteur du guichet | Un par détail de moyen « Autre » et par événement : `WAVE`, `OM`, `TPE`, `VIREMENT`, `DIVERS` ; créé à la demande ; rapproché avec le relevé du compte de réception (§11.3, ADR-351). Jamais créé directement par l'application | D | Non | Non |
| `A-BANQUE` | ASSET | `BANK` | Plateforme | Compte bancaire du pool | D | Non | Non |
| `C-CONVERSION` | SUSPENSE | `CONVERSION` | Aucun | Compte de passage du modèle `PLATFORM` : l'argent reçu y entre, les UV en sortent ; solde nul à la fin de chaque transaction (ADR-313) | D | Non | Non |
| `L-WAL-<id>-P` | CLAIM | `WALLET_PAID` | Festivalier, via `wallet_id` (`owner_party_id` reste NULL) | Un par portefeuille : crédits payés | C | Non | **Jamais** |
| `L-WAL-<id>-X` | CLAIM | `WALLET_PROMO` | Festivalier, via `wallet_id` (`owner_party_id` reste NULL) | Un par portefeuille : crédits offerts | C | Non | **Jamais** |
| `L-MCH-<id>` | CLAIM | `MERCHANT` | Commerçant | Un par participation | C | Oui (droit de place supérieur aux ventes ; compte chaud). Posé par la base à la création | Oui, toujours par défaut (ADR-62) |
| `L-ORG-COM` | CLAIM | `ORG_COM` | Organisateur | Commissions (HT) | C | Non | Oui |
| `L-ORG-PLACE` | CLAIM | `ORG_PLACE` | Organisateur | Droits de place (HT) | C | Non | Non |
| `L-ORG-FFEST` | CLAIM | `ORG_FFEST` | Organisateur | Frais payés par les festivaliers (HT) | C | Non | Non |
| `L-ORG-TVA` | CLAIM | `ORG_TAX` | Organisateur | Taxe collectée, à reverser à l'État | C | Non | Oui |
| `L-ORG-CASSE` | CLAIM | `ORG_CASSE` | Organisateur | Part de casse de l'organisateur | C | Oui (historique ; sans négatif à la création, ADR-309) | Non |
| `L-ORG-CAUTION` | CLAIM | `ORG_DEPOSIT` | Organisateur | Cautions détenues, dues aux détenteurs | C | Non | Non |
| `L-ORG-CAUTION-ACQ` | CLAIM | `ORG_DEPOSIT_FORFEIT` | Organisateur | Cautions acquises (bracelets non rendus) | C | Non | Non |
| `L-ORG-PROMO` | CLAIM (contrepartie) | `ORG_PROMO` | Organisateur | Financement des crédits offerts | D | Oui | Non |
| `L-ORG-FPSP` | CLAIM (contrepartie) | `ORG_FPSP` | Organisateur | Frais PSP supportés | D | Oui | Oui |
| `L-ORG-FPREST` | CLAIM (contrepartie) | `ORG_FPREST` | Organisateur | Frais du partenaire (TTC) | D | Oui | Non |
| `L-ORG-PERTES` | CLAIM (contrepartie) | `ORG_PERTES` | Organisateur | Pertes : fraude, écarts de caisse | D | Oui | Non |
| `L-ORG-CREANCES` | CLAIM (contrepartie) | `ORG_RECEIVABLE` | Organisateur | Dettes de commerçants transférées à l'organisateur, recouvrées hors système | D | Oui | Non |
| `L-ORG-VERS` | CLAIM (contrepartie) | `ORG_VERS` | Organisateur | Versements initiés vers l'organisateur | D | Oui | Non |
| `L-OPE-FRAIS` | CLAIM | `OPE_FRAIS` | Partenaire | Frais facturés (HT) | C | Non | Non |
| `L-OPE-TVA` | CLAIM | `OPE_TAX` | Partenaire | Taxe collectée | C | Non | Non |
| `L-OPE-CASSE` | CLAIM | `OPE_CASSE` | Partenaire | Part de casse du partenaire | C | Oui (historique ; sans négatif à la création, ADR-309) | Non |
| `L-OPE-FPSP` | CLAIM (contrepartie) | `OPE_FPSP` | Partenaire | Frais PSP supportés, si `psp_fee_bearer = OPERATOR` | D | Oui | Oui |
| `L-OPE-PERTES` | CLAIM (contrepartie) | `OPE_PERTES` | Partenaire | Pertes supportées (hors ligne, écarts de caisse), selon le contrat | D | Oui | Non |
| `L-OPE-REDEV` | CLAIM (contrepartie) | `OPE_REDEV` | Partenaire | Redevance due à la plateforme | D | Oui | Non |
| `L-OPE-VERS` | CLAIM (contrepartie) | `OPE_VERS` | Partenaire | Versements initiés vers le partenaire | D | Oui | Non |
| `L-PLT-REDEV` | CLAIM | `PLT_REDEV` | Plateforme | Redevance (HT) | C | Non | Non |
| `L-PLT-TVA` | CLAIM | `PLT_TAX` | Plateforme | Taxe collectée | C | Non | Non |
| `L-PLT-VERS` | CLAIM (contrepartie) | `PLT_VERS` | Plateforme | Versements initiés vers la plateforme | D | Oui | Non |
| `L-LEGAL-CASSE` | CLAIM | `LEGAL_BREAKAGE` | Aucun (destination légale) | Casse due à un compte légal, si `breakage_destination = LEGAL_ACCOUNT` | C | Oui (historique ; sans négatif à la création, ADR-309) | Non |
| `L-VERS-ENCOURS` | CLAIM | `PAYOUT_PENDING` | Aucun (transit) | Versements initiés, non confirmés | C | Non | Non |
| `S-ATTENTE` | SUSPENSE | `SUSPENSE` | Aucun | Anomalies en cours d'analyse | D | Oui ; DOIT revenir à 0 avant `SETTLING` | Non |

Le déclencheur de création des comptes (`account_merchant_hot`) ne force que les comptes `MERCHANT` (chauds, négatif permis), quelle que soit la valeur demandée ; les comptes de casse sont créés sans négatif (ADR-309, ADR-411). La colonne « Titulaire » donne `owner_party_id` : les comptes « Aucun » (et les portefeuilles) sont contrôlés compte par compte à la clôture, les autres par partie (§12.1).

**Comptes chauds.** Un compte `hot` n'a ni solde en cache ni verrou : son solde se calcule à la lecture et son sens est contrôlé périodiquement (vue `hot_account_side_check`). Un portefeuille NE DOIT JAMAIS être chaud (contrainte de la base). Un compte chaud doit être autorisé en négatif, sauf les comptes d'argent et les comptes `ORG_*`, `OPE_*`, `PLT_*` (contrainte de la base). Changer `hot` après coup est permis : en passant de chaud à froid, le solde en cache est recalculé depuis les lignes ; de froid à chaud, il est supprimé (déclencheur `account_hot_switch`). Un stand à très fort volume PEUT avoir un compte commerçant par terminal, agrégés dans les rapports.

### 5.3 Types de transaction

`journal_transaction.type` est une **liste fermée**, imposée par une contrainte `CHECK`. Ajouter un type exige une migration, un schéma d'écriture dans ce tableau et des tests. La contrainte, posée `NOT VALID`, admet encore `WALLET_REFUND` et `BREAKAGE_REVERSAL` pour les lignes passées ; `post_transaction` les refuse (`CL001`, §14.3, ADR-302, ADR-411).

| Type | Quand | Débit | Crédit | Règles |
|---|---|---|---|---|
| `TOPUP` | Recharge mobile money ou carte confirmée par le PSP | `A-PSP-<canal>` (brut) | `L-WAL-P` | Source `PSP_WEBHOOK`. Même transaction : ligne de frais PSP, débit du payeur (`L-ORG-FPSP` ou `L-OPE-FPSP`), crédit `A-PSP-<canal>`. Si `psp_fee_bearer = CUSTOMER` : crédit `L-WAL-P` du net, crédit `L-ORG-FFEST` + `L-ORG-TVA` des frais |
| `TOPUP_CASH` | Recharge en espèces | `A-CAISSE-<n>` | `L-WAL-P` ; **interdite dans un lot hors ligne** (`OFFLINE_NOT_ALLOWED`, ADR-137, ADR-307) ; au-delà d'un plafond : refusée (`CL008`, `422 WALLET_LIMIT_EXCEEDED`), sans découpage ni reste (ADR-302, ADR-309) | Rattachée à une session de caisse. **Marge de recharge** = `wallet_topup_headroom(portefeuille, occurred_at)` : montant qu'une recharge peut encore créditer au regard du plafond de solde et du plafond mensuel (NULL = aucun plafond). `occurred_at` est obligatoire (V2, passerelle : date corrigée). La fonction verrouille le solde du portefeuille jusqu'à la fin de la transaction : elle DOIT être appelée dans la même transaction que l'écriture, qui est refusée en entier au-delà de la marge. Elle ne s'annule que sous correction (§11.2, ADR-475). |
| `TOPUP_OTHER` | Achat d'UV au guichet payé hors du système, moyen « Autre » (Wave, Orange Money, carte sur TPE, virement, divers ; ADR-351, §8.5) | `A-AUTRE-<moyen>` | `L-WAL-P`, via `C-CONVERSION` | Source `ONLINE` seule : refusée sinon (`CL093`, `409 OTHER_PAYMENT_NOT_ALLOWED`), donc jamais hors ligne ni au rejeu de la passerelle. Rattachée à la session de caisse ouverte de l'auteur. Plafonds de §6.3 comme `TOPUP_CASH`, sans découpage (`CL008`). Au-dessus de `event.other_payment_proof_threshold`, une preuve (`CL094`, `422 OTHER_PAYMENT_PROOF_REQUIRED`) ; au-dessus de `event.other_payment_supervisor_threshold`, l'approbation d'un superviseur distinct de l'auteur (`CL095`, `403 APPROVAL_REQUIRED`). Refusée dès `CLOSING`, comme `TOPUP_CASH`. Entre dans l'assiette `TOPUP_AMOUNT` (§5.6) et dans la couverture de l'émission |
| `PROMO_CREDIT` | Crédits offerts (staff, invités, lot préchargé) | `L-ORG-PROMO` | `L-WAL-X` | Financés dès l'émission. Préchargement d'un lot : une transaction par bracelet, à son activation, clé `preload:<bracelet>:<n° de rattachement>` (§7.7) |
| `PROMO_EXPIRY` | Crédits offerts non utilisés à l'échéance | `L-WAL-X` | `L-ORG-PROMO` | Solde intégral du compte offert |
| `ACTIVATION_FEE` | Premier crédit payé du rattachement d'un support, si l'événement a un frais (ADR-441) | `L-WAL-P` | `L-ORG-FFEST` (HT) + `L-ORG-TVA` | Une transaction par bracelet, clé `activation-fee:<bracelet>:<n° de rattachement>`, dans la transaction du crédit (§5.4). Une caution n'est pas un frais (voir `DEPOSIT_*`) |
| `DEPOSIT_TAKEN` | Caution encaissée | Mode C : `L-WAL-P` ; mode D : `A-CAISSE-<n>` ou `A-PSP-<canal>` | `L-ORG-CAUTION` | Écrite par `take_deposit` ; mode C : sur le premier crédit payé (§7.9) ; solde insuffisant : aucune écriture, aucune nouvelle caution `DUE` (ADR-441) |
| `DEPOSIT_REFUNDED` | Bracelet rendu | `L-ORG-CAUTION` | Mode C : `L-WAL-P` ; mode D : `A-CAISSE` ou `A-PSP` | Écrite par `refund_deposit` |
| `DEPOSIT_FORFEITED` | Lot clos, bracelet jamais rendu | `L-ORG-CAUTION` | `L-ORG-CAUTION-ACQ` | Écrite par `forfeit_deposit` |
| `PURCHASE` | Vente (en ligne, hors ligne synchronisée, passerelle) | `L-WAL-X` puis `L-WAL-P` selon `spend_order` ; hors ligne, part non couverte en `S-ATTENTE` | `L-MCH` | Même transaction : commission, débit `L-MCH` (TTC), crédit `L-ORG-COM` (HT) + `L-ORG-TVA`. Aucune ligne de commission si le taux vaut 0 |
| `REVERSAL` | Annulation d'une transaction | Inverse exact des lignes d'origine | | `reverses_id` obligatoire (contrainte). Jamais de recalcul. Non soumise au plafond de solde (§6.3). Seules s'annulent une vente (`PURCHASE`, avec la résolution de son manque), un achat « Autre » (`TOPUP_OTHER`) tant que sa session de caisse est `OPEN`, une recharge en espèces (`TOPUP_CASH`) sous correction seulement (§11.2, ADR-475), une perte « Autre » (`ADJUSTMENT`) sous la preuve de deux personnes seulement (§11.3, ADR-477), et une résolution d'anomalie avec sa vente ; toute autre annulation, celle d'un autre `ADJUSTMENT` et annulation d'annulation comprises, est refusée par la base (ADR-447, ADR-475, ADR-477). |
| `PITCH_FEE` | Droit de place, à la clôture | `L-MCH` (TTC) | `L-ORG-PLACE` (HT) + `L-ORG-TVA` | Selon `merchant_participation.pitch_fee_mode` (§12.1) : montant total (`DEDUCT_OR_DEBT`), plafonné au solde du commerçant (`DEDUCT_CAPPED`), ou aucune écriture (`PREPAID`) |
| `MERCHANT_DEBT_TRANSFER` | Clôture, commerçant en solde négatif (droit de place supérieur aux ventes, mode `DEDUCT_OR_DEBT`) | `L-ORG-CREANCES` | `L-MCH` | Ramène le commerçant à 0 ; la dette devient une créance de l'organisateur, recouvrée hors système ; relevé « reste dû » envoyé au commerçant |
| `OPERATOR_FEE` | Frais du partenaire | `L-ORG-FPREST` (TTC) | `L-OPE-FRAIS` (HT) + `L-OPE-TVA` | En temps réel ou à la clôture selon la règle. Plus de régularisation de sens inverse : sans remboursement, `NET_OF_REFUNDS` vaut `GROSS` (§5.6) |
| `PLATFORM_FEE` | Redevance de la plateforme, si `IN_POOL` | `L-OPE-REDEV` (TTC) | `L-PLT-REDEV` (HT) + `L-PLT-TVA` | Assiette : frais HT du partenaire |
| `ANOMALY_RESOLUTION` | Décision sur une anomalie | `L-ORG-PERTES` ou `L-OPE-PERTES`, selon `offline_loss_bearer` | `S-ATTENTE` | Source `BACKOFFICE` obligatoire (contrainte), deux personnes |
| `CASH_CLOSE` | Fermeture d'une session de caisse | `A-TRANSIT` (espèces comptées + totaux « Autre » déclarés) + `L-ORG-PERTES` ou `L-OPE-PERTES` si manque | `A-CAISSE-<n>` (théorique), `A-AUTRE-<moyen>` (total attendu de la session, pour chaque moyen) | Surplus : sens inverse. Payeur selon `cash_diff_bearer`. L'écart est la somme des théoriques moins la somme des comptés et déclarés (§11.2) |
| `CASH_DEPOSIT` | Dépôt des espèces en banque | `A-BANQUE` | `A-TRANSIT` | |
| `DESK_DEBT_TO_OPERATOR` | Passage en créance d'une dette du guichet non versée (ADR-313) | `L-OPE-PERTES` | `A-TRANSIT` | Source `BACKOFFICE`, demande `DESK_DEBT_WRITEOFF` approuvée par deux `PLATFORM_ADMIN` ; refusée avant `ends_at` + `desk_debt_writeoff_delay_days` (15 jours, provisoire, §17.2) (`CL019`) ; montant = reste dû (`desk_debt.outstanding`) |
| `PSP_SETTLEMENT` | Virement net d'un PSP sur le compte bancaire de la plateforme | `A-BANQUE` | `A-PSP-<canal>` | Source `BACKOFFICE`, demande `PSP_SETTLEMENT` approuvée par deux `PLATFORM_ADMIN` (ADR-429) ; jamais au-delà du solde du PSP (`CL007`) ; `LIVE` et `RECONCILING` seulement (§12.1) ; rapproché avec le relevé de la banque et celui du PSP (§11.3) |
| `CHARGEBACK` | Contestation d'une recharge par carte | `L-WAL-P` (jusqu'au solde) + compte de pertes de la partie désignée par `contract.chargeback_bearer` (`L-ORG-PERTES` par défaut, ou `L-OPE-PERTES`) pour le reste | `A-PSP-<canal>` | Portefeuille bloqué si le solde ne suffit pas (ADR-77). Une contestation reçue après le verrouillage n'est écrite nulle part : refus `CL003`, webhook gardé (OP-N222, mission H) |
| `BREAKAGE` | Première étape du règlement (`SETTLING`), ou restitution d'un bracelet au guichet de retour (§7.9) | `L-WAL-P` | `L-ORG-CASSE` + `L-OPE-CASSE`, ou `L-LEGAL-CASSE` | Casse définitive, jamais annulée (ADR-302) ; partage selon `breakage_organizer_bps` (§5.5) ; destination bornée par la loi ; un portefeuille à zéro n'écrit rien. Clés : `closing:<événement>:breakage…` (règlement), `breakage:<portefeuille>:<n° de rattachement>` (guichet) |
| `PAYOUT_INITIATED` | Ordre de versement | `L-MCH`, `L-*-VERS` ou `L-LEGAL-CASSE` | `L-VERS-ENCOURS` | Montant ≤ droit net ; le droit est gelé |
| `PAYOUT_CONFIRMED` | Confirmation de la banque ou du PSP | `L-VERS-ENCOURS` | `A-BANQUE` ou `A-PSP` | L'argent ne quitte le pool qu'ici |
| `PAYOUT_FAILED` | Échec du versement | `L-VERS-ENCOURS` | Compte d'origine | Le droit est recrédité |
| `ADJUSTMENT` | Correction manuelle | Selon le cas | Selon le cas | Source `BACKOFFICE` obligatoire (contrainte), deux personnes, motif. Cas admis : vente tardive (§12.1), indemnisation d'un commerçant (§9.6), perte « Autre », simple ou groupée (§11.3) ; bornes en §3.4 (ADR-433). Après le versement unique, la résolution d’une vente tardive ou d’une indemnisation écrit un second `ADJUSTMENT`, à somme nulle, par la base (ADR-444, §11.4) |

**Achats d'UV en modèle `PLATFORM` (ADR-313).** `TOPUP`, `TOPUP_CASH` et `TOPUP_OTHER` s'écrivent en deux temps
dans **une** transaction : l'argent reçu (`A-PSP-<canal>`, `A-CAISSE-<n>` ou `A-AUTRE-<moyen>`) est crédité à
`C-CONVERSION`, puis `C-CONVERSION` est débité vers `L-WAL-P`, au taux fixe 1 UV = 1 FCFA (base XOF,
ADR-275). Les frais PSP restent hors de `C-CONVERSION`. Une garde de fin de transaction
(`post_transaction`, `CL001` « Conversion en UV : écriture incomplète ») refuse : (1) un
`C-CONVERSION` non soldé ; (2) un `TOPUP`, `TOPUP_CASH` ou `TOPUP_OTHER` dont les crédits de `L-WAL-P` ne sont pas
égaux aux débits de `C-CONVERSION` ; (3) un type autre que `TOPUP`, `TOPUP_CASH`, `TOPUP_OTHER` ou `REVERSAL` qui
touche `C-CONVERSION` ; (4) un `TOPUP`, `TOPUP_CASH` ou `TOPUP_OTHER` qui ne fait pas entrer l'argent par le débit
d'un compte `ASSET` de la même transaction (« UV sans argent reçu »). Un solde net non nul de
`C-CONVERSION` est refusé plus tôt par le contrôle de solde par compte (`CL007`). Un `CASH_DEPOSIT`
ne crée jamais d'UV. Le contrôle de couverture de l'émission (`issuance_coverage`) compte `TOPUP_OTHER` avec `TOPUP` et
`TOPUP_CASH`.

Sources (`journal_transaction.source`) : `ONLINE`, `OFFLINE_SYNC`, `EDGE_SYNC`, `PSP_WEBHOOK`, `BATCH`, `BACKOFFICE`. Une écriture `BACKOFFICE` DOIT avoir un auteur `created_by` non nul et un valideur `approved_by` non nul et différent de l'auteur (contrainte). `ANOMALY_RESOLUTION` et `ADJUSTMENT` sont toujours de source `BACKOFFICE` (contrainte).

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

Exceptions : quatre fonctions SQL construisent elles-mêmes leurs lignes et appellent `post_transaction`. Elles sont les constructeurs de leurs types, avec des clés d'idempotence internes. L'API enregistre la clé `Idempotency-Key` de la requête dans son magasin d'idempotence (§14, S21) et appelle la fonction une fois.

| Fonction | Type | Clé interne |
|---|---|---|
| `take_deposit` | `DEPOSIT_TAKEN` | `deposit:<bracelet>:<n° de rattachement>` |
| `refund_deposit` | `DEPOSIT_REFUNDED` | `deposit-refund:<bracelet>:<n>` |
| `forfeit_deposit` | `DEPOSIT_FORFEITED` | `deposit-forfeit:<bracelet>:<n>` |
| `preload_media` | `PROMO_CREDIT` | `preload:<bracelet>:<n>` |

1. **Recevoir la commande** : type, clé d'idempotence, heure réelle (`occurred_at`), source, terminal, support, montant brut, devise.
2. **Figer la configuration** en vigueur à `occurred_at` : règles de frais, taux de taxe, contrat, plafonds. Enregistrer `config_version_id`.
3. **Lire les soldes nécessaires**, seulement pour répartir un débit de portefeuille entre crédits offerts et payés, ou pour une vente hors ligne synchronisée.
4. **Calculer, dans cet ordre** : montant brut ; répartition offerts / payés ; frais TTC de chaque règle ; taxe extraite de chaque frais ; frais PSP.
5. **Appeler `post_transaction`** avec toutes les lignes. La fonction contrôle l'intégrité (liste ci-dessous). Elle NE contrôle PAS la répartition offerts / payés ni les montants des frais : ces calculs relèvent du constructeur et de ses tests. L'exactitude d'une annulation (inverse exact des lignes d'origine) DOIT être exigée par la base au `COMMIT` (ADR-447). Seules s'annulent une vente (`PURCHASE`, avec la résolution de son manque), un achat « Autre » (`TOPUP_OTHER`) tant que sa session de caisse est `OPEN`, une recharge en espèces (`TOPUP_CASH`) sous correction seulement (§11.2, ADR-475), une perte « Autre » (`ADJUSTMENT`) sous la preuve de deux personnes seulement (§11.3, ADR-477), et une résolution d'anomalie avec sa vente ; toute autre annulation, celle d'un autre `ADJUSTMENT` et annulation d'annulation comprises, est refusée par la base (ADR-447, ADR-475, ADR-477). Une écriture `PAYOUT_*` DOIT correspondre à un ordre de versement, et seuls ces types écrivent sur `L-VERS-ENCOURS` (ADR-448). Les comptes admis pour chaque autre type DOIVENT être contrôlés par la base (ADR-449 : à coder (FE)).
6. **Rendre le résultat** : identifiant de transaction (nouveau, ou existant si rejeu identique), ou erreur métier stable (§5.7).

Signature : `post_transaction(p_ledger, p_type, p_key, p_occurred, p_source, p_lines, p_event, p_reverses, p_created_by, p_approved_by, p_config_version, p_device, p_media, p_metadata)`. Les huit derniers paramètres sont facultatifs. `p_metadata` (JSON) porte notamment `device_occurred_at` (§9.6) ; une écriture `EDGE_SYNC` DOIT y porter `origin_key`, `origin_occurred_at` et `origin_mode` (`ONLINE_EDGE` ou `OFFLINE`), pour garder la source et l'heure d'origine. Entre les étapes 0 et 1, deux gardes refusent une source `EDGE_SYNC` hors des enveloppes de la passerelle (`42501`) et un type retiré (`CL001`) (ADR-302, ADR-411). Elle fait, dans l'ordre :

```text
0. assert_tenant(ledger)                          le grand livre appartient au partenaire de la session
1. lignes : au moins 2, somme = 0, aucun montant nul        sinon VALIDATION_FAILED
   h = sha256 hex(type | event | reverses | device | media | lignes)   empreinte du contenu (request_hash)
2. verrou PARTAGÉ d'autorité de débit (pg_advisory_xact_lock_shared, par grand livre)
3. INSERT journal_transaction … ON CONFLICT (ledger, key) DO NOTHING
     conflit, même h      -> renvoyer la transaction existante
     conflit, h différent -> IDEMPOTENCY_KEY_REUSED
4. grand livre LOCKED -> LEDGER_LOCKED ; CLOSING et source ONLINE et type TOPUP/TOPUP_CASH/PURCHASE -> EVENT_CLOSING
   occurred_at <= locked_until -> PERIOD_CLOSED
   debit_authority = EDGE et débit de portefeuille hors EDGE_SYNC -> DEBIT_AUTHORITY_EDGE
5. chaque compte : de ce grand livre et actif        sinon VALIDATION_FAILED
6. verrouiller les soldes en cache (comptes non chauds) dans l'ordre des identifiants
7. par compte : solde + somme de SES lignes du bon côté, sauf allow_negative   sinon INSUFFICIENT_FUNDS
8. INSERT posting (line_no dans l'ordre reçu) ; mise à jour des caches
9. check_wallet_limits (plafonds réglementaires, §6.3)
10. au COMMIT : déclencheur différé check_balanced
```

**Premier crédit payé d'un rattachement (ADR-441).** Les frais d'activation, puis la caution de mode C, sont pris sur le premier crédit **payé** (`TOPUP`, `TOPUP_CASH`, `TOPUP_OTHER`) du rattachement du bracelet, dans la même transaction que ce crédit : tout est écrit, ou rien. Les crédits offerts ne les paient jamais.

- La marque « premier crédit payé passé » est portée par le rattachement (`media_assignment.activation_settled_at`) et relue sous verrou. Le remplacement d'un bracelet la reprend ; un nouveau rattachement (réemploi `POOL`) repart sans elle. Elle est posée au premier crédit payé même quand rien n'est dû : une règle ouverte ensuite ne s'applique pas à ce rattachement.
- La bonne recharge d'une correction (§11.2, ADR-475) ne reprend ni frais d'activation ni caution : ils ont été pris sur la recharge erronée et restent dus.
- Le crédit doit couvrir la somme due par tous les bracelets du portefeuille qui attendent leur premier crédit. Sinon il est refusé (`422 TOPUP_BELOW_MINIMUM`, avec `minimum_amount`), rien n'est écrit. Le minimum est donné avant la saisie (`minimum_first_credit`) par la lecture d'un bracelet et par `GET /me/wallets`.
- Bracelet rattaché à un portefeuille déjà chargé : tout est pris au rattachement si le solde payé couvre frais et caution ensemble ; sinon rien, et la recharge suivante doit les couvrir.
- Recharge PSP : refusée à la demande sous le minimum, avant d'appeler le partenaire. Encaissée pendant l'événement mais devenue trop faible (règle changée entre-temps) : rien n'est écrit, la recharge passe `FAILED` (`BELOW_MINIMUM`) et une anomalie `PSP_TOPUP_NOT_CREDITED` porte le montant à rendre. Si la notification est renvoyée et que le minimum est alors atteint ou déjà payé, le crédit est écrit et l'anomalie fermée dans la même transaction ; une anomalie déjà fermée n'est jamais suivie d'un crédit (OP-N416).
- Seuls les bracelets utilisables (`ACTIVE`) comptent : un bracelet bloqué ou perdu n'entre pas dans le minimum et rien n'est pris pour lui. Débloqué ou remplacé, ses frais et sa caution sont de nouveau dus à la recharge suivante.
- Frais d'activation et caution de mode C, frais du moyen de paiement compris s'ils sont au festivalier, ne dépassent jamais le plafond anonyme de l'événement : le réglage qui l'entraînerait (règle de frais, caution d'un lot, profil de législation de l'événement) est refusé (`422 VALIDATION_FAILED`), quel que soit celui changé en dernier.
- Verrous, dans cet ordre pour tous les chemins : les bracelets du portefeuille par identifiant croissant, le verrou d'activation du portefeuille, puis les soldes.
- Crédit PSP confirmé après la fin des ventes (`CLOSING`) : crédité en entier, sans frais, sans caution, sans minimum. Aucune écriture n'est ajoutée à la matrice des statuts.
- Autorité de débit à la passerelle (`EDGE`) : rien n'est pris ni réclamé ; la marque reste à payer (dette OP-N415).
- Lancement : la migration `0160` ferme les règles de frais de portée `EVENT` déjà enregistrées, sans effet jusque-là, et ne tient pour passé le premier crédit que d'un rattachement qui a reçu un crédit payé depuis qu'il existe (un remplacement prolonge celui de l'ancien bracelet). Une seule règle de frais d'activation est en vigueur par événement.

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
| 11 | Casse 20 000, organisateur 80 % | 16 000 organisateur + 4 000 partenaire |
| 12 | Casse 999, organisateur 33,33 % | 333 + 666 |
| 13 | Vente 1 000 ; 400 offerts et 5 000 payés ; offerts d'abord ; sans commission | `L-WAL-X` +400, `L-WAL-P` +600, `L-MCH` −1 000 |
| 14 | Vente hors ligne 9 000 synchronisée, solde 6 000, commission 12 %, taxe 18 % | `L-WAL-P` +6 000, `S-ATTENTE` +3 000, `L-MCH` −9 000 et +1 080, `L-ORG-COM` −915, `L-ORG-TVA` −165 |
| 15 | Frais du partenaire 3 % sur 100 000 de recharges payées | 3 000, un seul arrondi |
| 16 | Redevance 20 % des frais HT 5 085, taxe 18 % | 1 017 TTC : 862 HT + 155 taxe |
| 17 | Vente en ligne 7 000 avec 5 400 disponibles | Refus `INSUFFICIENT_FUNDS`, aucune écriture |
| 18 | Deux droits de place 15 000 + 10 000 TTC dans une transaction, taxe 18 % | Taxe extraite une fois sur 25 000 : 21 186 HT + 3 814 taxe |
| 19 | Vente hors ligne 9 000 synchronisée ; 2 000 offerts et 5 000 payés ; offerts d'abord ; sans commission | `L-WAL-X` +2 000, `L-WAL-P` +5 000, `S-ATTENTE` +2 000, `L-MCH` −9 000 |

### 5.6 Règles de frais

Tous les frais utilisent la table `fee_rule`, pour les quatre flux : plateforme → partenaire, partenaire → organisateur, organisateur → commerçant, frais festivalier.

| Champ | Rôle |
|---|---|
| `scope_type`, `scope_id` | `PLATFORM_CONTRACT`, `OPERATOR_CONTRACT`, `EVENT`, `PARTICIPATION` |
| `payer_purpose`, `beneficiary_purpose` | Comptes débité et crédité, par exemple `ORG_FPREST` → `OPE_FRAIS` |
| `basis` | `TOPUP_AMOUNT`, `SALE_AMOUNT`, `PER_MEDIA`, `PER_TERMINAL_DAY`, `PER_REFUND` (valeur historique, sans remboursement elle ne produit aucun frais), `FIXED`, `FEE_AMOUNT` (redevance calculée sur des frais) |
| `rate_bps`, `fixed_amount`, `min_amount`, `max_amount` | Calcul (§5.5) |
| `tax_code`, `tax_inclusive` | Code de taxe du profil de législation ; `true` = montant calculé TTC (défaut) |
| `trigger` | `REALTIME` (lignes dans la transaction déclencheuse) ou `CLOSING` (calcul à la clôture) |
| `valid_from`, `valid_to`, `version` | Une règle ne se modifie pas ; elle se remplace |

La portée `EVENT` est la règle de frais d'activation : `WALLET_PAID` → `ORG_FFEST`, assiette `PER_MEDIA`, `REALTIME`, montant fixe positif sans taux, minimum ni plafond (ADR-441).

L'assiette `TOPUP_AMOUNT` compte les recharges **payées** (`TOPUP`, `TOPUP_CASH`, `TOPUP_OTHER`), jamais les crédits offerts, ni une recharge en espèces annulée (§11.2, ADR-475). Le champ `contract.operator_fee_basis` (ADR-68) reste au contrat : `GROSS` (défaut), ou `NET_OF_REFUNDS`, valeur historique qui vaut `GROSS` puisqu'aucun remboursement n'existe plus (ADR-309) :

- `GROSS` (défaut) : recharges payées brutes ;
- `NET_OF_REFUNDS` : recharges payées brutes, comme `GROSS`. La régularisation de sens inverse (étape `OPERATOR_FEE_REGULARIZATION`) est retirée du cycle de clôture ; la variante `regularization` de `fees.ts` reste dans le code sans appelant (OP-N228).

La taxe sur les ventes des commerçants eux-mêmes ne passe pas par le pool : chaque commerçant la déclare à partir de son relevé.

### 5.7 Erreurs métier du moteur

Chaque refus de la base a un SQLSTATE propre. L'API DOIT traduire le SQLSTATE (jamais le texte du message) en code stable `ProblemCode` (RFC 9457), et NE DOIT JAMAIS renvoyer le message SQL brut.

| Situation | SQLSTATE | `ProblemCode` | Effet |
|---|---|---|---|
| Même clé, même contenu | aucun | aucun | Renvoie la transaction existante (en-tête `Idempotency-Replayed: true`) |
| Toute donnée invalide refusée par la base : lignes (moins de deux, montant nul, déséquilibre, y compris au `COMMIT` par `check_balanced`), compte inconnu, inactif ou d'un autre grand livre, en-tête de snapshot invalide, lot incomplet ou déjà rejeté, empreinte invalide, délai négatif | `CL001` | `VALIDATION_FAILED` | Refus ; erreur de programmation, alerte |
| Même clé, autre contenu | `CL002` | `IDEMPOTENCY_KEY_REUSED` | Refus et alerte |
| Grand livre verrouillé (aucune exception, ADR-309) | `CL003` | `LEDGER_LOCKED` | Refus |
| Grand livre en clôture, recharge ou vente en ligne | `CL004` | `EVENT_CLOSING` | Refus |
| Date dans une période close | `CL005` | `PERIOD_CLOSED` | Refus |
| Débit central pendant l'autorité de la passerelle | `CL006` | `DEBIT_AUTHORITY_EDGE` | Refus ; le terminal se tourne vers la passerelle |
| Solde insuffisant (compte du mauvais côté) | `CL007` | `INSUFFICIENT_FUNDS` | Refus en ligne ; hors ligne, la part non couverte va en `S-ATTENTE` |
| Plafond de solde dépassé (`TOPUP`, `TOPUP_CASH`, `TOPUP_OTHER`, `ADJUSTMENT`) | `CL008` | `WALLET_LIMIT_EXCEEDED` | Refus |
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
| Bracelet, lot ou caution dans un état qui ne permet pas l'action (restitution avec caution ou espèces dues, remplacement par un bracelet non neuf, lot sans préchargement, plus de 500 cautions à la clôture d'un lot, aucune espèce due…) | `CL020` | `MEDIA_STATE_INVALID` | Refus ; le détail nomme l'état |
| Numéro de séquence ou lot au-delà de `contiguous_acked_seq + max_seq_jump()` (10 000) | `CL021` | `SEQ_OUT_OF_RANGE` | Refus, sans anomalie ; terminal défaillant ou message forgé, alerte |
| Passage (`tap_id`) déjà utilisé par une autre écriture, ou écriture `ONLINE` plus de `tap_replay_window_seconds` après la lecture | `CL022` | `TAP_UNUSABLE` | Refus ; le terminal relit le bracelet |
| Demande d'approbation expirée, déjà décidée, ou décidée par son auteur ; passage d'état ou modification interdits (`decide_approval_request`, garde de `approval_request`) | `CL023` | `APPROVAL_INVALID` (409) | Refus ; une demande expirée passe `EXPIRED` (la fonction renvoie NULL, l'API répond 409) ; l'auteur refait une demande si besoin |
| *(retiré)* `CL024`, annulation de casse ou réclamation tardive hors bornes (`check_late_claim` supprimée) | `CL024` | — | Code réservé, jamais réutilisé |
| Session de vendeur absente, close, expirée, ouverte sur un autre terminal, ou vendeur désactivé ou bloqué | `CL032` | `VENDOR_SESSION_INVALID` (409) | Refus ; ouvrir une nouvelle session |
| Lignes de vente refusées : article inconnu, inactif ou d'un autre point de vente ; prix ou taux ni courant ni servi au terminal ; somme différente du montant | `CL034` | `SALE_LINES_INVALID` (422) | En ligne : refus ; le terminal se resynchronise. Hors ligne : vente acceptée avec une anomalie (§9.6) |
| Transaction déjà annulée (contrainte `journal_transaction_reverses_once`) | `CL035` | `ALREADY_REVERSED` (409) | Refus |
| Transaction non annulable : type, vendeur ou terminal différent | `CL036` | `REVERSAL_NOT_ALLOWED` (422) | Refus |
| Délai d'annulation du terminal dépassé (`reversal_window_minutes`, §9.8) | aucun (contrôle de l'API) | `REVERSAL_WINDOW_EXPIRED` (409) | Refus |
| Jeton de QR client inconnu, expiré, déjà utilisé, annulé ou d'un autre événement | aucun | `QR_TOKEN_INVALID` (422) | Refus ; réponse unique, sans dire lequel des cas |
| Vente ou annulation reçue en synchronisation alors que l'événement est en `SETTLING` ou au-delà (ADR-49) | aucun | `SYNC_DEADLINE_PASSED` | Raison de rejet de l'opération du lot, anomalie `LATE_OFFLINE_SYNC` ; le commerçant reste garanti par une écriture du back-office (`sync_protocol.md` §7.2) |
| Achat « Autre » de source autre que `ONLINE` (hors ligne, passerelle) | `CL093` | `OTHER_PAYMENT_NOT_ALLOWED` (409) | Refus |
| Achat « Autre » au-dessus du seuil de preuve, sans preuve | `CL094` | `OTHER_PAYMENT_PROOF_REQUIRED` (422) | Refus |
| Achat « Autre » au-dessus du seuil du superviseur, sans approbation, ou approuvé par son auteur | `CL095` | `APPROVAL_REQUIRED` (403) | Refus |
| Comptage ou fermeture sans total déclaré pour un moyen « Autre » utilisé | `CL096` | `OTHER_COUNT_MISSING` (409) | Refus |
| Photo de reçu qui n'est ni JPEG ni PNG, ou de plus de 2 Mio décodés | aucun (contrôle de l'API) | `RECEIPT_INVALID` (422) | Refus |
| Caution d'un lot changée après la publication de l'événement (aujourd'hui : après sa sortie de `DRAFT`, §7.9) | `CL097` | `DEPOSIT_FROZEN` (409) | Refus |
| Casse confirmée différente du solde payé réel à la restitution | aucun (contrôle de l'API) | `BREAKAGE_MISMATCH` (409) | Refus, rien n'est écrit |
| Solde payé restant sans `confirmed_breakage` à la restitution | aucun (contrôle de l'API) | `BREAKAGE_CONFIRMATION_REQUIRED` (422) | Refus, rien n'est écrit |
| Rendu d'une caution de mode C (`FROM_BALANCE`) | aucun (contrôle de l'API) | `DEPOSIT_NOT_REFUNDABLE` (409) | Refus, rien n'est écrit |
| Transition de versement interdite (`PREPARED`, `BLOCKED`, `INITIATED`…), ou `requestPayoutBatch` pour le bénéficiaire `OPERATOR` sur un grand livre `PLATFORM` | `CL098` | `PAYOUT_TRANSITION_REFUSED` (409) | Refus |
| Résultat de versement validé par la personne qui l'a saisi | `CL099` | `PAYOUT_SAME_PERSON` (409) | Refus |
| Retrait d'un jour fermé passé ou qui a servi à dater un versement préparé | `CL100` | `CLOSED_DAY_LOCKED` (409) | Refus |
| Redevance payée sans versement `PLATFORM` confirmé du même événement et du même montant, ou déjà liée | `CL101` | `ROYALTY_PAYOUT_MISMATCH` (409) | Refus |
| Virement d'un PSP dont la référence est déjà enregistrée pour ce grand livre et ce PSP (§11.3) | `CL103` | `CONFLICT_STATE` (409) | Refus, rien n'est écrit |
| Virement d'un PSP sans demande approuvée correspondante, ou dont l'écriture ne correspond pas à la demande | `CL104` | `CONFLICT_STATE` (409) | Refus, rien n'est écrit |
| Objet d'un autre partenaire, ou inexistant | `P0002` (`no_data_found`) | `NOT_FOUND` | Même réponse dans les deux cas, sans détail |
| Écriture manuelle sans seconde personne, type inconnu, contre-passation sans original | `23514` (`check_violation`) | `FORBIDDEN` ou `VALIDATION_FAILED` selon la contrainte | Refus |

Les fonctions de bracelet, de lot et de caution lèvent `CL020` quand l'état ne permet pas l'action, et `CL001` pour une donnée invalide. Les déclencheurs de transition des bracelets et des lots (`check_media_transition`, `check_batch_transition`), `recover_media` et les contrôles de clé (`check_batch_key`, `check_media_batch_key`, `retire_dedicated_key`) lèvent aussi `CL020`. Restent en code générique `P0001` les gardes d'ajout seul (journal, scellements, identifications) : ce sont des erreurs de programmation, traduites en `INTERNAL_ERROR` (500).

Un lot hors ligne dont la chaîne est rompue n'est pas une erreur SQL : `open_offline_batch` l'enregistre `REJECTED` (`CHAIN_BROKEN`) avec une anomalie, et l'API répond `409 CHAIN_BROKEN`.

### 5.8 Scénario de référence

`scenario_reference.json` décrit un événement complet (recharges Wave, Orange Money et carte, espèces, crédits offerts, frais d'activation, ventes, annulation, vente hors ligne avec dépassement, cautions en mode C et D, clôture de caisse, résolution d'anomalie, dépôts, versements PSP, droits de place, frais, redevance, versements dont un échec, casse partagée, expiration des crédits offerts, versements finaux). Il donne les soldes attendus de chaque compte à la fin du festival et après la dernière transaction (fin de clôture). Le rejeu pgTAP mène ensuite l'événement jusqu'à `CLOSED` et le grand livre jusqu'à `LOCKED` : des comptes d'une même partie restent non nuls (`L-PLT-REDEV` à −862, `L-PLT-TVA` à −155 et `L-PLT-VERS` à +1 017), mais le droit net de chaque partie vaut 0 (§12.1).

L'API DOIT le rejouer par ses propres endpoints ou constructeurs, dans un test d'intégration, et obtenir exactement ces soldes. Le rejouer une seconde fois NE DOIT créer aucune transaction.

## 6. Portefeuilles

### 6.1 Portefeuille et support

Le portefeuille (`wallet`) porte les droits du festivalier ; le support (`media`) n'est qu'un identifiant. Un support perdu se bloque et un nouveau support est rattaché au même portefeuille, **sans écriture comptable** : ni préchargement du nouveau support, ni contrôle des modes d'activation ; la caution suit le nouveau support (§7.8, `replace_media`).

Un portefeuille a deux comptes : `WALLET_PAID` (crédits payés) et `WALLET_PROMO` (crédits offerts). Aucun des deux ne se rembourse (§6.5). Solde disponible = somme des deux (`wallet_spendable`). Statuts : `ACTIVE`, `BLOCKED`, `CLOSED`. L'API DOIT refuser tout débit en ligne d'un portefeuille `BLOCKED` ou `CLOSED` (`WALLET_BLOCKED`) ; ce contrôle est applicatif, `post_transaction` ne le fait pas.

### 6.2 Ordre de consommation

`spend_order = PROMO_FIRST` (défaut) : les crédits offerts sont consommés d'abord. `PAID_FIRST` : l'inverse. La répartition est calculée par le constructeur `PURCHASE` sur les soldes lus à l'étape 3 (§5.4). `post_transaction` garantit seulement qu'aucun des deux comptes ne passe en négatif. La même règle s'applique aux ventes hors ligne synchronisées (cas 19).

### 6.3 Plafonds réglementaires

Le profil de législation porte, tous optionnels, des montants **en UV** (non en devise) :

| Champ | Portée |
|---|---|
| `unidentified_max_balance` | Solde payé maximal d'un portefeuille non identifié |
| `max_wallet_balance` | Solde payé maximal d'un portefeuille identifié |
| `unidentified_monthly_limit` | Total des recharges du mois civil UTC, non identifié |
| `identified_monthly_limit` | Total des recharges du mois civil UTC, identifié |

Le niveau d'identification (`NONE` ou `VERIFIED`) est **calculé**, jamais stocké (ADR-54) : `wallet_kyc_level(portefeuille, date)` vaut `VERIFIED` si le portefeuille a un client et que ce client a, à cette date, une identification déjà faite (`verified_at` ≤ date), pas encore révoquée, et dont la pièce n'est pas expirée ; sinon `NONE` (portefeuille anonyme compris). `post_transaction` appelle `check_wallet_limits` après toute écriture qui crédite un portefeuille payé. Le plafond de solde ne s'applique qu'aux apports d'argent nouveau (`TOPUP`, `TOPUP_CASH`, `TOPUP_OTHER`, `ADJUSTMENT`) : une annulation ou une caution rendue restitue un solde et n'est jamais refusée pour ce motif. Le plafond mensuel compte toutes les recharges payées : `TOPUP`, `TOPUP_CASH` et `TOPUP_OTHER` (ADR-423), sauf une recharge en espèces annulée (ADR-475). Le profil appliqué est celui du pays de l'événement, actif à la date de l'opération (§4.1).

Les montants à configurer pour le Sénégal restent à confirmer par le juriste (§6.5, ADR-48). En attendant, les valeurs de §17.2 sont provisoires et NE DOIVENT PAS être présentées comme validées.

**Plafonds au guichet** (ADR-302, ADR-309). Une recharge en espèces ou en « Autre » n'est écrite qu'au central, qui refuse tout dépassement d'un plafond : `422 WALLET_LIMIT_EXCEEDED` (`CL008`), rien n'est écrit, pas de découpage. Pile au plafond, elle est acceptée. Il n'y a plus d'espèces à rendre (`L-ESP-A-RENDRE` et `refund_cash_due` retirés) ni de dépassement au rejeu (`CASH_TOPUP_OVER_LIMIT` retiré). Un `TOPUP_CASH` de la passerelle (V2) est refusé tant que la V2 ne le traite pas (OP-N223).

**Plafonds et correction (ADR-475).** Une recharge en espèces annulée ne compte plus dans le plafond mensuel, et la marge de recharge (§5.3) suit la même règle. Pendant une correction, la recharge remplacée ne compte pas non plus, dans la même transaction, pour le plafond de solde et le plafond mensuel : la bonne recharge n'est pas refusée à cause d'elle. Les frais d'activation et la caution pris sur la recharge annulée restent : ils ne sont ni rendus ni repris.

**Identification d'un festivalier** (ADR-38, ADR-54). L'identification est portée par le **client** ; en V1 elle se fait au guichet :

1. Le festivalier a un compte avec un numéro de téléphone vérifié.
2. Un agent (`CASHIER` ou `ORGANIZER_ADMIN`) contrôle une pièce d'identité et saisit : type de pièce, pays d'émission, **4 derniers caractères** du numéro, date d'expiration. Ni photo, ni numéro complet, sauf si le profil de législation l'exige (`rules.kyc_storage`). Le numéro complet chiffré est décidé, pas en vigueur (§18.9, OP-N445).
3. Le passage est enregistré dans `kyc_verification` (schéma de référence, en ajout seul) : client, portefeuille présenté, méthode (`DESK` en V1 ; `ONLINE` réservé pour un futur service de vérification en ligne), agent, date, données de la pièce, statut (`VERIFIED`, `REVOKED`).
4. Un agent NE PEUT PAS identifier un portefeuille dont il est titulaire.
5. Une identification se révoque par **deux personnes** : une demande d'approbation `KYC_REVOCATION` (`OPERATOR_ADMIN` ou `ORGANIZER_ADMIN`), avec un motif de 10 caractères au moins, approuvée par une autre personne habilitée que l'auteur de la demande ; l'exécution enregistre l'auteur de la demande et le motif (seule modification permise de `kyc_verification`) ; les plafonds non identifiés s'appliquent alors aux opérations suivantes de tous les portefeuilles du client. *Amendé le 23/11/2026 (décision du porteur, ADR-227, OP-N164) pour s'aligner sur `openapi.yaml` (`revokeKycVerification`) ; l'énoncé d'origine disait « un administrateur PEUT révoquer ».*
6. Tous les portefeuilles du client (événements, devises) sont `VERIFIED` tant qu'une identification est valide et sa pièce non expirée ; à l'expiration, ils redeviennent `NONE` sans tâche planifiée, puisque le niveau est calculé à chaque recharge (`check_wallet_limits`, à la date de l'opération).

L'interface DOIT prévoir la vérification en ligne (méthode `ONLINE`, fournisseur derrière une interface) sans l'implémenter en V1.

### 6.4 Plusieurs devises

*En vigueur : la règle « un bracelet = un événement » d'ADR-304 (point 1) n'a pas été reprise (audit, C-D03-008, tri D-045).*

Un grand livre reste mono-devise. Un organisateur PEUT avoir des événements dans plusieurs devises ; un même bracelet porte alors un portefeuille par devise :

- `media_assignment.currency` : au plus un rattachement ouvert par bracelet et par devise (index unique) ;
- `media_wallet(bracelet, devise)` retrouve le portefeuille ; un terminal ne voit que la devise de son événement ;
- `attach_wallet` ajoute un portefeuille d'une autre devise à un bracelet actif ;
- `release_media` exige que **tous** les portefeuilles du bracelet soient soldés ; `replace_media` les transfère tous.

Une redevance facturée hors grand livre est totalisée par devise. Aucune conversion n'est faite dans le système.

### 6.5 Réseau limité (ADR-48)

Le système est conçu pour que les crédits restent un **instrument à usage limité** : utilisables seulement dans le réseau de l'organisateur de l'événement. C'est l'hypothèse réglementaire retenue, à confirmer par un juriste avant le premier événement réel. Le code DOIT respecter les règles suivantes, qui fondent cette qualification ; toute exception est une décision du porteur du projet, avec une fiche ADR.

1. **Un réseau = l'organisateur de l'événement.** L'émetteur des UV est toujours la plateforme (§4.4) ; il ne définit pas le réseau. Les UV d'un portefeuille ne paient que les commerçants participant aux événements de l'organisateur du grand livre (un grand livre par événement ou par organisateur, §5). Point à relire par le juriste (OP-B3). Aucun paiement entre organisateurs, ni chez un tiers hors du réseau.
2. **Pas de transfert entre festivaliers.** Aucune API, aucun écran ne permet de transférer un solde d'un portefeuille à un autre, sauf le rattachement d'un bracelet de remplacement au même portefeuille (§7.8).
3. **Pas de retrait ni de remboursement.** Aucun retrait d'espèces ni de mobile money, aucun remboursement de solde d'un bracelet (ADR-302, ADR-309). Seule la caution rendue (§7.9) sort de l'argent vers le festivalier. Une seule exception, hors du système : un événement annulé (§12.1, ADR-399).
4. **Pas de rémunération ni de crédit.** Un solde ne produit aucun intérêt ; un portefeuille ne passe jamais en négatif (hors part non couverte du hors ligne, portée par le compte d'attente).
5. **Durée limitée.** Le festivalier en est informé par les conditions générales seulement (ADR-401, OP-N374) ; aucun écran, message ni document NE DOIT promettre un remboursement. Les UV non dépensées passent en casse définitive au règlement de l'événement (§12.1). Un portefeuille commun à plusieurs événements (`wallet_scope = ORGANIZER`) n'est pas touché par le règlement : il est remis à zéro à la date annuelle `uv_deadline` (§4.2).
6. **Plafonds paramétrables** par profil de législation (§6.3), sans valeur codée en dur.
7. **Réversibilité.** Si le juriste conclut que l'exemption ne s'applique pas, le détenteur des fonds (§4.4, ADR-11) DOIT pouvoir être un établissement agréé tiers (`THIRD_PARTY`) sans changer le grand livre ni les API.

**Modèle `PLATFORM` (ADR-313).** Le réseau garde **un seul émetteur** (la plateforme) pour tous les
partenaires ; les règles 1 à 7 ci-dessus s'appliquent à ses UV sans changement, et la conversion
explicite ne change pas à elle seule leur qualification juridique : celle-ci dépend de ces règles et
de l'avis écrit du juriste (OP-B3, OP-N236).

## 7. Bracelets NFC

### 7.1 Puce et principe

Les bracelets sont des MIFARE Ultralight EV1 **MF0UL11** (48 octets utilisateur, pages 4 à 15). Le bracelet ne porte **aucun montant**, seulement une identité opaque. Le grand livre central est l'unique vérité sur les soldes.

Le serveur ne stocke jamais l'identité en clair : il stocke `media.token_hash = SHA-256(identité)`.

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

Table `tag_key` : une clé par (partenaire, index), `status` `ACTIVE` / `DECRYPT_ONLY` / `RETIRED`, `scope` `SHARED` ou `DEDICATED`. Une nouvelle série de bracelets utilise un nouvel index ; les anciennes clés passent en `DECRYPT_ONLY`.

Les terminaux NE DOIVENT JAMAIS détenir de clé maître. Seuls les postes de personnalisation, dans un environnement contrôlé, et le service du contrôle quotidien (§7.4) appellent `GenerateMac`.

### 7.4 Stockage chiffré de PWD et PACK

`PWD || PACK` est dérivé **une seule fois**, à la personnalisation, puis stocké chiffré dans `media.pwd_pack_enc` (chiffrement enveloppe). Le KMS n'est pas appelé bracelet par bracelet pendant l'exploitation.

| Clé KMS | Type | Usage | Table |
|---|---|---|---|
| Clé de dérivation | `HMAC_256` | `GenerateMac` | `tag_key.kms_key_ref` |
| Clé d'emballage | `SYMMETRIC_DEFAULT` | Chiffre la clé de données (`GenerateDataKey`, `Decrypt`) | `tag_data_key.wrapping_kms_key_ref` |

- La clé de données (DEK, AES-256) est stockée uniquement chiffrée (`tag_data_key.encrypted_dek`). Une seule DEK active par (partenaire, index) (index unique).
- Chiffrement : AES-256-GCM, nonce aléatoire de 12 octets. Valeur stockée : `nonce (12) || chiffré (6) || tag (16)` = 34 octets, avec `media.pwd_pack_dek_id`.
- AAD : `"CASHLESS/PWDPACK/v1" || media.id (16) || operator_id (16) || key_index (2) || nfc_uid (7)`.
- La base refuse un bracelet NFC personnalisé sans chiffré, ou un chiffré de mauvaise longueur.
- Construction d'un snapshot : un seul `Decrypt` de la DEK, déchiffrement local, effacement de la DEK en mémoire à la fin.
- Contrôle quotidien : recalculer par `GenerateMac` un échantillon de 100 bracelets et comparer ; alerte en cas d'écart.
- Rotation de DEK : nouvelle version `ACTIVE`, ancienne en `DECRYPT_ONLY`, rechiffrement en tâche de fond.
- Droits IAM (tableau des services, §3.2) : le **service des clés de bracelet**, qui sert `POST /media/auth-keys` et construit les snapshots, a `kms:Decrypt` sur la clé d'emballage ; seuls le service de personnalisation et le service du contrôle quotidien ont `kms:GenerateMac` sur la clé de dérivation. Le rôle de l'API publique n'a aucun de ces droits.

Vecteur (valeurs de test) : DEK `10 11 … 2f`, nonce `00 01 … 0b`, `media.id = 40000000-0000-0000-0000-000000000001`, clair `28 3e 8c 48 42 8c` → `pwd_pack_enc = 000102030405060708090a0bf282e1ec76777dd9d1a82c60ad37fdcb0c2afc4a80b2`.

### 7.5 Personnalisation

1. Lire l'UID (7 octets) et la signature d'originalité NXP (`READ_SIG`, `3Ch`) ; refuser une puce dont la signature est invalide. Enregistrer le résultat (`media.signature_ok`).
2. Générer l'identité (16 octets aléatoires), prendre l'index de clé actif du lot, écrire les pages 4 à 10, relire et vérifier le CRC.
3. Obtenir `PWD` et `PACK` du KMS ; écrire `PWD` (page `0x12`) et `PACK` (page `0x13`), puis `AUTH0 = 5`, `PROT = 1`, `AUTHLIM = 0`. S'authentifier avec le nouveau mot de passe avant toute relecture de contrôle.
4. Enregistrer côté serveur : `token_hash`, `nfc_uid`, version, `key_index`, `signature_ok`, `originality_sig_sha256` (SHA-256 de la signature lue, ADR-59), `pwd_pack_enc`, `pwd_pack_dek_id`, `personalized_at`, `batch_id`, statut `PERSONALIZED`.
5. Verrouiller selon la politique de réutilisation du lot. `SINGLE_USE` et `PERSONAL` : pages 4 à 8 et configuration. `POOL` : page 4 et configuration seulement (l'identité sera réécrite). Pages 9 et 10 jamais verrouillées. **Le verrouillage est irréversible** : l'outil DOIT demander une confirmation avant la première série.

### 7.6 Lecture à chaque passage (Android)

Le terminal DOIT utiliser le mode lecteur Android (`NfcA.transceive`, sans vérification NDEF) et envoyer les commandes brutes :

1. UID, puis `FAST_READ` (`3Ah`) de la page 4 : version et index. Refuser un majeur inconnu.
1 bis. `READ_SIG` (`3Ch`) à **chaque passage** (ADR-59) : vérifier la signature d'originalité NXP pour l'UID lu (clé publique NXP embarquée) et refuser une signature invalide ; hors ligne, comparer aussi son empreinte à `originality_sig_sha256` du snapshot. `GET_VERSION` n'est pas utilisé au paiement.
2. `PWD` et `PACK` pour (index, UID) : depuis le snapshot local, ou en ligne par `POST /media/auth-keys`. Hors ligne et absent du snapshot : refuser. Un terminal sans droit au hors ligne (politique effective `offline_enabled = false`, dont tout téléphone personnel) n'est pas tenu d'avoir un snapshot : il obtient `PWD` et `PACK` par `POST /media/auth-keys`.
3. `PWD_AUTH` (`1Bh`) ; vérifier que le `PACK` renvoyé est celui attendu.
4. `FAST_READ` des pages 5 à 10 ; vérifier le CRC sur les pages 4 à 9.
5. `INCR_CNT` (`A5h`) puis `READ_CNT` (`39h`) sur le compteur 2 (celui des vecteurs du banc de mesure) ; la valeur lue accompagne l'opération.
6. Envoyer au serveur `token_hash`, UID, compteur, signature d'originalité (`originality_signature`, obligatoire), montant et clé d'idempotence, dans une requête signée par la clé du terminal.

Le serveur appelle `register_tap`, puis `post_transaction`, puis `consume_tap`. `register_tap` contrôle : terminal du même partenaire que le bracelet ; identité ; liaison avec l'UID ; signature identique à celle de la personnalisation ; validité du lot et de l'événement ; unicité du compteur. Elle renvoie `TABLE(result text, tap_id bigint)` : le résultat et l'identifiant du passage enregistré (`tap_id` est NULL quand aucun passage n'est enregistré, par exemple sur un refus avant trace).

**Un passage sert à une seule écriture** (`consume_tap(tap_id, transaction_id)`). L'écriture rattache son passage par `consume_tap`, dans la même transaction SQL que `post_transaction`. La fonction est idempotente pour la même écriture. Elle refuse avec `CL022 TAP_UNUSABLE` un passage déjà utilisé par une autre écriture, ou une écriture `ONLINE` qui arrive plus de `tap_replay_window_seconds` après la réception de la lecture. Une opération de lot hors ligne consomme son passage quel que soit le délai de synchronisation. Avec `tap_replay_window_seconds = 0`, la base garde un délai d'une seconde : le parcours en deux temps (`POST /taps`, puis paiement) n'est alors plus utilisable en pratique, seul le parcours en un aller-retour reste possible.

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

Les bracelets sont commandés, personnalisés et livrés par lots (`media_batch`). Un lot appartient à un organisateur ; il est réservé à un événement (`event_id`) ou réutilisable sur tous les événements de l'organisateur (`event_id` vide).

| Champ | Valeurs | Règle |
|---|---|---|
| `kind` | `PUBLIC`, `STAFF`, `VIP` | Les bracelets servent exclusivement au paiement cashless (ADR-41) |
| `quantity`, `key_index`, `print_order_ref` | | Taille, clé de dérivation, commande d'impression |
| `status` | `ORDERED`, `PERSONALIZED`, `DELIVERED`, `ACTIVE`, `SUSPENDED`, `CLOSED` | Seul un lot `ACTIVE` paie |
| `preload_promo_amount` | ≥ 0 | Crédits offerts posés sur chaque bracelet du lot à son activation |
| `deposit_amount`, `deposit_mode` | 0 ou montant ; `FROM_BALANCE` (C) ou `SEPARATE` (D) | Une caution a toujours un mode, et inversement |
| `key_mode` | `SHARED`, `DEDICATED` | Clé dédiée : lot réservé à un événement, usage unique |
| `reuse_policy` | `SINGLE_USE`, `PERSONAL`, `POOL` | Clés dédiées : `SINGLE_USE` imposé |

**Validité au passage** (`register_tap`, avant toute trace) : lot `ACTIVE`, sinon `BATCH_INACTIVE` ; organisateur du terminal = organisateur du lot, et si le lot est réservé, événement du terminal = événement du lot, sinon `WRONG_EVENT`. Hors ligne, le snapshot transmet `batch_event_id` et `batch_status` et le terminal applique la même règle.

**Préchargement.** Pour un lot à `preload_promo_amount` > 0, `activate_media` appelle `preload_media` : une transaction `PROMO_CREDIT` par bracelet et par rattachement (`L-ORG-PROMO` au débit, `L-WAL-X` au crédit), idempotente. Le portefeuille DOIT avoir un compte `WALLET_PROMO`. `preload_batch(lot, limite DEFAULT 500)` précharge en rattrapage, par tranches, au plus `limite` bracelets actifs du lot qui ne l'ont pas été, et renvoie leur nombre : l'appelant relance jusqu'à 0. Un lot sans préchargement est refusé (`CL020`).

**Clé dédiée.** Pour un grand événement, un lot PEUT utiliser une clé maître réservée à cet événement (`tag_key.scope = DEDICATED`, `dedicated_event_id`). La base impose la cohérence (clé dédiée seulement pour les lots de son événement ; un bracelet porte l'index de son lot ; une clé non active ne personnalise pas de nouveau lot). Après l'événement, `retire_dedicated_key` (possible quand tous les lots de la clé sont clos) passe la clé et sa DEK en `RETIRED`, efface les mots de passe stockés et retire les bracelets ; l'application DOIT ensuite désactiver la clé dans KMS (`DisableKey`, puis `ScheduleKeyDeletion`) et renseigner `kms_disabled_at`. La destruction est programmée à 30 jours (`ScheduleKeyDeletion`, annulable), seulement si aucun bracelet encore en service ne dépend de la clé (ADR-439, ADR-411).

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

`close_batch` retire les bracelets encore en circulation et acquiert les cautions non rendues (`DEPOSIT_FORFEITED`). Les soldes suivent la règle de la casse (§12.1). Pour un gros lot, les cautions s'acquièrent d'abord par tranches : `forfeit_batch_deposits(lot, limite DEFAULT 500)` renvoie le nombre de cautions restantes, et l'appelant relance jusqu'à 0. `close_batch` refuse (`CL020`) s'il reste plus de 500 cautions détenues.

**Inventaire** (vue `batch_inventory`) : commandés, enregistrés, en stock, remis, actifs, suspendus, en liste noire, remplacés, rendus, en fin de vie, manquants au registre. Le back-office DOIT l'afficher par lot.

### 7.8 Cycle de vie d'un bracelet

Le diagramme montre les passages usuels. La liste complète est la table `media_transition` du schéma, qui fait foi (elle inclut par exemple la mise en liste noire depuis `ISSUED` ou `SUSPENDED`, et `DESTROYED`). Chaque changement est tracé dans `media_status_history` (raison, auteur, valideur, date).

```mermaid
stateDiagram-v2
  [*] --> PERSONALIZED
  PERSONALIZED --> ISSUED: remis
  ISSUED --> ACTIVE: rattaché à un portefeuille
  ACTIVE --> SUSPENDED: perte déclarée
  SUSPENDED --> ACTIVE: retrouvé (si REACTIVATE)
  SUSPENDED --> REPLACED
  ACTIVE --> REPLACED: abîmé
  ACTIVE --> BLACKLISTED: fraude
  BLACKLISTED --> ACTIVE: enquête, deux personnes
  ACTIVE --> RELEASED: rendu, solde à 0
  RELEASED --> ISSUED: lot POOL seulement
  RELEASED --> RETIRED
  ACTIVE --> RETIRED: lot clos
  REPLACED --> [*]
  RETIRED --> [*]
```

Frais d'activation et caution (§5.4) ne sont dus que par un bracelet `ACTIVE` : `SUSPENDED` ou `BLACKLISTED`, il ne paie rien ; de retour à `ACTIVE`, ou remplacé, ce qui n'était pas payé est de nouveau dû.

| Statut | Réponse à un passage en caisse |
|---|---|
| `PERSONALIZED`, `ISSUED` | `NOT_ACTIVATED` |
| `ACTIVE` | `OK` si le lot et l'événement sont valides |
| `SUSPENDED`, `BLACKLISTED` | `BLOCKED` (le passage est tracé) |
| `REPLACED` | `REPLACED` |
| `RELEASED` | `RELEASED` |
| `RETIRED`, `DESTROYED` | `RETIRED` |

**Politiques de réutilisation** (`media_batch.reuse_policy`) :

| Politique | Usage | Règles |
|---|---|---|
| `SINGLE_USE` (défaut) | Bracelets tissu, lots à clé dédiée | Un événement, une personne ; retiré à la clôture du lot |
| `PERSONAL` | Cartes de fidélité, abonnements | Une personne, plusieurs événements de l'organisateur ; jamais remis à un autre |
| `POOL` | Badges d'hôtel, bracelets silicone | Réattribuable après restitution ; **identité réécrite** à chaque réattribution |

**Opérations** (fonctions SQL, à exposer par l'API) :

| Fonction | Règle |
|---|---|
| `activate_media(bracelet, portefeuille)` | Remise puis rattachement ; ligne dans `media_assignment` (bracelet, portefeuille, devise, identité, dates) ; refuse un mode d'activation non autorisé par l'événement. Si le lot n'est réservé à aucun événement, l'événement DOIT être donné (sinon refus), pour que le mode soit toujours contrôlé |
| `release_media` | Restitution ; refusée (`CL020`) tant qu'un portefeuille du bracelet n'est pas soldé ou que sa caution est détenue (une anomalie `CASH_TOPUP_OVER_LIMIT` ouverte, historique, la refuse aussi : OP-N224). Les soldes sont verrouillés pendant le contrôle |
| `reassign_pool_media(bracelet, empreinte de la nouvelle identité)` | Lots `POOL` seulement. Le terminal écrit la nouvelle identité (pages 5 à 8, puis CRC) et envoie son SHA-256. L'ancienne rejoint `media_identity_history` ; tout passage avec elle renvoie `CLONE_SUSPECTED` et ouvre une anomalie `RETIRED_IDENTITY` |
| `replace_media(ancien, nouveau)` | Ancien en `REPLACED` ; le nouveau reprend tous les portefeuilles, sans écriture comptable ; même organisateur. L'ancien DOIT être `ACTIVE` ou `SUSPENDED` ; le nouveau DOIT être neuf : `PERSONALIZED` ou `ISSUED`, sans portefeuille ni caution. **La caution suit le bracelet** : une caution `HELD` ou `DUE` passe au nouveau bracelet (l'ancien repasse à `NONE`) ; avec une caution `HELD`, le nouveau DOIT venir d'un lot de même mode de caution. Refus : `CL020`. Le rattachement du nouveau bracelet passe par un chemin interne : pas de préchargement (`preload_media` n'est pas appelé, les crédits offerts restent sur le portefeuille) et pas de contrôle des modes d'activation de l'événement |
| `recover_media` | Bracelet retrouvé : `RETIRED` si `lost_media_policy = END_OF_LIFE`, `ACTIVE` si `REACTIVATE` |
| `reinstate_media` | Sortie de liste noire ; refusée si auteur = valideur |
| `close_batch` | Clôture d'un lot (voir §7.7) |

**Modes d'activation** (`event.activation_modes`) :

| Mode | Déroulement |
|---|---|
| `DESK` | Par le staff, à l'entrée ou au guichet |
| `SELF_APP` | Par le festivalier dans l'app : scan du QR imprimé sur le bracelet, ou saisie du code imprimé sous le QR (voir « Code de rattachement » ci-dessous). L'app festivalier ne lit jamais la puce (ADR-42) |
| `FIRST_TOPUP` | Automatiquement à la première recharge |

**Code de rattachement imprimé** (ADR-36, ADR-56). Chaque bracelet d'un lot `PUBLIC` porte, imprimés, quels que soient les modes d'activation de l'événement (le code sert aussi au rattachement d'un bracelet activé au guichet et à la consultation anonyme du solde) ; les lots `STAFF` et `VIP` n'en portent pas (choix de l'organisateur par lot décidé, à coder : §18.4, ADR-459) :

- un **QR code** contenant `https://<domaine>/c/<code>` (ouvre l'app, ou la page de téléchargement si l'app est absente) ;
- le **même code en clair** sous le QR, pour la saisie manuelle.

Règles :

- Code : 10 caractères tirés d'un générateur cryptographique, alphabet de 32 caractères sans ambiguïté (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`, sans `0`, `1`, `I` ni `O`), soit 50 bits, affiché en deux groupes (`K7QM-4XH9RT`). La saisie ignore les tirets, les espaces et la casse.
- Le code est généré **à la commande du lot** (ADR-56), par un générateur cryptographique, indépendamment de l'identité de la puce et de l'UID. Le serveur l'envoie au fournisseur d'impression dans le fichier de commande, puis ne conserve que son empreinte. À la personnalisation, le poste scanne le QR imprimé sur le bracelet et associe le code à la puce (`claim_code_hash` du bracelet) ; si le fournisseur encode lui-même les puces, il renvoie le fichier de correspondance code ↔ UID, importé par le back-office. Un code non associé à une puce à la clôture du lot est invalidé.
- Un code sert une seule fois pour le rattachement (`claim_code_used_at`) ; avant cela, il permet aussi la consultation anonyme du solde en lecture seule (§8.5). Au plus 5 essais par compte et par heure, et 20 par appareil et par jour ; au-delà, blocage temporaire et alerte.
- Réponse identique pour un code inconnu et un code déjà utilisé (pas d'énumération possible).
- **Bracelet déjà approvisionné** (ADR-57). Si le portefeuille anonyme du bracelet a un solde disponible non nul, le rattachement dans l'app n'est pas fait : il crée une **demande en attente** (valable 24 h, 3 au plus par bracelet) et l'app affiche un code de confirmation à 6 chiffres. Le code imprimé n'est pas consommé. La demande est confirmée au guichet (`confirmMediaClaim`) : le terminal lit le bracelet (même bracelet que la demande) et l'agent saisit le code de confirmation (5 essais au plus). Le portefeuille est alors rattaché au client, sans mouvement d'argent ; le code imprimé est consommé et les autres demandes sont annulées. Un tiers qui a seulement vu le code ne peut donc rien faire d'un bracelet qui contient de l'argent. Un bracelet à solde nul se rattache directement.
- La consultation anonyme du solde par un tiers qui a vu le code (lecture seule, sans donnée personnelle, jusqu'au rattachement) est un risque accepté (ADR-57).
- Lots `POOL` : le code imprimé ne change pas à la réattribution, donc il est invalidé à la première utilisation ; les rattachements suivants se font par un terminal au guichet (l'app festivalier ne lit jamais la puce, ADR-42).

### 7.9 Caution

Facultative, définie par lot (`deposit_amount`, `deposit_mode`). Suivi par bracelet : `media.deposit_status` (`NONE`, `DUE`, `HELD`, `REFUNDED`, `FORFEITED`) et `deposit_held`. La caution est la seule somme qui sort vers le festivalier (ADR-302) : le solde d'un bracelet ne se rembourse jamais.

| Mode | Encaissement | Retour du bracelet |
|---|---|---|
| C `FROM_BALANCE` | Prélevée sur le solde **payé** (les crédits offerts ne financent pas une caution). Prise avec les frais d'activation sur le premier crédit payé du rattachement, qui doit couvrir les deux ; un bracelet bloqué ne la doit pas tant qu'il l'est, et caution et frais ne dépassent pas le plafond anonyme (§5.4, ADR-441) | **Jamais rendue** : c'est le prix du bracelet |
| D `SEPARATE` | Payée à part, en espèces | Rendue en espèces |

**Une caution rendue se paie et se rend en espèces (mode D) ; le mode C n'est permis que pour une caution jamais rendue** (ADR-302, point 6). Le terminal et l'app NE DOIVENT PAS annoncer comme rendue une caution en mode C. Le serveur refuse le rendu d'une caution de mode C (`refund_deposit_by` sur un bracelet d'un lot `FROM_BALANCE`) par `409 DEPOSIT_NOT_REFUNDABLE`, sans rien écrire (ADR-412). Le festivalier garde un bracelet dont la caution de mode C est `HELD` : sa restitution est refusée par `409 DEPOSIT_NOT_REFUNDABLE`, sans rien écrire, et la caution s'acquiert à la clôture du lot (ADR-415). Une caution de mode D se prend et se rend en espèces seulement, sur la session de caisse ouverte du terminal ; tout autre moyen est refusé.

**Caution figée (ADR-412).** `deposit_amount` et `deposit_mode` d'un lot ne changent plus dès la publication de l'événement du lot : la base refuse (`CL097`, `409 DEPOSIT_FROZEN`). La publication (`event.published_at`, §4.3, ADR-383) n'existe pas encore dans la base : **à coder par la mission RV**. Tant qu'elle n'existe pas, la garde se déclenche dès que l'événement quitte `DRAFT`, seul repère disponible ; la mission RV DOIT étendre la garde à `published_at` en même temps qu'elle crée la publication.

**Caution due.** Plus aucune caution ne devient `DUE` (ADR-441). La règle qui suit ne vaut que pour les cautions déjà `DUE` à la livraison, sans minimum pour elles. Après chaque écriture qui crédite le portefeuille payé d'un bracelet dont la caution est `DUE` (`TOPUP` reçu par webhook, `TOPUP_CASH`), l'API DOIT appeler `take_deposit`, dans une transaction distincte.

**Guichet de retour** (ADR-309), ordre imposé, en **une seule transaction** (`releaseMedia` avec `refund_deposit_by`, ADR-91 ; le seuil de la seconde personne porte sur la caution rendue en espèces, `event.deposit_cash_return_single_max`, ADR-53). L'appel vaut confirmation du festivalier : le terminal DOIT afficher les UV qui seront perdues avant l'appel et les renvoie dans `confirmed_breakage` (entier ≥ 0, en UV). Avant toute écriture, sous le verrou du portefeuille, le serveur compare `confirmed_breakage` au solde payé réel qui passerait en casse (étape 3) : s'il diffère, `409 BREAKAGE_MISMATCH` ; s'il manque alors qu'un solde payé reste, `422 BREAKAGE_CONFIRMATION_REQUIRED`. Dans les deux cas, rien n'est écrit : ni caution rendue, ni `PROMO_EXPIRY`, ni `BREAKAGE` (OP-N225 levé, décision du porteur du 21/12/2026). Un solde payé nul n'exige aucune confirmation (`confirmed_breakage` absent ou égal à 0) :

1. rendre la caution, si elle est détenue (`refund_deposit`) ;
2. expirer les crédits offerts restants de ce portefeuille (`PROMO_EXPIRY`, clé `promo-expiry:<portefeuille>:<n° de rattachement>`) ;
3. passer en casse le solde payé restant (`BREAKAGE`, clé `breakage:<portefeuille>:<n° de rattachement>`, rien si le solde est à zéro ; casse définitive, jamais annulée) ;
4. enregistrer la restitution (`release_media`), qui exige un solde nul et aucune caution détenue.

Le guichet de retour ne sert qu'à rendre les cautions (étape 1) et à remettre en stock les bracelets `POOL` (`reassignPoolMedia`, §7.8) ; il ne rend jamais un solde (§8.5).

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
| Vol d'un terminal | Pas de clé maître sur le terminal ; mots de passe du seul événement, chiffrés par l'Android Keystore ; code PIN ; révocation à distance |
| Fuite d'une clé maître | Nouvel index pour les séries suivantes ; bracelets concernés identifiés par `media.key_index` |

## 8. Terminaux et encaissement

### 8.1 Modes du terminal

| Mode (`device.app_mode`) | Usage | Moyens acceptés | Hors ligne |
|---|---|---|---|
| `CATALOG_POS` | Caisse à catalogue d'articles | Bracelet NFC (Android), QR (Android et iOS) | Selon la politique, NFC seulement |
| `KEYPAD_TPE` | Saisie d'un montant | Bracelet NFC (Android), QR | Selon la politique, NFC seulement |
| `TOPUP_DESK` | Guichet de recharge et de retour (caution, casse) ; Android seulement, jamais iOS (§8.2) | Achat d'UV en espèces ou en « Autre » (paiement reçu hors du système), une seule opération (`createDeskTopup`, §8.5) ; caution ; restitution ; remise en stock `POOL` | Jamais : « Autre » en ligne seulement (ADR-351), recharge en espèces hors ligne refusée (§9.2, `cash_topup_offline` toujours faux) |
| `PAIRED_TPE` (V2) | TPE associé à une caisse tierce. Hors V1 : la base n'accepte pas ce mode, et toute création de code d'enrôlement ou tout enrôlement dans ce mode DOIT être refusé (`422 DEVICE_MODE_NOT_ALLOWED`) | — | — |

Le SDK tiers (`packages/nfc-sdk`) est reporté en V2 (ADR-43).

**Catalogue (mode `CATALOG_POS`).**

- Un catalogue par point de vente, avec des catégories et des articles à **prix TTC fixe**.
- Chaque article porte **son propre taux de taxe**, en points de base, et un libellé en français et en anglais.
- Pas de variantes, de remises ni de stock en V1.
- L'organisateur gère le catalogue ; il PEUT autoriser un commerçant à gérer le sien.
- Une vente reste une écriture `PURCHASE` du montant total. Le détail est enregistré dans `sale_line`, dans la même transaction SQL que l'écriture. Le prix et le taux sont **copiés** dans la ligne au moment de la vente, pour qu'une modification ultérieure du catalogue ne change pas l'historique.
- Les relevés commerçants DOIVENT pouvoir détailler les ventes par article et par taux de taxe. Le net de chaque article est donné TTC, en taxe et hors taxe ; la taxe est extraite et arrondie par ligne de vente (§5.5), puis additionnée (ADR-445, à coder).
- Le catalogue part au terminal avec sa configuration ; une modification prend effet à la synchronisation suivante.

### 8.2 Règles communes

- **iOS n'encaisse jamais en NFC** (contrainte `device`) : QR uniquement.
- **Pas de guichet de recharge sur iOS** (ADR-437, ADR-411) : la base refuse le mode `TOPUP_DESK` sur un terminal iOS (contrainte `device_ios_no_topup_desk`).
- Un terminal est fourni par la plateforme, le partenaire, l'organisateur ou le commerçant (`device.provided_by`). L'organisateur est responsable du déploiement de tous les terminaux de son événement.
- **Téléphone personnel** (`device.personal_phone`) : hors ligne interdit, pas de recharge, pas de caution ; encaissement en ligne seulement.
- **Enrôlement, sans MDM** (ADR-69). Le système n'utilise pas d'outil de gestion de flotte. L'app s'installe depuis le magasin d'applications (ou par distribution privée) ; le back-office affiche un code d'enrôlement à usage unique en QR, que l'app scanne (ou qu'on saisit), lié à l'événement, au point de vente et au mode. Les terminaux dédiés sont verrouillés sur l'app par l'épinglage d'écran d'Android. Sans effacement à distance, un terminal perdu ou volé est **révoqué** (`REVOKED`) : sa clé n'est plus acceptée, il ne reçoit plus de snapshot ni de clé de contenu, et son stockage local est chiffré (SQLCipher, clé dans le Keystore). À la première ouverture, l'app crée sa paire de clés de signature (ECDSA P-256) dans l'Android Keystore (StrongBox si disponible) ou la Secure Enclave, et une paire d'accord de clé (ECDH P-256) ; puis elle s'enregistre (`POST /device-enrollments`). Un `serial` NE DOIT JAMAIS être partagé par deux terminaux actifs : la base impose l'unicité du `serial` parmi les terminaux non révoqués, car un ré-enrôlement réutilise le `serial` de l'ancien terminal révoqué (`sync_protocol.md` §3.1). Pas d'intégration MDM (ADR-69) ; l'indicateur `device.personal_phone` reste obligatoire pour les téléphones personnels.
- **Limites d'essais d'enrôlement** (mission RS). Un code d'enrôlement refusé plus de `enrollment_max_failures_per_hour` fois dans l'heure (6 par défaut, 3 à 10, jamais plus que le seuil fixe de 10 d'avant) est refusé en `429`, en plus de la limite par adresse. Le réglage vaut pour un code encore ouvert ; un code inconnu, utilisé ou expiré garde le seuil de 6 (écart accepté, ADR-420, OP-N382). Au-delà de `enrollment_alert_failures_per_hour` échecs dans l'heure (20 par défaut, 5 à 200), l'alerte `ENROLLMENT_FAILURES` s'affiche au tableau de bord du partenaire (§12.2). Ces deux réglages sont ceux du partenaire (§4.2).
- **Vendeurs.** Connexion au terminal par code PIN ; chaque vente est attribuée au vendeur.
- **Version minimale de l'application (audit, D-029).** La plateforme fixe la version minimale de l'app des terminaux, servie dans `DeviceConfig` et comparée à la version envoyée au signal de vie (`app_version`). En dessous, le terminal est averti ; après un délai (à fixer), il ne peut plus **ouvrir** de session (code d'erreur propre). Une session en cours n'est jamais coupée, et les lots en attente sont toujours acceptés. **À coder par la mission v3.**
- **Révocation.** Un terminal `SUSPENDED` PEUT encore envoyer ses lots mais NE DOIT plus autoriser d'opération. Un terminal `REVOKED` est refusé ; son journal est importé par le back-office.
- **Stockage local.** Journal, snapshot, compteur de séquence et exposition dans une base SQLCipher dont la clé est enveloppée par une clé AES-GCM de l'Android Keystore ; `journal_mode = WAL`, `synchronous = FULL`.

### 8.3 Paiement par QR (toujours en ligne)

- **`MERCHANT_QR`** : le terminal affiche un QR dynamique (montant, jeton à usage unique, expiration 60 s). Le festivalier le scanne dans l'app et confirme par code PIN ou biométrie.
- **`CUSTOMER_QR`** : l'app affiche un QR à usage unique (60 s) que le terminal scanne. L'app NE DOIT PAS précharger de jetons : le téléphone du festivalier et le terminal DOIVENT être en ligne (ADR-64). Un festivalier qui ne peut pas payer par l'app paie avec son bracelet.
- Les deux sens sont toujours autorisés, sans réglage par événement (ADR-64).
- Le serveur ne stocke que le SHA-256 du jeton (`payment_request.nonce_hash`, unique). L'écriture est une `PURCHASE`, comme une vente NFC.

### 8.4 Caisses tierces : intentions de paiement (V2, hors périmètre V1)

Cette section décrit la cible V2 pour mémoire (ADR-43). Rien n'est à implémenter en V1.

La caisse tierce crée une intention (`POST /payment-intents` : montant, devise, point de vente ou terminal appairé, référence externe). Le `PAIRED_TPE` récupère les intentions en attente (`GET /device/payment-intents`), lit le bracelet et paie. Le résultat est notifié par webhook signé (HMAC) : `payment_intent.authorized`, `.succeeded`, `.cancelled`, `.expired`, `.failed`, `.reversed`. Le contrat en livre quatre (section `webhooks` d'`openapi.yaml`) : `payment_intent.succeeded`, `payment_intent.authorized` (capture `MANUAL`), `payment_intent.cancelled` (qui porte aussi `.expired` et `.failed`) et `payment_intent.reversed`.

Capture : en V1, seule la capture automatique (`AUTOMATIC`) existe : la vente est écrite dès que le festivalier paie. Une intention créée avec `capture_method = MANUAL` DOIT être refusée (`422 VALIDATION_FAILED`). Aucune réservation de fonds n'existe en V1 ; le solde disponible est le solde du grand livre (ADR-37).

### 8.5 Recharges et identité du festivalier

- **Recharges** : Wave, Orange Money et carte dans l'app ; au guichet, espèces ou « Autre » (paiement reçu hors du système), jamais un paiement PSP. Une recharge PSP est d'abord une demande (`POST /topups/psp`) ; l'écriture `TOPUP` n'est passée qu'à la réception du webhook du PSP, signé et idempotent (source `PSP_WEBHOOK`, clé = identifiant de paiement du PSP). Wave et Orange Money en direct ; la carte passe par le PSP carte configuré pour l'organisateur (agrégateur local ou PSP international), §11.1, ADR-70.
- **Achat d'UV au guichet** (`createDeskTopup`, `POST /topups/desk`, ADR-351 ; il remplace `createCashTopup`, retirée du contrat avec son retrait déclaré, ADR-307). Une seule opération, avec le moyen `CASH` (écriture `TOPUP_CASH`, règles inchangées : session de caisse ouverte, plafonds sans découpage, refus hors ligne, conversion) ou `OTHER` (écriture `TOPUP_OTHER`, §5.3). Modèle `PLATFORM` seul pour `OTHER`.
  - **« Autre »** : le festivalier paie hors du système (Wave ou Orange Money vers le compte du détenteur du guichet, carte sur un TPE bancaire, virement, divers). Le caissier choisit le détail du moyen (`other_method` : `WAVE`, `ORANGE_MONEY`, `CARD_TPE`, `BANK_TRANSFER`, `OTHER`), puis valide après avoir reçu le paiement, dans sa session de caisse ouverte. Un seul compte `A-AUTRE-<moyen>` par détail et par événement, au nom du détenteur du guichet, créé à la demande (§5.2). L'écriture passe par la conversion en une seule écriture : aucune UV sans argent reçu (§5.3). Refusé hors ligne et au rejeu de la passerelle (`CL093`). Un achat qui dépasse un plafond du portefeuille (§6.3) est refusé en entier.
  - **Preuve** : au-dessus de `event.other_payment_proof_threshold` (10 000 par défaut), le caissier joint, à son choix, la photo du reçu ou les quatre derniers caractères de la référence du paiement (`[A-Za-z0-9]`) ; sinon `422 OTHER_PAYMENT_PROOF_REQUIRED`. Si la preuve choisie est la photo (`proof_kind = PHOTO`), la photo est obligatoire : sans elle, `422 OTHER_PAYMENT_PROOF_REQUIRED`.
  - **Superviseur** : au-dessus de `event.other_payment_supervisor_threshold` (50 000 par défaut), l'achat exige un `X-Approval-Token` d'un `SUPERVISOR` de l'événement (§3.4), à usage unique, lié au montant, au terminal et à l'opération, d'une autre personne que le caissier ; sinon `403 APPROVAL_REQUIRED`. La base revérifie le superviseur et qu'il n'est pas l'auteur (`CL095`). Un `X-Approval-Token` présenté sous le seuil est tout de même vérifié (superviseur de l'événement, distinct du caissier) et consommé. Les deux seuils sont ceux de l'événement à l'instant de l'écriture ; l'organisateur les règle sous le maximum du partenaire (§4.2).
  - **Photo du reçu** : JPEG ou PNG, 2 Mio au plus une fois décodée, sinon `422 RECEIPT_INVALID`. Chiffrée par l'API avant d'être stockée (§13.2), jamais en clair ni dans un journal, lisible par l'`ORGANIZER_ADMIN` et l'`OPERATOR_ADMIN` de l'événement seulement, chaque lecture auditée (`RECEIPT_VIEWED`), effacée 90 jours après le rapprochement de l'achat ou la perte confirmée ; l'annulation de la perte retire cette échéance si la photo existe encore (§13.5, ADR-477).
  - **Rejeu** : la même clé d'idempotence avec un autre moyen, un autre montant ou une autre preuve est refusée (`IDEMPOTENCY_KEY_REUSED`).
  - **Fermeture** : le caissier déclare le total reçu par moyen « Autre » au comptage (§11.2) ; le rapprochement achat par achat suit (§11.3).
- **Aucun remboursement du solde** (ADR-302, ADR-309). Ni demande de remboursement, ni rendu partiel en espèces, ni remboursement par carte, ni rendu d'espèces dues : le solde non dépensé d'un bracelet passe en casse (§12.1) ; seule la caution se rend (§7.9). Les crédits offerts ne se remboursent jamais.
- **Recharge en espèces saisie par erreur** (ADR-471, ADR-475) : sa correction ou son annulation n'est pas un remboursement. C'est l'inverse exact d'une écriture fausse, sous les règles du §11.2 ; aucun solde ne se rembourse.
- **protection des codes à usage unique (OTP)** : 3 envois au plus par numéro sur 15 min, 10 demandes par adresse IP et par heure, 5 essais par code puis blocage de 30 min ; au-delà, `429 OTP_RATE_LIMITED` (contrat OpenAPI).
- **Identité** (`event.identity_mode`) : bracelet anonyme autorisé avec rattachement facultatif à un compte, ou compte obligatoire dès l'activation.

**App festivalier** (ADR-42) :

- **Compte** : uniquement par numéro de téléphone (format E.164) vérifié par code à usage unique. Envoi (ADR-66) : WhatsApp d'abord ; si la livraison n'est pas confirmée en 10 s ou si le numéro n'a pas WhatsApp, le même code part par SMS, avec un fournisseur SMS principal et un fournisseur de repli (bascule si la livraison n'est pas confirmée en 20 s). L'app propose toujours « Recevoir par SMS ». Délais réglables par la plateforme ; un seul code valide par défi, quel que soit le canal. Pas de connexion par Google ou Apple. Changer de téléphone = se reconnecter avec le même numéro.
- **Rattacher un bracelet** : par le QR ou le code imprimé (§7.8) ; si le bracelet contient déjà de l'argent, confirmation au guichet (ADR-57). L'app festivalier NE DOIT JAMAIS lire la puce ni demander le mot de passe d'un bracelet : le mot de passe n'est remis qu'aux terminaux enrôlés, sinon n'importe qui pourrait obtenir de quoi copier un bracelet en connaissant seulement son UID.
- **Bracelet perdu** : la déclaration dans l'app suspend le bracelet **immédiatement** (`SUSPENDED`, nouveau snapshot en moins de 5 s). L'app propose aussitôt de payer par QR client en attendant, si le téléphone a du réseau (ADR-64) ; sinon, le festivalier va au guichet pour un nouveau bracelet. Le nouveau bracelet, remis au guichet, reprend le même portefeuille (`replace_media`), sans écriture comptable. La déclaration reste possible au guichet.
- **Sans compte** (bracelet anonyme) : consultation en **lecture seule** du solde et des 10 derniers mouvements, en scannant le QR ou en saisissant le code imprimé (`POST /public/balance-lookups`). Aucune autre action : recharge en ligne, perte et paiement QR exigent un compte, dont la création rattache le bracelet. Dès que le bracelet est rattaché à un compte, la consultation par code est refusée (même réponse qu'un code inconnu) : il faut se connecter. La consultation ne consomme pas le code de rattachement ; elle est limitée à 20 par code et 60 par adresse IP, par heure.

## 9. En ligne, hors ligne et passerelle locale

`sync_protocol.md` est normatif et détaille toutes les règles de cette section. En cas de doute, il fait foi.

**V1 sans passerelle** (ADR-304, ADR-307, ADR-308) : l'autorité de débit reste toujours au central ; les règles de la passerelle (§9.7, et les passages correspondants de `sync_protocol.md`, §9) valent pour la V2. Le hors ligne des stands se limite aux ventes et aux annulations ; la recharge en espèces hors ligne n'est pas permise (ADR-137). Pendant une coupure d'Internet, le guichet et les paiements par QR s'arrêtent.

### 9.1 Principe

En ligne, chaque vente est autorisée par le serveur, sur le solde réel. Hors ligne, le terminal autorise seul, à partir d'un **snapshot signé** reçu avant la coupure et dans des **plafonds** qui bornent la perte possible.

| Situation | Autorisation | Solde de référence | Perte maximale |
|---|---|---|---|
| En ligne | Serveur (`register_tap` puis `post_transaction`) | Grand livre | Aucune |
| Hors ligne | Terminal, sur son snapshot | Snapshot moins les ventes hors ligne de ce terminal | `max_per_media_per_device` × nombre de terminaux isolés, par bracelet ; somme des `max_total_per_device`, par événement |
| Passerelle active (V2) | Passerelle locale, seule autorité de débit | Copie des soldes répliquée | Sans objet en V1 (ADR-304) ; en V2 : aucune (une seule autorité), sauf le risque résiduel accepté d'une reprise forcée alors que la passerelle est encore vivante et isolée (`sync_protocol.md` §9.7, point 4) |

### 9.2 Invariants du protocole

1. Une opération de terminal est écrite **au plus une fois**, quel que soit le chemin.
2. Aucune opération n'est perdue en silence : chaque numéro de séquence aboutit à un résultat final, ou à une anomalie `SEQ_GAP` levée par deux personnes.
3. **Une seule autorité** débite les portefeuilles d'un grand livre à un instant donné.
4. Le commerçant est **garanti** pour toute vente hors ligne autorisée par un terminal conforme.
5. Le festivalier n'est **jamais débité au-delà de son solde** ni pour un usage postérieur au blocage de son bracelet : la part non couverte va en `S-ATTENTE` avec une anomalie.
6. Le risque d'un terminal isolé est **borné** par sa politique hors ligne effective.

### 9.3 Politique hors ligne

La politique hors ligne se règle **par événement**, sur trois niveaux (`offline_policy`, portées `OPERATOR_CEILING`, `EVENT`, `DEVICE`) :

1. **Partenaire** (`OPERATOR_CEILING`, rattaché à l'événement). Le partenaire (`OPERATOR_ADMIN`) autorise ou non le hors ligne pour l'événement (`offline_enabled`) et fixe les plafonds maximaux de cet événement. Sans plafond posé pour l'événement : hors ligne interdit.
2. **Organisateur** (`EVENT`). L'organisateur accepte ou non de faire du hors ligne (`offline_enabled`) ; il ne peut l'accepter que si le partenaire l'a autorisé. Un champ vide hérite de la valeur posée par le partenaire pour l'événement. L'organisateur peut **rabaisser** les plafonds, jamais les augmenter : une valeur supérieure à celle du partenaire est refusée à l'écriture (`422 VALIDATION_FAILED`).
3. **Terminal** (`DEVICE`). L'organisateur peut fixer des plafonds propres à certains terminaux, au plus égaux à ceux de l'événement ; un champ vide hérite de l'événement. Le partenaire peut couper un terminal (`offline_enabled = false`).

Il n'y a pas de réglage général de l'organisateur au-dessus de l'événement (portée `ORGANIZER` retirée, ADR-393). Un terminal vend hors ligne seulement si le partenaire l'autorise, que l'organisateur l'accepte et que le terminal n'est pas coupé. Si le partenaire baisse ensuite un plafond, la politique effective est rabotée au nouveau plafond. La fonction `effective_offline_policy(terminal)` calcule la politique effective et signale le rabotage d'un plafond de montant (`capped`).

| Champ | Valeur si rien n'est réglé |
|---|---|
| `offline_enabled` | **Faux** : sans autorisation du partenaire pour l'événement et acceptation de l'organisateur, un terminal coupé refuse les ventes |
| `max_per_sale` | 0 |
| `max_per_media_per_device` | 0 |
| `max_total_per_device` | 0 |
| `max_snapshot_age` (API : `max_snapshot_age_seconds`) | 15 min (900 s) |
| `cash_topup_offline` | Faux, toujours (champ obsolète, gardé au contrat ; `CL047` refuse la valeur vraie, ADR-137, ADR-308) |

Une valeur 0 signifie **interdit**. La politique effective part avec chaque configuration ; une modification prend effet à la synchronisation suivante, jamais pendant une coupure. L'interface d'administration DOIT afficher à l'organisateur son risque maximal (somme des `max_total_per_device` de l'événement) quand il règle ses plafonds.

**Règle d'autorisation du terminal** (dans cet ordre, refus au premier échec ; détail en `sync_protocol.md` §5.2) : hors ligne autorisé ; snapshot présent, signé et frais ; lecture NFC réussie et `PACK` vérifié ; bracelet présent dans le snapshot avec le même UID et le même index ; bracelet et lot actifs, bon événement ; compteur supérieur au dernier vu ; montant ≤ `max_per_sale` ; montant ≤ disponible local ; exposition du bracelet + montant ≤ `max_per_media_per_device` ; exposition du terminal + montant ≤ `max_total_per_device` ; journal non plein. L'entrée DOIT être écrite durablement (fsync) avant d'afficher le succès.

**Jamais hors ligne** : paiement QR, recharge PSP, **recharge en espèces** (ADR-137), activation, caution, restitution, remplacement. Un `TOPUP_CASH` porté par un lot est rejeté seul (`OFFLINE_NOT_ALLOWED`), avec une anomalie `NON_COMPLIANT_OPERATION` qui porte le montant ; les autres opérations du lot sont traitées (`sync_protocol.md` §5.4).

Un refus en ligne (4xx métier) est définitif : le terminal NE DOIT PAS le contourner par une autorisation hors ligne.

### 9.4 Snapshot

- Contenu par bracelet (vue `offline_snapshot_rows`, §14.1) : `token_hash`, `nfc_uid`, `key_index`, statut, `batch_event_id`, `batch_status`, `wallet_status`, solde disponible, dernier compteur (`last_counter`), empreinte de la signature d'originalité (`originality_sig_sha256`, ADR-59), `pwd_pack_enc` rechiffré pour le snapshot.
- Un terminal sans droit au hors ligne (politique effective `offline_enabled = false`, dont tout téléphone personnel) n'est pas tenu de recevoir ni de tenir un snapshot (§7.6, étape 2).
- En-tête signé : `format`, `kind` (`FULL` ou `DELTA`), `operator_id`, `ledger_id`, `event_id`, `currency`, `version`, `base_version`, `generated_at`, `valid_until`, `entries`, `removed`, `content_sha256`, `authority_epoch`, `key_id`. La signature porte sur la sérialisation canonique JSON (RFC 8785) de tout l'en-tête. Algorithme : `ECDSA_P256_SHA256` par défaut (OP-N13).
- Clé de signature : les snapshots du central sont signés par une clé du KMS, dont la clé privée ne sort pas. **Exception** : les snapshots de la passerelle sont signés par une clé propre à la passerelle, hors KMS (la passerelle coupée d'internet ne le joint pas), conservée dans son stockage matériel, avec un `key_id` distinct (`snapshot_signing_key.owner = EDGE`, sans `kms_key_ref`).
- Version strictement croissante par grand livre ; nouvelle version toutes les 60 s s'il y a un changement. Après un blocage (bracelet, lot, portefeuille) ou une perte déclarée, une nouvelle version DOIT être publiée en 5 s au plus.
- Deltas : appliqués seulement si `base_version` = version locale ; sinon, demande d'un snapshot complet.
- Le terminal DOIT rejeter un snapshot de signature invalide, de clé inconnue, d'un autre grand livre ou événement, de version inférieure ou égale à la sienne, ou d'époque d'autorité inférieure à la plus grande connue.
- Mots de passe du snapshot : AES-256-GCM avec une clé de contenu propre à la version, enveloppée pour chaque terminal par ECDH-ES P-256 sur sa clé d'accord. Un terminal révoqué ne reçoit plus de clé de contenu.
- Environ 6 Mo pour 50 000 bracelets (≈ 120 octets par entrée).

### 9.5 Numérotation et lots

- Chaque terminal tient un compteur `seq` unique, croissant de 1 en 1, **commun au mode en ligne et hors ligne**. Clé d'idempotence d'une opération : `<serial>:<seq>`, seq complété à gauche par des zéros jusqu'à 4 chiffres au moins, jamais tronqué (`TPE-FOOD-02:0087`, `TPE-FOOD-02:12345`).
- Un numéro est consommé pour toute opération qui porte un `Idempotency-Key`, avant tout envoi. Le numéro et l'entrée de journal sont écrits dans la même transaction locale. Un numéro n'est jamais réutilisé.
- Le serveur tient un **registre des numéros** par terminal (`device_seq_registry`, `record_device_seq`) ; `device.contiguous_acked_seq` = plus grand numéro N tel que 1..N ont tous un résultat final ; `device.last_seq` = plus grand numéro reçu.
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
| Lignes de catalogue invalides (prix ou taxe périmé, somme différente du montant), terminal conforme | Selon les lignes ci-dessus | Selon les lignes ci-dessus | Celui de la vente ; lignes gardées telles que reçues, anomalie `SALE_LINES_MISMATCH` (audit, D-018 ; mission v3) |
| Bracelet inconnu, non activé ou d'un autre événement | — | — | `REJECTED` (terminal non conforme) |
| Plafonds de la configuration détenue dépassés, snapshot trop vieux, `PACK` non vérifié | — | — | `REJECTED` (pas de garantie) |

Une part en compte d'attente ouvre une anomalie `OFFLINE_SHORTFALL`. Les anomalies sont soldées par `ANOMALY_RESOLUTION` (deux personnes) au débit de la partie désignée par `contract.offline_loss_bearer` (deux `OPERATOR_ADMIN`, §3.4, ADR-433). Si la vente est annulée après cette résolution, dans les statuts et par les voies où une annulation est admise, la vente et sa résolution sont contre-passées ensemble, dans la même transaction, par l'inverse exact de leurs lignes : le portefeuille et la partie qui a porté la perte récupèrent chacun leur part (ADR-433, précisions du 27/12/2026).

Une opération `REJECTED` pour non-conformité (plafonds dépassés, snapshot trop vieux, `PACK` non vérifié, bracelet inconnu, annulation hors fenêtre ou d'un autre vendeur) n'est **pas écrite** au grand livre et le commerçant n'est pas garanti. Une anomalie `NON_COMPLIANT_OPERATION` est ouverte. **Qui porte la perte** (ADR-58) dépend de qui a fourni le terminal (`device.provided_by`, obligatoire, `OPERATOR` par défaut) : plateforme ou partenaire → le partenaire ; organisateur → l'organisateur ; commerçant → le commerçant lui-même, sauf défaut du logiciel établi par l'enquête, auquel cas le partenaire. Quand la perte n'est pas portée par le commerçant, il est indemnisé par une écriture `ADJUSTMENT` validée à deux : crédit du commerçant, débit du compte de pertes de la partie désignée (`L-OPE-PERTES` ou `L-ORG-PERTES`). L'anomalie est close avec la référence de cette écriture, ou avec la décision « perte au commerçant ». L'indemnisation a deux lignes, sans commission ; « perte au commerçant » n'écrit rien. Réglée après le versement unique, l'indemnisation est compensée comme la vente tardive (ADR-444, §11.4) (ADR-433).

Horodatage : `occurred_at` est l'heure réelle, corrigée par l'heure de confiance du terminal ; une heure future ou antérieure au snapshot utilisé est ramenée à une borne, avec une anomalie `CLOCK_SKEW` et l'original conservé dans `metadata.device_occurred_at`. Tolérance d'horloge : 120 s.

### 9.7 Passerelle locale (V2)

**Reportée en V2** (ADR-304, ADR-308). En V1, la base refuse l'inscription d'une passerelle et la bascule de l'autorité (`CL070`, `422 GATEWAY_V2_ONLY` à l'API), et les processus de la passerelle ne démarrent pas en production : ce qui suit décrit la V2 et le code gardé, désactivé, dans le dépôt. Hors production, un interrupteur de test par partenaire, que seul le propriétaire de la base peut ouvrir, permet de lancer à la main les tests de la passerelle ; ce n'est pas une fonction de la V1.

V2 : option d'infrastructure activée par événement : un mini-PC sur le site, sur le réseau local des terminaux.

- **Internet disponible** : elle relaie vers le central et garde une copie des soldes et des mots de passe des bracelets de l'événement (flux de réplication).
- **Internet coupé** : après bascule, elle devient **la seule autorité** qui débite les portefeuilles de l'événement (`ledger.debit_authority = EDGE`). Les terminaux restent « en ligne » sur elle, sans plafond hors ligne.
- Pendant `EDGE`, le central n'accepte que les **crédits** (recharges web, webhooks PSP) et refuse tout débit de portefeuille (`DEBIT_AUTHORITY_EDGE`).
- **Ce que sert la passerelle** (ADR-52) : ventes, annulations, recharges en espèces ; au guichet, activation d'un bracelet sans frais prélevés sur le solde et caution payée en espèces, transmises ensuite au central dans la file `EDGE_SYNC`. Restent indisponibles pendant `EDGE` : caution prélevée sur le solde, frais d'activation prélevés sur le solde, restitution d'un bracelet, paiements par QR (détail : `sync_protocol.md` §9.6).
- **Bascule** : par les fonctions de bascule du schéma (S12, §14.1) : `grant_edge_authority`, `ack_edge_handover`, `fail_edge_grant`, `request_edge_release`, `complete_edge_release`, `force_central_authority`. Elles seules changent l'autorité, en appelant la fonction interne `set_debit_authority`, qui prend un verrou exclusif (les écritures prennent le même verrou en partagé), attend les écritures en vol et incrémente `authority_epoch`. L'application NE DOIT PAS appeler `set_debit_authority` (§13.1). L'état `RELEASING` du handover est posé par l'API à la réception de `POST /edge/handovers/{id}/release`, avant la vérification du rattrapage. Les requêtes de débit portent `X-Authority-Epoch` ; une passerelle qui voit une époque supérieure à la sienne DOIT cesser de débiter (`STALE_AUTHORITY_EPOCH`).
- **Retour** : la passerelle cesse de débiter, vide sa file vers le central (`POST /edge/sync-batches`, source `EDGE_SYNC`, clés d'origine des terminaux, et dans `metadata` : `origin_key`, `origin_occurred_at`, `origin_mode`, §5.4), puis le central reprend l'autorité. L'autorité DOIT être revenue au central avant le passage de l'événement en `RECONCILING` (`CL019`, §12.1).
- **Ordre de verrouillage** : les fonctions de bascule et `set_event_status` prennent d'abord les verrous consultatifs, puis les lignes (`FOR NO KEY UPDATE`), pour ne pas s'interbloquer avec les écritures.
- **Reprise forcée** (passerelle perdue) : deux personnes et constat physique ; les terminaux renvoient tout leur journal non acquitté au central.
- Sécurité : disque chiffré, certificat propre, révocation à distance, pas de clé maître. Onduleur. Wi-Fi dédié aux terminaux (5 GHz). Une seconde passerelle `STANDBY` NE DOIT PAS débiter sans promotion explicite.

### 9.8 Valeurs par défaut

Réglages de fonctionnement des terminaux (ADR-61) : colonnes de `event`, bornées par la base, envoyées dans `DeviceConfig.terminal_settings`. Ils sont réglés par le partenaire pour chaque événement, sauf la fenêtre d'annulation, réglée par l'organisateur. Une modification produit une nouvelle configuration servie (nouveau `config_id`) et s'applique au battement de cœur suivant.

| Paramètre | Défaut | Bornes | Colonne / réglé par |
|---|---|---|---|
| Délai d'une vente en ligne (connexion / total) avant repli | 2 s / 3 s | connexion 1 à 5 s ; total 2 à 6 s ; connexion < total | `online_connect_timeout_ms`, `online_total_timeout_ms` (partenaire) |
| Rejeux en ligne pendant l'interaction | 2, même clé | 0 à 3 | `online_retries` (partenaire) |
| Synchronisation des entrées en attente | 30 s | 10 à 300 s | `pending_sync_seconds` (partenaire) |
| Synchronisation de réconciliation, même en ligne | 5 min | 1 à 30 min | `reconcile_sync_seconds` (partenaire) |
| Battement de cœur | 60 s | 30 à 300 s | `heartbeat_seconds` (partenaire) |
| Fenêtre d'annulation par le terminal | 15 min | 0 à 60 min | `reversal_window_minutes` (organisateur) |
| Conservation locale après acquittement | 7 jours | 7 à 30 jours | `local_retention_days` (partenaire) |
| Délai de reconnaissance d'un renvoi de lecture | 120 s | 0 à 600 s | `tap_replay_window_seconds` (partenaire, ADR-50) |
| Validité d'un `tap_id` pour une écriture en ligne | = `tap_replay_window_seconds` (120 s) ; au moins 1 s | comme ce réglage | `consume_tap` (§7.6) |
| Tolérance d'horloge | 120 s | fixe | plateforme |
| Fraîcheur maximale du snapshot | 15 min | politique hors ligne (§9.3) | cascade, plafond du partenaire |
| Génération de snapshot | 60 s si changement ; ≤ 5 s après un blocage | fixe | plateforme |
| Taille de lot | 500 opérations ou 1 Mio | fixe | plateforme |
| Durée de vie d'un QR | 60 s | fixe | plateforme |

## 10. API

`openapi.yaml` est le contrat. Cette section fixe les règles transverses.

### 10.1 Conventions

- Préfixe `/v1`. JSON en UTF-8. Dates RFC 3339 en UTC.
- Montants : entiers en unités mineures, toujours accompagnés de la devise ISO 4217.
- Erreurs : `application/problem+json` (RFC 9457) avec un champ `code` pris dans l'énumération `ProblemCode`. Les codes sont stables : on en ajoute, on n'en change jamais le sens.
- Pagination par curseur (`cursor`, `limit`).
- `X-Request-Id` sur toutes les requêtes et réponses.
- Langue des messages : `Accept-Language` ; langues et repli au §15.
- **Codes d'erreur** : la liste de référence est `ProblemCode` du contrat. Le §5.7 ne détaille que ceux du moteur d'écritures. Une erreur imprévue rend `500 INTERNAL_ERROR`, sans détail.
- **Version du contrat** (`info.version`) : mineure à chaque ajout, majeure à chaque rupture. Elle est restée à 1.0.0 jusqu'ici ; la mission v3 livre en une seule version tous les changements décidés pendant l'audit (D-030), annoncés aux équipes clientes. Liste : `audit-spec/07_D06_interfaces/changements_contrat.md`.
- **Limite de débit générale** : `429` avec `Retry-After`, sur toutes les opérations ; valeurs au §15. Elle s'ajoute aux limites propres à certaines opérations (codes, connexions, recherches). À coder.

### 10.2 Idempotence

- En-tête `Idempotency-Key` **obligatoire** sur toute opération qui écrit (`IDEMPOTENCY_KEY_REQUIRED` sinon), sauf la liste fermée ci-dessous, vérifiée par un test (`idempotency-exceptions.spec.ts`) :

| Opérations sans clé (V1) | Raison |
|---|---|
| `getMediaAuthKey`, `lookupBalanceByClaimCode`, `searchCustomerByPhone` | Lectures par `POST` : la valeur cherchée ne doit pas figurer dans l'adresse |
| `createTap` | La lecture porte sa propre identité (compteur du bracelet, §7.6) |
| `postDeviceHeartbeat`, `ackOfflineSnapshot` | Dernier état connu : un renvoi ne change rien |
| `enrollDevice`, `refreshDeviceToken`, `requestCustomerOtp`, `exchangeCustomerOtp`, `refreshCustomerToken` | Code ou jeton à usage unique ou limité, avant toute session |
| `receivePspWebhook`, `receiveWhatsAppWebhook` | L'appelant est un tiers ; identité de l'événement reçu |
| `createPlatformAdmin`, `upsertPhoneModel`, `deletePhoneModel` | Niveau plateforme : le magasin d'idempotence est rangé par partenaire |

- Terminaux : clé `<serial>:<seq>` (§9.5), écrite telle quelle dans `journal_transaction.idempotency_key`. Exception : la clé `Idempotency-Key` d'un lot (`POST /offline-batches`, `POST /edge/sync-batches`) est son `batch_id` ; chaque opération du lot garde sa propre clé. Webhooks PSP : `<psp>:<identifiant du paiement>` (par exemple `wave:WV-88121`). Autres clients : clé libre (UUID recommandé), que le serveur préfixe (`app:`, `pos:<client_id>:`, `bo:`, et `plt:` pour une personne de la plateforme ; ADR-411).
- Même clé et même contenu : réponse d'origine, en-tête `Idempotency-Replayed: true`. Même clé et contenu différent : `IDEMPOTENCY_KEY_REUSED`. Requête encore en cours : `IDEMPOTENCY_KEY_IN_PROGRESS`.
- Une réponse d'erreur 4xx est enregistrée et rejouée à l'identique, sauf les refus transitoires de la liste fermée `DEBIT_AUTHORITY_EDGE` et `DEBIT_AUTHORITY_MOVING` : rien n'est écrit, la clé est relâchée et un nouvel essai avec la même clé s'exécute (ADR-124). Une erreur 5xx relâche aussi la clé.
- Les opérations qui n'écrivent pas au grand livre utilisent un magasin d'idempotence applicatif (§14.2).

### 10.3 Authentification

| Appelant | Schéma |
|---|---|
| Personnes (back-office, app festivalier) | Jeton porteur (JWT court + jeton de rafraîchissement) |
| Terminaux | Jeton d'appareil lié à la clé du Keystore, ou mTLS ; lots signés |
| Passerelle | mTLS avec certificat propre |
| Caisses tierces (V2) | Identifiants client (client credentials) |
| Webhooks entrants des PSP | Signature HMAC ou mécanisme du PSP, vérifiée avant tout traitement |
| Webhooks sortants (V2) | Signature HMAC par abonnement (`webhook_endpoint.secret`) |
| Seconde personne au guichet | Jeton d'approbation à usage unique, lié à l'action, en-tête `X-Approval-Token` (§3.2) |

Le partenaire de la session est déduit de l'identité authentifiée, jamais d'un paramètre de la requête.

### 10.4 Groupes d'opérations

| Groupe | Opérations principales |
|---|---|
| Terminaux | Codes d'enrôlement, enrôlement, rafraîchissement du jeton, configuration, battement de cœur |
| Bracelets | Mot de passe chiffré d'un bracelet, lecture (`/taps`), activation, consultation, caution, rendu de caution, restitution (caution, casse), remplacement |
| Paiements | Paiement (bracelet ou QR client), consultation, annulation |
| Recharges | Espèces, demande de recharge PSP, suivi |
| Webhooks PSP | Réception par fournisseur |
| Hors ligne | Snapshot courant ou delta, accusé, lots, résultat d'un lot, état des séquences, levée d'un trou |
| Intentions de paiement (V2) | Création, consultation, capture, annulation, intentions du terminal appairé |
| Webhooks sortants (V2) | Abonnements |
| QR commerçant | Création, consultation, paiement depuis l'app, annulation |
| App festivalier | Code à usage unique, jetons, profil, portefeuilles, historique, bracelets, rattachement, perte, QR client |
| Demandes d'approbation (back-office) | Liste, consultation, approbation et exécution, refus (§3.2) |
| Passerelle (V2) | Autorité de débit, bascule, canal de contrôle, réplication, resynchronisation (marquées `x-release: V2`, ADR-308) |

Les opérations qu'un terminal peut aussi appeler sur la passerelle portent l'extension `x-edge-available`.

Les opérations du back-office (organisateurs, événements, participations, catalogues, lots, clôture, versements, relevés, exports) sont au contrat et suivent les mêmes conventions.

## 11. Argent réel : encaissements, caisses, rapprochements, versements

### 11.1 Prestataires de paiement (PSP)

**Choix décidés** (ADR-70) :

- **Titulaire des comptes marchands** : la **plateforme** en modèle `PLATFORM` (ADR-313, qui modifie ADR-70 ; §4.4). Les identifiants PSP sont rangés dans Secrets Manager, rattachés à leur titulaire et jamais partagés entre titulaires. Limite connue : aucune route ne permet encore à un `PLATFORM_ADMIN` de créer une configuration au titulaire plateforme (ADR-315, OP-N237), et `storePspSecret` ne l'accepte pas (ADR-348).
- **Mobile money en direct** : un adaptateur Wave (API Wave Business : encaissement, webhooks signés, relevés) et un adaptateur Orange Money, sans agrégateur.
- **Carte bancaire, configurée par organisateur** : le partenaire choisit pour chaque organisateur aucun PSP carte, un **agrégateur local** (adaptateur V1 : PayDunya) ou un **PSP international** (adaptateur V1 : Stripe). La configuration est versionnée (`psp_configuration`, §14.2, S26) ; le festivalier choisit seulement « carte ». Un autre agrégateur ou PSP s'ajoute par un nouvel adaptateur, sans changement du reste.
- **Protection contre les contestations carte** (ADR-77) : authentification 3-D Secure obligatoire (une recharge carte sans 3-D Secure réussi est refusée) ; au plus `event.card_topup_daily_max_per_card` (100 000 par défaut) rechargés par une même carte et par jour (empreinte de carte fournie par le PSP ; au-delà, `422 CARD_DAILY_LIMIT`) ; anomalie `CARD_VELOCITY` dès que `event.card_alert_cards_per_wallet` cartes différentes (3 par défaut) ont rechargé un même portefeuille.
- **Rattachement (ADR-72, Q1)** : les configurations appartiennent à l'organisateur ; un organisateur peut en avoir plusieurs par moyen (par exemple chez deux fournisseurs). Chaque événement choisit, pour chaque moyen, l'une des configurations de son organisateur (`event_psp_selection`, S26b). Sans choix, l'événement prend la configuration **par défaut** de l'organisateur pour ce moyen. Le titulaire de la configuration DOIT être celui des comptes `A-PSP-*` du grand livre (`ledger.funds_holder_id` : la plateforme en modèle `PLATFORM`) : sinon la sélection est refusée, et une configuration par défaut qui ne convient pas oblige à choisir explicitement.

Règles communes :

- Chaque PSP est un adaptateur derrière une interface commune : initier un paiement, vérifier un webhook, interroger un statut, lire un relevé. L'adaptateur est choisi par la configuration PSP retenue pour l'événement (S26b, ou défaut de l'organisateur) au moment de la recharge, et enregistré sur la recharge (`psp_topup`).
- Un webhook DOIT être vérifié (signature), stocké brut, puis traité de façon idempotente. Un webhook inconnu ou invalide est conservé et signalé, jamais ignoré en silence. Le contenu d'une notification refusée est conservé à part (ADR-435) : 64 Ko au plus, 30 jours, 1 000 lignes au plus par jour et par compte de paiement (les comptes inconnus partagent un seul plafond) ; au-delà, seul le compteur continue. L'application l'écrit sans pouvoir le lire ; ni l'API ni le back-office ne le servent ; les en-têtes d'authentification ne sont jamais gardés ; la réponse à l'appelant ne change pas.
- Une recharge dont le webhook n'arrive pas est interrogée auprès du PSP (tâche planifiée), puis marquée `EXPIRED` après le délai du PSP.
- Les frais PSP sont écrits dans la transaction `TOPUP`, au débit du payeur configuré (`psp_fee_bearer`) ; les taux de chaque PSP sont des règles de frais (`fee_rule`), par configuration.
- Avant d'activer un PSP pour un organisateur, le partenaire DOIT vérifier que le PSP peut servir un marchand établi au Sénégal (agrément BCEAO pour un acteur local, ouverture de compte et versement en XOF pour un PSP international). Les contestations de paiement par carte suivent ADR-77 (payeur selon le contrat, 3-D Secure, contestation tardive dans le grand livre verrouillé).

### 11.2 Caisses d'espèces

Une caisse de recharge (`A-CAISSE-<n>`) fonctionne par **session** : ouverture par un caissier, opérations, fermeture avec comptage. À la fermeture, `CASH_CLOSE` met le compté en `A-TRANSIT` et passe l'écart au payeur désigné par `contract.cash_diff_bearer`. Un surplus s'écrit en sens inverse. Le dépôt en banque est un `CASH_DEPOSIT`.

**Déclaration par moyen « Autre » (ADR-351).** Au comptage, à l'aveugle (le caissier ne voit jamais le théorique), le caissier déclare, en plus des espèces, le total reçu pour chaque moyen « Autre » utilisé dans la session (`other_totals`). Une session ne se ferme que si chaque moyen utilisé a sa déclaration au dernier comptage (`CL096`, `409 OTHER_COUNT_MISSING`) ; un moyen entièrement contre-passé exige une déclaration à 0 ; un total non nul déclaré pour un moyen sans achat dans la session est refusé (`422 VALIDATION_FAILED`, ADR-420) ; un zéro est ignoré. **Comptage périmé (ADR-421).** Une session ne se ferme pas si une opération l'a touchée, en espèces ou par un moyen « Autre », après son dernier comptage : `409 CONFLICT_STATE`, rien n'est écrit, un nouveau comptage est demandé ; le refus ne dit aucun montant. La borne de 10 comptages ne refuse pas un comptage devenu nécessaire pour cette raison. **Terminal révoqué (ADR-422).** Le comptage se fait au terminal de la session ; si ce terminal est révoqué, et dans ce seul cas, un `SUPERVISOR` de l'événement le saisit au back-office, toujours à l'aveugle, et un autre superviseur ferme. Théorique, déclaré et écart par moyen ne sont montrés au caissier qu'après la fermeture. À la fermeture, `CASH_CLOSE` met en `A-TRANSIT` les espèces comptées et les totaux « Autre » déclarés, solde `A-CAISSE-<n>` (théorique) et chaque `A-AUTRE-<moyen>` (attendu), et impute l'écart total (théoriques moins comptés et déclarés, espèces et moyens ensemble) au payeur de `contract.cash_diff_bearer`. Rien n'est écrit seulement si tout est nul.

**Correction et annulation d'une recharge en espèces (ADR-471, ADR-475 ; `correctDeskTopup`).** Hors de cette correction, la base refuse d'annuler un `TOPUP_CASH` (ADR-447).

- **Deux gestes.** *Corriger* : le caissier donne le bon montant, entier, strictement positif et strictement plus petit que l'ancien. S'il manque de l'argent, il fait une seconde recharge. *Annuler* : la recharge est annulée en entier, sans la remplacer. Motif en liste fermée : montant mal saisi, mauvais bracelet, argent non reçu.
- **Écriture.** La bonne recharge (`TOPUP_CASH`) s'écrit d'abord, puis l'annulation (`REVERSAL`) de la recharge erronée, inverse exact de ses lignes, en une seule transaction : tout est écrit, ou rien. Frais d'activation, caution, achats et crédits offerts ne sont pas modifiés ; la bonne recharge ne reprend ni frais ni caution. Aucune annulation d'annulation. Une recharge ne s'annule qu'une fois ; la même demande rejouée rend la même réponse sans rien écrire. La bonne recharge peut être corrigée à son tour, avec une nouvelle validation.
- **Solde.** Le solde payé ne devient jamais négatif : sinon tout est refusé, et le refus dit si une correction reste possible, sans jamais donner le théorique de la caisse. Pour une première recharge dont les frais ou la caution ont été pris, l'annulation totale est donc refusée si le reste du solde payé est plus petit que la recharge.
- **Deux personnes.** Le caissier de la session, puis un `SUPERVISOR` de l'événement, distinct de lui, par jeton d'approbation sur place (§3.4), à usage unique, lié à cette recharge et à ce montant.
- **Caisse et bracelet.** La session de caisse de la recharge est `OPEN`, au même terminal, tenue par le même caissier. Le bracelet est relu : il est actif et c'est celui du portefeuille rechargé. Un bracelet bloqué, perdu ou remplacé fait refuser.
- **En ligne, au central seulement** : refus sur un terminal hors ligne ou quand la passerelle détient l'autorité de débit. La matrice du §12.1 s'applique : en `CLOSING`, l'annulation totale reste possible et la correction est refusée, car aucune recharge n'y est admise ; à partir de `RECONCILING`, les deux sont refusées.
- **Comptage.** Les deux écritures sont rattachées à la session : un comptage antérieur est périmé (ADR-421), la caisse ne se ferme pas sans nouveau comptage.
- **La base tient la règle par elle-même** : sans la preuve de correction de la même transaction, qu'elle seule écrit, elle refuse toute annulation de `TOPUP_CASH`, quelle que soit la voie d'écriture. Elle contrôle elle-même l'inverse exact, la session `OPEN`, le caissier et le terminal de cette session, le bracelet, le statut de l'événement, le superviseur habilité et distinct, son jeton consommé dans la même transaction, et qu'une recharge ne s'annule qu'une fois. **Limite acceptée** (porteur, 29/12/2026 ; ADR-475, OP-N456) : le PIN du superviseur est vérifié hors de la base, par l'API et le serveur d'identité ; une API entièrement compromise pourrait donc fabriquer une validation, comme pour les autres validations sur place (ADR-362).
- **Relevés et totaux.** Une recharge annulée ne compte plus dans le plafond mensuel (§6.3), l'assiette des frais du partenaire (§5.6), les totaux de recharges des écrans ni les relevés de recharges nettes. L'historique du festivalier montre la recharge erronée, son annulation et la bonne recharge, liées entre elles.
- **Suivi.** Le journal d'audit trace caissier, superviseur, terminal, session, ancienne et nouvelle recharge, montants et motif ; chaque refus d'un superviseur aussi. Un `SUPERVISOR` de l'événement et l'`ORGANIZER_ADMIN` voient la liste des corrections, par caissier et par superviseur (`listCashTopupCorrections`).
- **Festivalier prévenu** : §13.5.
- **Hors de cette règle** : l'achat « Autre » (OP-N454), la recharge en ligne, la correction après la fermeture de la caisse ou le départ du festivalier.

**Dette du guichet (modèle `PLATFORM`, ADR-313).** Les espèces encaissées appartiennent à la
plateforme : le solde de `A-CAISSE-<série>`, de `A-AUTRE-<moyen>` puis de `A-TRANSIT`, au nom du détenteur du guichet, est
sa **dette** (vue `desk_debt`, une seule). `CASH_CLOSE` l'arrête au compté et aux totaux « Autre » déclarés ; `CASH_DEPOSIT` (`A-BANQUE` /
`A-TRANSIT`), validé à deux comme aujourd'hui, la solde quel que soit le moyen d'origine de l'argent ; un dépôt supérieur à la dette est refusé par le solde non négatif de `A-TRANSIT`. Le
passage en `SETTLING` est refusé tant qu'elle reste (condition `DESK_DEBT_OPEN`, `CL019`, §12.1), qui compte aussi les comptes `A-AUTRE-<moyen>`.
Après `ends_at` + 15 jours (`desk_debt_writeoff_delay_days`, provisoire, §17.2), deux
`PLATFORM_ADMIN` la passent en créance sur le partenaire (`DESK_DEBT_TO_OPERATOR`, débit
`L-OPE-PERTES`), retenue sur son versement ; aucune dette n'est effacée. Limite connue : le passage
en créance n'est pas servi à un `PLATFORM_ADMIN` par HTTP (ADR-315, OP-N237).

### 11.3 Rapprochements

Chaque relevé PSP ou bancaire est importé dans `external_statement_line` et rapproché ligne à ligne avec une transaction (`matched_tx_id`). Un compte `A-*` est rapproché quand toutes ses lignes le sont et que les soldes concordent.

**Comptes « Autre » (ADR-351).** Le détenteur du guichet fournit, pour la durée de l'événement, le relevé du compte de réception de chaque moyen « Autre » ; la plateforme n'accède à aucun compte d'un détenteur et ne suit pas ses autres mouvements. Chaque ligne importée est unique par compte, source et référence externe. Le rapprochement se fait achat par achat : une ligne du relevé se rapproche d'un achat « Autre » de même montant et de même sens, même après la fermeture de la session. Un achat passé en perte ne se rapproche pas : le rapprochement est refusé (`409 CONFLICT_STATE`) et la ligne reste visible comme non rapprochée (ADR-420), jusqu'à l'annulation de la perte (ci-dessous). Un achat sans ligne au relevé est un écart à expliquer, que la personne qui rapproche lit (`listOtherPaymentGaps`, `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`). Une **perte confirmée** sur un achat s'écrit par l'action à deux `OTHER_PAYMENT_LOSS` (§3.4) : `ADJUSTMENT`, source `BACKOFFICE`, avec motif, au débit du payeur de `contract.cash_diff_bearer` et au crédit de `A-TRANSIT`, ce qui réduit la dette du guichet ; elle est refusée au-delà de cette dette, et pour un achat déjà rapproché, contre-passé ou déjà perdu (`CL082`). **Jamais deux fois le payeur (ADR-426).** Une perte exige la session de l'achat fermée. La fermeture a déjà imputé au payeur ce que le caissier n'a pas déclaré (§11.2) : pour une session et un moyen, la somme des pertes ne dépasse pas le total déclaré au dernier comptage (au plus l'attendu), moins les achats déjà rapprochés ; au-delà, la perte est refusée (`409 CONFLICT_STATE`, `CL082`). Ce maximum est le **reste imputable**, calculé par le serveur.

**Caisse fermée avec un manque : perte simple ou groupée (ADR-427, ADR-477).** Un achat est *restant* s'il n'est ni rapproché, ni contre-passé, ni en perte. Il y a *manque* sur un moyen quand l'attendu dépasse le déclaré au dernier comptage.

- **Perte simple.** Refusée (`409 CONFLICT_STATE`, `CL082`) tant qu'un autre achat du même moyen et de la même session est restant. Le refus dit combien il en reste et propose de les rapprocher ou de faire une demande groupée. Sans manque, rien ne change.
- **Perte groupée** (`OTHER_PAYMENT_GROUP_LOSS`). Une seule demande couvre tous les achats restants, au moins deux, de la session et du moyen. Son montant est le reste imputable, sans dépasser la somme de ces achats : personne ne le saisit. Une seule écriture `ADJUSTMENT`, avec les comptes d'une perte simple, est liée à chacun de ces achats. Si le reste imputable est nul, elle est refusée : le payeur a déjà tout supporté à la fermeture, et ces achats restent des écarts sans argent en jeu.
- **Figée, puis revérifiée.** La liste des achats et le montant sont figés à la demande. Un achat rapproché, passé en perte ou libéré avant l'approbation la fait échouer (`FAILED`), sans rien écrire.

**Annulation d'une perte (`OTHER_PAYMENT_LOSS_CANCELLATION`, ADR-477).** Quand l'argent arrive après la perte, deux personnes annulent la perte entière, simple ou groupée, avec un motif : `REVERSAL`, source `BACKOFFICE`, inverse exact. Ses achats redeviennent restants ; l'achat payé se rapproche, et une nouvelle perte reste possible sur les autres, dans la limite du reste imputable recalculé. Une perte s'annule une seule fois. L'annulation n'est admise qu'en `LIVE` et en `RECONCILING` : en `SETTLING`, elle rouvrirait une dette du guichet que plus aucun dépôt ne solderait (§12.1). Un argent arrivé après ce passage laisse donc la perte au payeur (OP-N469).

**Preuves en base (ADR-477).** L'application n'écrit ni la preuve d'une perte groupée, ni celle d'une annulation. La base relit la demande approuvée, exige deux personnes distinctes et actives (`ORGANIZER_ADMIN` de l'organisateur de l'événement ou `OPERATOR_ADMIN` du partenaire), recalcule le montant et la liste, et refuse le reste, quelle que soit la voie d'écriture. Pertes, annulations et rapprochements d'une même session s'attendent.

| Exemple : deux achats Wave de 100, déclaré 100 | Charge du payeur |
|---|---|
| Fermeture : manque de 100, reste imputable de 100 | 100 |
| Aucun des deux n'arrive : perte groupée de 100 | 200 |
| L'un arrive ensuite : perte annulée, achat rapproché, reste imputable de 0 | 100 |

**Total déclaré (ADR-478).** Il fait foi : un argent arrivé au-delà du total déclaré au comptage ne réduit pas la charge écrite à la fermeture.

**Virement d'un PSP vers la banque (ADR-429).** Quand un PSP vire à la plateforme l'argent encaissé, deux `PLATFORM_ADMIN` l'enregistrent. Le premier le demande (`requestPspSettlement` : PSP, montant net, référence bancaire) : `202`, demande `PENDING`, rien n'est écrit. Un autre l'approuve ; l'auteur qui tente de l'approuver reçoit `403` et la demande reste `PENDING`. Les deux sont réauthentifiés depuis moins de 300 s. L'approbation écrit `PSP_SETTLEMENT` (§5.4) et une ligne `psp_settlement`, que personne ne modifie ni ne supprime.

- **Refus sans écriture**, demande `FAILED` avec son motif : montant supérieur au solde du PSP dans ce grand livre (`CL007`), événement hors `LIVE` et `RECONCILING`.
- **Référence** : 1 à 200 caractères visibles, mise en forme Unicode NFC par l'API, unique par grand livre et par PSP, sans tenir compte de la casse ni des espaces de bord (`CL103`). Déjà enregistrée au moment de la demande : `409 CONFLICT_STATE`. Enregistrée entre la demande et l'approbation : demande `FAILED`, rien n'est écrit.
- **Accès** : ni le partenaire ni l'organisateur ne demande, n'approuve ou ne lit un virement (`listPspSettlements`, `PLATFORM_ADMIN` seul). Un `PLATFORM_ADMIN` atteint par son identifiant la demande rattachée à un partenaire pour cette seule action (écart accepté, ADR-430).
- **Limites connues** : un virement qui regroupe plusieurs événements se saisit événement par événement ; un virement mal saisi (OP-N395) ou reçu après `RECONCILING` (OP-N397) n'a pas encore de procédure.

### 11.4 Versements (manuels en V1)

1. Le système calcule le droit net de chaque bénéficiaire (vue `party_position`).
2. Une personne prépare un lot de versements ; une seconde le valide. `PAYOUT_INITIATED` gèle le montant dans `L-VERS-ENCOURS`. Le montant NE DOIT PAS dépasser le droit net.
3. Le système exporte le lot (CSV : bénéficiaire, moyen, numéro ou IBAN, montant, référence).
4. Le paiement est fait hors système.
5. Le résultat de chaque ligne est enregistré à deux personnes, payé comme en échec : `PAYOUT_CONFIRMED` (l'argent sort du pool) ou `PAYOUT_FAILED` (le droit est recrédité ; un nouvel ordre suivra). L'une saisit, l'autre valide (ADR-397, qui remplace sur ce point l'ADR-214). Pour un `PAYOUT_FAILED`, le valideur est aussi distinct de celui qui a préparé le lot et de celui qui l'a validé (ADR-214, inchangé). Cette règle vaut pour tout versement, par `confirmPayout` puis `validatePayoutResult` (ci-dessous) ; la base refuse de régler un versement en une seule étape (`CL098`).

Table `payout` : bénéficiaire, montant, moyen (`method`, dont `ORANGE_MONEY`), date d'initiation (`initiated_at`), auteur (`initiated_by`) et valideur (`approved_by`, distinct de l'auteur), statut (`PREPARED`, `BLOCKED`, `INITIATED`, `CONFIRMED`, `FAILED`), date due, motif de blocage, saisisseur du résultat, référence externe, transactions d'initiation et de règlement. Un versement préparé (`prepared_at`) ou initié (`initiated_at`) depuis plus de 48 h sans résultat DOIT déclencher une alerte (§12.2).

**Versement unique au partenaire (modèle `PLATFORM`, ADR-313).** Les droits des commerçants, de
l'organisateur et du partenaire forment **un seul versement par événement**, de la plateforme au
partenaire, qui paie ses organisateurs et commerçants hors du système ; la redevance de la
plateforme reste à part. Le montant est la **somme signée** des droits nets de ces trois parties,
créance restante comprise (retenue) ; il est refusé (`CL055`) s'il est nul ou négatif. Les lignes de
`PAYOUT_INITIATED` soldent chaque droit (débit s'il est positif, crédit s'il est négatif) contre
`L-VERS-ENCOURS`. En `PLATFORM`, les bénéficiaires admis par la base sont `OPERATOR`, `PLATFORM` et
`LEGAL` (casse due au compte légal) ; un versement à un commerçant ou à l'organisateur est refusé
(`CL001`). Le justificatif, ligne par ligne, se lit par `getOperatorPayoutJustification` (vue
`operator_payout_justification_detail`) ; la validation relit le montant dans la vue `operator_payout_justification`. Date, préparation, validation, blocage et résultat : ci-dessous.
**Versement refait après un échec (ADR-431).** Son justificatif reprend le détail par partie du versement échoué, au lieu
d'une seule ligne pour la part recréditée ; le total reste égal au montant du versement.

**Versement préparé par le système (modèle `PLATFORM`, ADR-295, ADR-296, ADR-413 ; mission RS).** Il remplace, pour un grand livre `PLATFORM`, les points 1 et 2 ci-dessus pour le bénéficiaire `OPERATOR` : `requestPayoutBatch` y est refusé pour lui (`409 PAYOUT_TRANSITION_REFUSED`). La redevance (`PLATFORM`) et la casse due au compte légal (`LEGAL`) restent demandées par `requestPayoutBatch`, à deux personnes (ADR-418).

- **Date due.** `due_date` = fin de l'événement (`ends_at`) + `payout_delay` jours du contrat (§4.3 ; à défaut, `default_payout_delay` du profil, 3 au départ), au plus `payout_delay_max`. Avec `payout_day_type = BUSINESS`, seuls les jours ouvrés comptent : tous les jours sauf les jours fermés du pays de l'événement (hebdomadaires, fixes ou datés, tenus par la plateforme) et les jours fermés du partenaire. Avec `CALENDAR`, tous les jours comptent. Le versement n'est jamais préparé avant l'entrée de l'événement en `SETTLING` : si le règlement est plus tardif, il est préparé à cette date.
- **Préparation.** À sa date due, et une fois les six étapes de clôture faites (§12), le système prépare, sans action humaine, un seul versement par événement : bénéficiaire `OPERATOR`, statut `PREPARED`, montant égal au justificatif. Aucun versement nul ou négatif n'est préparé (`CL055`). La préparation n'écrit rien au grand livre.
- **Cycle.** `PREPARED` → (`BLOCKED` ⇄ `PREPARED`) → `INITIATED` → `CONFIRMED` ou `FAILED`. Toute autre transition est refusée (`CL098`).
- **Validation** (`validatePayout`). Un `PLATFORM_ADMIN`, seul, valide un versement `PREPARED` : `PAYOUT_INITIATED` gèle alors le montant dans `L-VERS-ENCOURS`. Le montant est relu au justificatif à ce moment et ne peut pas le dépasser. Toute autre personne est refusée. **Écart accepté par le porteur le 21/12/2026** (ADR-413, OP-N378) : une seule personne de la plateforme engage l'argent, là où deux étaient exigées ; levée par la mission HE (second facteur obligatoire et alerte à chaque validation) ou par un retour à deux personnes.
- **Blocage** (`blockPayout`, `unblockPayout`). Un `PLATFORM_ADMIN` bloque un versement `PREPARED` avec un motif obligatoire (1 à 500 caractères), visible du partenaire, et le débloque ; un versement bloqué ne se valide pas.
- **Résultat à deux personnes** (ADR-397). Pour un versement `INITIATED`, un `PLATFORM_ADMIN` saisit le résultat, payé (`CONFIRMED`) comme en échec (`FAILED`) (`confirmPayout`), et un autre le valide (`validatePayoutResult`) ; la personne qui a saisi ne valide jamais (`CL099`). Pour un échec, le valideur est aussi distinct de celui qui a validé le versement (ADR-214). Un `PLATFORM_ADMIN` peut refuser un résultat saisi et pas encore validé (`rejectPayoutResult`, motif obligatoire, tracé) : le versement reste `INITIATED` et un résultat se ressaisit (ADR-418). La validation et le refus portent le numéro de la saisie lue : si une autre saisie l'a remplacée, ils sont refusés.
- **Le partenaire lit seulement** : son versement, sa date due, son statut et le motif de blocage. Il ne le prépare, ne le valide, ne le bloque et n'en enregistre pas le résultat (réduction de droits, ADR-413) ; l'`ORGANIZER_ADMIN` n'y a aucun accès.
- **Justificatif** (`getOperatorPayoutJustification`, vue `operator_payout_justification_detail`) : lisible par le `PLATFORM_ADMIN` (OP-N237 levé) et par le `OPERATOR_ADMIN` du partenaire concerné, jamais par un autre partenaire.
- **Jours fermés du partenaire.** Un `OPERATOR_ADMIN` ajoute et retire les jours fermés de son partenaire et lit ceux du pays et les siens, jamais ceux d'un autre partenaire ; la plateforme tient ceux du pays. Un jour fermé passé, ou qui a servi à dater un versement `PREPARED`, ne se retire pas (`CL100`).
- **Redevance liée.** `confirmRoyaltyPayment` exige `payout_id` : un versement `CONFIRMED` de bénéficiaire `PLATFORM`, du même événement et du même montant que la ligne de redevance (`CL101`). Un versement ne se lie qu'à une ligne, et une ligne qu'à un versement : un second paiement est refusé. La redevance reste à part du versement unique.
- **Vente tardive ou indemnisation réglée après le versement (ADR-444).** Au moment de la résolution d'une vente tardive (§12.1) ou de l'indemnisation d'un commerçant (§9.6), si le versement
  unique est `INITIATED` ou `CONFIRMED` et qu'aucun droit ne reste à verser, la base écrit dans la même transaction une compensation :
  un `ADJUSTMENT` à somme nulle, miroir des seules lignes de droits de cette résolution (commerçant, commission, taxe, porteur de
  la perte), au plus une fois par résolution. Aucun argent ne quitte le pool et la redevance n'est pas touchée. Versement `PREPARED`,
  `BLOCKED`, `FAILED` ou absent : rien, le versement à valider comprend la résolution. Virement échoué après une compensation : le
  versement refait porte le montant recrédité et la compensation reste due. Si le portefeuille gardait un solde, les droits ne sont
  pas à somme nulle : rien n'est compensé, un versement complémentaire les solde. La résolution et la validation d'un versement se
  suivent sous le même verrou. **Justificatif** : le relevé du commerçant (`getPartyStatement`) porte ces lignes sous « Compensation
  après versement, à payer hors système » ; la table `anomaly_resolution_compensation` en garde le commerçant, le montant net et le
  versement. Le partenaire paie le commerçant hors du système. La compensation s'écrit quel que soit le signe de ce net : nul
  (commission égale à la vente), le relevé porte « rien à payer » ; négatif (commission supérieure à la vente), il porte que le
  commerçant doit ce net, hors du système. Les relevés de l'organisateur et du partenaire gardent leurs catégories ordinaires,
  avec la mention « compensation, sans ordre de paiement ». Un événement où rien n'est à verser au partenaire n'est pas
  visé : sans versement, `CLOSED` reste refusé (OP-N418).

**Redevance de la plateforme : états d'une ligne** (`royalty_line`, ADR-328). Une ligne naît au passage de l'événement à `CLOSED`, montants figés, si la redevance n'est pas nulle. Elle n'écrit rien au grand livre ; son rapprochement avec le versement est à faire.

| Depuis | Vers | Par | Condition |
|---|---|---|---|
| (aucun) | `TO_VALIDATE` | Base | Événement `CLOSED` |
| `TO_VALIDATE`, `CONTESTED` | `TO_PAY` | Plateforme | Note obligatoire depuis `CONTESTED` |
| `TO_VALIDATE`, `TO_PAY` | `CONTESTED` | Partenaire | Motif obligatoire ; délai propre au partenaire, 1 à 90 jours, 15 par défaut (provisoire) |
| `CONTESTED` | `TO_VALIDATE` | Base | Délai de contestation passé |
| `TO_VALIDATE`, `TO_PAY`, `CONTESTED` | `BLOCKED` | Plateforme | Motif obligatoire |
| `BLOCKED` | État d'avant | Plateforme | |
| `TO_PAY` | `PAID` | Partenaire | Date et référence du paiement ; état final |

Toute autre transition est refusée (`CL029`).

Aucun remboursement festivalier : le circuit de demande, d'approbation et de paiement des remboursements est retiré (ADR-302, ADR-309). Les clés d'idempotence du back-office portent le préfixe `bo:` (§10.2).

## 12. Cycle de l'événement, clôture et contrôles

### 12.1 Statuts de l'événement

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> LIVE: configuration validée
  LIVE --> CLOSING: fin des ventes
  CLOSING --> RECONCILING: ventes arrêtées
  RECONCILING --> SETTLING: terminaux synchronisés, caisses, PSP, anomalies soldés
  SETTLING --> CLOSED: casse passée, frais calculés, versements faits, positions soldées
```

**Qui applique quoi** (ADR-51, ADR-71). Le statut d'un événement ne change que par la fonction SQL `set_event_status(événement, statut, auteur)`. Toute autre modification est refusée (`CL018`) : le déclencheur de garde exige un marqueur de transaction **et** le rôle propriétaire de la table, ce que l'application ne peut pas obtenir par `set_config`. Dans la même transaction, la fonction :

1. vérifie que le passage est prévu (diagramme ci-dessus, sans retour en arrière ; sinon `CL018`) ;
2. prend d'abord le verrou consultatif exclusif d'autorité de chaque grand livre de l'événement (portée `EVENT`, dans l'ordre des identifiants), ce qui attend les écritures en vol, puis verrouille les lignes des grands livres en `FOR NO KEY UPDATE`. `grant_edge_authority` et `force_central_authority` suivent le même ordre (verrous consultatifs, puis lignes), pour éviter les interblocages ;
3. vérifie les conditions que la base sait calculer (sinon `CL019`, le message nomme la condition), voir ci-dessous ;
4. met à jour le statut des grands livres : `DRAFT` à `LIVE` → `OPEN` ; `CLOSING` à `SETTLING` → `CLOSING` ; `CLOSED` → `LOCKED` par `lock_settled_ledger` si toutes les positions sont soldées, sinon `CLOSING` avec `locked_until` posé (voir « Clôture avec soldes restants ») ;
5. enregistre le passage dans `event_status_history` (auteur, date, total des soldes restants à la clôture).

Conditions calculées par la base :

- à partir de `RECONCILING` : l'autorité de débit de chaque grand livre DOIT être `CENTRAL` (une passerelle qui la détient encore doit la rendre d'abord) ;
- vers `SETTLING` et au-delà : compte d'attente `S-ATTENTE` à 0 ;
- vers `CLOSED` : droit net nul des commerçants, du partenaire et de la plateforme (vue `party_position`), et `L-VERS-ENCOURS` à 0 ; les six étapes de clôture faites (condition `CLOSING_STEPS_DONE`, casse en première étape, ADR-309) ;
- vers `CLOSED` : **positions soldées**, hors soldes restants tolérés (règle ci-dessous).

**Règle des positions soldées** (fonction interne `ledger_unsettled(grand livre, usages tolérés)`, ADR-71). Les comptes d'une même partie se compensent : par exemple, en fin de scénario, `L-ORG-COM` vaut −4 745 et `L-ORG-VERS` +49 825, mais le droit net de l'organisateur vaut 0. On ne demande donc **pas** que chaque compte soit à zéro. On compte comme non soldée :

- chaque **partie titulaire** (`owner_party_id` renseigné) dont le **droit net** (somme de tous ses comptes de droits) n'est pas nul ;
- chaque **compte sans titulaire** (`owner_party_id` NULL : `S-ATTENTE`, `L-VERS-ENCOURS`, portefeuilles `L-WAL-*`, `L-LEGAL-CASSE`) dont le solde n'est pas nul.

Les comptes d'argent (`A-*`) ne sont pas comptés : leur total égale celui des droits (invariant G3). Seul solde restant toléré à `CLOSED` : `LEGAL_BREAKAGE` (`breakage_destination = NONE` est retirée, ADR-309). Les crédits offerts (`WALLET_PROMO`) ne sont jamais tolérés : ils DOIVENT avoir expiré (`PROMO_EXPIRY`).

```text
set_event_status(événement, CLOSED, auteur) — pour chaque grand livre de l'événement :
  autorité de débit <> CENTRAL                         -> CL019
  solde(S-ATTENTE) <> 0                                -> CL019
  droit net d'un commerçant, du partenaire ou de la plateforme <> 0   -> CL019
  solde(L-VERS-ENCOURS) <> 0                           -> CL019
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

Les autres conditions (caisses comptées, PSP rapprochés, terminaux remontés) DOIVENT être contrôlées par le back-office avant l'appel. La base applique le statut du grand livre (§5.4, étape 4). Le moteur d'écritures DOIT en plus refuser tout type qui n'est pas dans la colonne « Types acceptés » du statut de l'événement (`VALIDATION_FAILED`), avant d'appeler `post_transaction`.

**Condition `DESK_DEBT_OPEN` (modèle `PLATFORM`, ADR-313).** Le passage vers `SETTLING` est refusé
(`CL019`, 409 `CLOSING_CONDITION_NOT_MET`, motif : montant dû en XOF) tant que `A-TRANSIT`, toute
`A-CAISSE-*` et tout `A-AUTRE-*` du grand livre ne sont pas soldés. Avant ce passage, le serveur appelle
`check_issuance_coverage` : un écart de couverture (`converti − émis ≠ 0`) ouvre l'anomalie
`ISSUANCE_COVERAGE_GAP` et refuse le passage.

| Statut de l'événement | Grand livre | Types acceptés | Condition pour passer au suivant |
|---|---|---|---|
| `DRAFT` | `OPEN` | Aucune écriture tant que le contrat de l'événement n'est pas `ACCEPTED` (la base refuse). Ensuite : `PROMO_CREDIT` (préchargements), `DEPOSIT_*` en mode D si le guichet ouvre avant | Événement publié et accepté par le partenaire ; configuration complète et valide (détenteur des fonds, contrat accepté par le partenaire et l'organisateur §4.3, profil de législation actif dans son pays, §4.1) |
| `LIVE` | `OPEN` | Tous ; `BREAKAGE` seulement sous la clé du guichet de retour (§7.9) | Décision de l'organisateur |
| `CLOSING` | `CLOSING` | Synchronisations (`OFFLINE_SYNC`, `EDGE_SYNC`), `REVERSAL` (toutes voies, sauf celui d'une perte « Autre », ADR-477), `CASH_CLOSE`, `DEPOSIT_REFUNDED`, `PROMO_EXPIRY`, `BREAKAGE` du guichet de retour, `CHARGEBACK`, crédits PSP en retard (`PSP_WEBHOOK`) ; la base refuse les recharges et ventes `ONLINE` | Ventes arrêtées ; la remontée des terminaux est contrôlée plus tard, au passage à `SETTLING` (ADR-73) |
| `RECONCILING` | `CLOSING` | Synchronisations (`OFFLINE_SYNC`, `EDGE_SYNC`) et leurs `REVERSAL`, `REVERSAL` d'une perte « Autre » (§11.3, ADR-477), `CASH_CLOSE`, `CASH_DEPOSIT`, `DESK_DEBT_TO_OPERATOR` (ADR-313, ADR-411), `PSP_SETTLEMENT`, `ANOMALY_RESOLUTION`, `ADJUSTMENT`, `DEPOSIT_REFUNDED`, `PROMO_EXPIRY`, `BREAKAGE` du guichet de retour, `CHARGEBACK` | Autorité de débit `CENTRAL` (base) ; caisses à 0 ; `A-PSP` rapprochés ; `S-ATTENTE` = 0 ; avant la date limite de synchronisation, tous les terminaux à jour (base, ADR-73) |
| `SETTLING` | `CLOSING` | D'abord `BREAKAGE` (clé `closing:…`), `DEPOSIT_FORFEITED`, `PROMO_EXPIRY` ; puis `PITCH_FEE`, `MERCHANT_DEBT_TRANSFER`, `OPERATOR_FEE`, `PLATFORM_FEE`, `DESK_DEBT_TO_OPERATOR` (ADR-313, ADR-411), `PAYOUT_*`, `DEPOSIT_REFUNDED`, `CHARGEBACK`, `ADJUSTMENT` | Six étapes de clôture faites ; droit net nul pour les commerçants, le partenaire et la plateforme ; `L-VERS-ENCOURS` = 0 ; positions soldées (règle ci-dessus), hors casse due au compte légal |
| `CLOSED` | `LOCKED` ; ou `CLOSING` s'il reste la casse due au compte légal | `LOCKED` : rien (`CL003`, aucune exception). `CLOSING` : seulement `PAYOUT_*` depuis `L-LEGAL-CASSE` | — (`lock_settled_ledger` quand ce solde est à 0) |

Si `wallet_scope = ORGANIZER`, un grand livre couvre plusieurs événements : il reste `OPEN`, et la matrice ci-dessus s'applique aux seules transactions portant l'`event_id` de l'événement concerné. Les portefeuilles ne passent pas en casse au règlement d'un événement, mais à la remise à zéro annuelle ci-dessous. **Règles du grand livre commun (audit, D-015, D-021).** **À coder par la mission v3.**

- Les conditions de clôture d'un événement (`S-ATTENTE`, `DESK_DEBT_OPEN`, positions soldées) ne regardent que les écritures qui portent son `event_id` : l'activité d'un autre événement n'empêche pas de clore.
- Chaque contrat garde sa part de casse. Quand un portefeuille commun passe en casse, la part appliquée est celle du contrat du dernier événement fréquenté : celui de sa dernière vente non annulée ; à défaut, celui de sa dernière recharge (audit, D-024).

**Remise à zéro annuelle (`uv_deadline`, audit, D-016).** Une fois par an, à la date réglée par la plateforme (31 janvier par défaut), les UV qui restent sur des événements terminés passent en casse. Cela vise surtout les portefeuilles communs, puisque le règlement a déjà vidé les autres. Un portefeuille dont le dernier événement fréquenté n'est pas terminé n'est pas touché. L'écriture est un `BREAKAGE`, au plus une par portefeuille et par an, et ne s'annule pas. **À coder par la mission v3.**

**Événement annulé (audit, D-022 ; ADR-399).** Un événement peut être annulé. Les soldes **payés** sont alors remboursés aux festivaliers **hors du système**, à partir d'une liste que celui-ci produit. C'est la seule exception à la règle sans remboursement (§6.5). L'annulation solde les portefeuilles par un **type d'écriture propre**, accepté seulement dans ce statut (ni `WALLET_REFUND`, qui reste refusé, ni `BREAKAGE`, qui enregistrerait une perte), et mène l'événement à un état final propre. Rien n'est codé, et ces points restent à décider avant de le faire (OP-N373, avec le juriste) : statuts de départ, qui annule (deux personnes), qui paie, comptes de l'écriture, sort des crédits offerts, des cautions, des ventes déjà faites et des bracelets anonymes. L'agent NE DOIT PAS choisir à la place du porteur.

**Droit de place** (ADR-40). Chaque participation d'un commerçant externe a un mode, choisi par l'organisateur (`merchant_participation.pitch_fee_mode`, défaut `DEDUCT_OR_DEBT` ; défaut « payé d'avance » décidé, à coder : §18.5, ADR-460) :

| Mode | À la clôture |
|---|---|
| `DEDUCT_OR_DEBT` (défaut) | `PITCH_FEE` du montant total. Si le commerçant passe en négatif, `MERCHANT_DEBT_TRANSFER` le ramène à 0 : la dette devient une créance de l'organisateur (`L-ORG-CREANCES`), retenue sur le versement unique au partenaire (§11.4), et un relevé « reste dû » est envoyé au commerçant |
| `DEDUCT_CAPPED` | `PITCH_FEE` du minimum entre le droit de place et le solde du commerçant ; le reste est abandonné |
| `PREPAID` | Aucune écriture : le droit de place a été payé d'avance, hors système. Le back-office enregistre la référence du paiement |

**Synchronisations tardives** (ADR-49). Une vente hors ligne ou de la passerelle est écrite automatiquement tant que l'événement est en `CLOSING` ou `RECONCILING`. Le passage à `SETTLING` exige donc, en plus de ses conditions, que tous les terminaux et passerelles de l'événement aient remonté leur dernier numéro, ou que la date limite de synchronisation soit atteinte (ADR-73). La base le contrôle dans `set_event_status` : date limite = `event_sync_deadline(événement)` = fin de l'événement (`ends_at`, à défaut l'heure du passage en `CLOSING`) + `event.sync_deadline_hours` (72 h par défaut, réglé par le partenaire). Avant cette date, `SETTLING` est refusé (`CL019`) tant qu'un terminal n'est pas à jour au sens de `event_device_sync_status` : manifesté depuis le passage en `CLOSING` (`last_seen_at`), aucun trou de numéros, aucun lot en cours, aucune anomalie `SEQ_GAP` ouverte ; les terminaux révoqués (journal importé à part) et les téléphones personnels (jamais hors ligne) sont exclus. Dès le passage en `CLOSING`, chaque terminal DOIT remonter ses opérations en attente puis envoyer un signal de vie. Après la date limite, `SETTLING` est permis même si un terminal manque (perdu, cassé). À partir de `SETTLING`, une opération synchronisée est rejetée (`SYNC_DEADLINE_PASSED`, rien n'est écrit) et ouvre une anomalie `LATE_OFFLINE_SYNC`. Le portefeuille de cette vente suit le tableau du §9.6 : bracelet bloqué avant la vente (tolérance de 120 s), portefeuille bloqué ou clos, il n'est pas débité et tout va au porteur de la perte (ADR-433, précisions du 27/12/2026). Le commerçant reste garanti : le back-office DOIT écrire la vente par une écriture `ADJUSTMENT` validée à deux (crédit du commerçant ; débit du portefeuille dans la limite de son solde ; le reste au débit de la partie désignée par `contract.offline_loss_bearer`), puis compléter le versement du commerçant. Si le versement unique est déjà passé, ce complément se fait hors du système par la compensation du §11.4 (ADR-444). Cette écriture est celle d'une vente, avec sa commission et sa taxe (ADR-49, §5.3) ; le portefeuille est débité selon `spend_order`, et la partie désignée est celle du contrat en vigueur à la date de l'opération (ADR-433). Seules les ventes et leurs annulations sont rejetées ainsi. En V2 (passerelle), une recharge ou une caution **en espèces** synchronisée après `SETTLING` est écrite (`ACCEPTED`) avec une anomalie `LATE_OFFLINE_SYNC` : l'argent est déjà dans la caisse, le refuser fausserait la caisse et priverait le festivalier de son solde (revue 2, sync_protocol §7.5). En V1, un `TOPUP_CASH` de lot est rejeté `OFFLINE_NOT_ALLOWED`, quelle que soit la date. Un grand livre `LOCKED` refuse tout (`LEDGER_LOCKED`).

**Expiration des crédits offerts et contestations** (ADR-49). `PROMO_EXPIRY` (nécessaire à la restitution d'un bracelet) et `CHARGEBACK` (une contestation peut arriver à tout moment) sont acceptés dans tous les statuts de clôture, jusqu'à `CLOSED`. **Contestation tardive retirée** (ADR-309, OP-N222) : reçue après le verrouillage, elle n'est écrite nulle part (`CL003`) ; le webhook reste en `RETRY`, repris 5 fois puis abandonné (`exhausted`, journal `psp.event.retry_exhausted`, alarme 3) ; aucune écriture, aucune anomalie, aucune demande d'approbation. Reçue entre `CLOSED` et le verrouillage, elle est écrite normalement. La mission H la rétablit dans le grand livre de l'app.

**Clôture avec casse due au compte légal** (ADR-49). Si la casse va au compte légal (`LEGAL_ACCOUNT`) et n'est pas encore versée, l'événement PEUT passer en `CLOSED` alors que `L-LEGAL-CASSE` n'est pas nul ; toute autre position DOIT être soldée. Le back-office produit alors un **relevé du solde restant**. Le grand livre ne passe pas en `LOCKED` : il reste en `CLOSING`, avec `locked_until` posé à la date de clôture, et n'accepte plus que `PAYOUT_*` depuis le compte légal. Le moteur d'écritures applique cette liste ; la base refuse seulement les écritures datées d'avant `locked_until`. Quand ce solde est à 0, le back-office appelle `lock_settled_ledger` : le grand livre passe en `LOCKED` et reçoit son scellement final (§13.7).

**Casse définitive** (ADR-302, ADR-309 ; remplace ADR-67 et ADR-75). La casse est écrite au début du règlement (première des six étapes, `SETTLING`) ou à la restitution d'un bracelet au guichet de retour (§7.9), et ne s'annule pas : pas de réclamation tardive, pas de `BREAKAGE_REVERSAL`, pas de `check_late_claim` (`CL024` réservé). Un grand livre `LOCKED` refuse toute écriture (`CL003`), sans exception. Les comptes de casse sont créés sans négatif permis (comptes créés après la migration `0105`, C-001). La colonne `ledger.late_claims_until` reste en base (historique), plus posée ni lue.

**Rappels de clôture (ADR-305, ADR-306 ; mission RS).** Tant qu'un événement n'a pas atteint l'étape suivante de la clôture, un travail planifié (processus `maintenance`, §2.3) envoie des rappels à l'`ORGANIZER_ADMIN`. Pour un événement `LIVE`, le premier part 1 h après `ends_at` (jamais avant), puis toutes les 6 h (ADR-306). Pour `CLOSING`, `RECONCILING` et `SETTLING` (ADR-420), un rappel 1 h, puis 6 h, puis chaque jour (24 h) après l'entrée de l'événement dans l'état (`event_status_history`). Chaque rappel part par e-mail et par notification du back-office, jamais par SMS ni WhatsApp (ADR-306, ADR-414), en français, anglais, espagnol, italien et portugais (à coder : aucune langue préférée n'est enregistrée, les envois partent en français, OP-N383). Un rappel n'est jamais envoyé avant son échéance ni deux fois ; plus aucun ne part une fois l'événement `CLOSED`, et le passage à l'étape suivante arrête la série. **Escalade** : après trois rappels sans action, l'envoi suivant va aussi aux `OPERATOR_ADMIN` du partenaire, une fois par étape, et l'événement s'affiche en retard (`CLOSING_LATE`) au tableau de bord du partenaire (§12.2).

Le passage d'un statut au suivant DOIT être refusé tant que ses conditions ne sont pas vérifiées ; le back-office affiche la liste des conditions et leur état.

**Ordre de clôture (ADR-309), seul valable** : fermeture des caisses, résolution des anomalies, dépôt des espèces, versements PSP ; puis, en `SETTLING`, six étapes : `BREAKAGE`, `DEPOSIT_FORFEIT`, `PROMO_EXPIRY`, `PITCH_FEES`, `OPERATOR_FEE`, `PLATFORM_FEE` ; puis les versements, le passage en `CLOSED` et le verrouillage (`LOCKED`). La casse passe avant les frais. Le scénario de référence suit cet ordre.

### 12.2 Contrôles permanents

Tâches planifiées ; tout échec DOIT déclencher une alerte à l'exploitation.

**Envoi des alertes (audit, D-041 ; ADR-405).** Une alerte **critique** part par WhatsApp et par e-mail à la personne d'astreinte de la plateforme, qui en accuse réception ; sans accusé en 10 minutes, une seconde personne est prévenue. Les autres alertes s'affichent au back-office. À coder : aujourd'hui les alertes n'atteignent personne (OP-N132). Les deux personnes sont à désigner.

| Alerte | Niveau (proposé en phase 3) |
|---|---|
| Grand livre déséquilibré, solde en cache faux, compte du mauvais côté | Critique |
| Scellement rompu ou absent, transaction interrompue après 60 s | Critique |
| Processus arrêté, base ou serveur d'identité injoignable | Critique |
| Webhook PSP abandonné, écart PSP pendant `LIVE` | Critique |
| Terminal sans nouvelle, trou de séquence, écart de caisse, versement de plus de 48 h | Back-office |

| Contrôle | Source | Fréquence |
|---|---|---|
| Somme des comptes d'un grand livre = 0 | `ledger_invariant.must_be_zero` | 5 min pendant `LIVE` |
| Droits nets = argent détenu | `party_position` et comptes `A-*` | 5 min pendant `LIVE` |
| Solde en cache = recalcul | `balance_drift` vide | Horaire |
| Comptes chauds du bon côté | `hot_account_side_check` vide | Horaire |
| PSP : grand livre = relevé | `external_statement_line` non rapprochées | Quotidien et à la clôture |
| Caisse : compté = théorique | Session de caisse | À chaque fermeture |
| Versements préparés ou initiés depuis plus de 48 h sans résultat | `payout.status` `PREPARED` (`prepared_at`) ou `INITIATED` (`initiated_at`) | Quotidien |
| Anomalies ouvertes | `anomaly.status = OPEN` | Continu |
| Scellement des grands livres, y compris `LOCKED` | Vue `ledgers_to_seal`, puis `seal_ledger` (§13.7) | 5 min |
| Trous de séquence | Registre des numéros | À chaque synchronisation |
| Échantillon de mots de passe stockés = recalcul KMS | §7.4 | Quotidien |

**Alertes du tableau de bord du partenaire** (`getOperatorDashboard`, `alerts[].type` ; mission RS) : `CLOSING_LATE` (événement dont trois rappels de clôture sont restés sans action, §12.1), `PAYOUT_BLOCKED` (versement `BLOCKED`, avec son motif, §11.4) et `ENROLLMENT_FAILURES` (échecs d'enrôlement de l'heure au-delà de `enrollment_alert_failures_per_hour`, §4.2). Leurs textes existent en français, anglais, espagnol, italien et portugais.

**Types d'anomalie** (`anomaly.kind`). Liste fermée, imposée par une contrainte `CHECK` ; ajouter un type exige une migration, une ligne dans ce tableau et un test. La colonne « Classable » dit si le back-office peut classer l'anomalie « traitée » (`classifyAnomaly`, mission 11b) : **oui** pour les 10 types qui ne laissent aucun argent en attente, la base tenant la liste (`anomaly_classifiable`) ; **non** pour les 12 autres de la base (ADR-236, ADR-411), dont le traitement exige une écriture d'argent ou a sa propre voie.

| Type | Sens | Classable |
|---|---|---|
| `OFFLINE_SHORTFALL` | Vente hors ligne synchronisée dont une part n'est pas couverte par le portefeuille ; la part va en `S-ATTENTE` (§9.6) | Non |
| `COUNTER_DUPLICATE` | Même valeur de compteur vue deux fois pour un bracelet : copie suspectée (§7.6) | Oui |
| `COUNTER_TIME_INVERSION` | Compteur plus petit sur un passage plus récent, au-delà de la tolérance (§7.6) | Oui |
| `UID_MISMATCH` | UID lu différent de celui lié au bracelet (§7.6) | Oui |
| `RETIRED_IDENTITY` | Passage avec une ancienne identité d'un bracelet `POOL` réattribué (§7.8) | Oui |
| `SEQ_GAP` | Numéro de séquence d'un terminal sans résultat final ; levé par `waiveSeqGap` à deux (§9.5) | Non |
| `CHAIN_BROKEN` | Chaîne d'un lot de terminal ou de la passerelle différente de celle calculée par le central (§5.7) | Oui |
| `CLOCK_SKEW` | Heure d'une opération hors bornes, ramenée à une borne ; original dans `metadata.device_occurred_at` (§9.6) | Oui |
| `VOID_CONFLICT` | Numéro transmis abandonné (`VOID`) par le terminal alors que la clé existe déjà au central (`sync_protocol.md`, cas limites) | Non |
| `ONLINE_CONFIRMED_MISSING` | Opération confirmée en ligne (central ou passerelle) introuvable au central, traitée selon `sync_protocol.md` §7.3 (§9.5) | Non |
| `IDEMPOTENCY_CONFLICT` | Dans un lot, même clé ou même numéro qu'une opération existante, avec un autre contenu | Oui |
| `NON_COMPLIANT_OPERATION` | Opération de lot rejetée pour non-conformité du terminal (`sync_protocol.md` §7.2), non garantie (§9.6) | Non |
| `LATE_OFFLINE_SYNC` | Opération hors ligne ou de passerelle synchronisée après le début du règlement (`SETTLING`) : vente ou annulation non écrite, à écrire par le back-office ; en V2, recharge ou caution en espèces de la passerelle écrite et signalée (§12.1, synchronisations tardives) | Non |
| `PSP_MISMATCH` | Notification PSP qui ne correspond pas à la recharge initiée (configuration, montant ou devise) : rien n'est écrit (§11.1) | Non |
| `PSP_TOPUP_OVER_LIMIT` | Recharge carte ou mobile reçue mais refusée par un plafond réglementaire : non créditée, à rembourser au payeur (§11.1) | Non |
| `PSP_TOPUP_NOT_CREDITED` | Paiement réussi chez le PSP mais non crédité hors plafond (3-D Secure, grand livre fermé) : montant encaissé et grand livre portés par l'anomalie, remboursement au payeur hors plateforme (§11.1, ADR-133, OP-N82) | Non |
| `EDGE_REPLAY_FAILED` (V2) | Activation ou caution en espèces décidée par la passerelle et impossible à rejouer au central : espèces au compte d'attente (sync_protocol §9.6) | Non |
| `CARD_VELOCITY` | Plusieurs cartes différentes (au moins `event.card_alert_cards_per_wallet`) ont rechargé un même portefeuille (§11.1, ADR-77) | Oui |
| `SIGNATURE_MISMATCH` | Signature d'originalité lue différente de celle enregistrée à la personnalisation : une autre puce se fait passer pour le bracelet (§7.6, ADR-59). Aussi : opération hors ligne reçue sans signature pour une puce qui en a une enregistrée (opération gardée, sans liste noire) | Oui |
| `PERIOD_CLOSED_OPERATION` | Opération de lot rejetée parce que sa date est dans une période close ou que le grand livre est `LOCKED` ; le terminal n'est pas fautif, traitement manuel au back-office (`sync_protocol.md` §7.2, contrôles de période) | Non |
| `CASH_DIFF` | Écart de caisse (compté différent du théorique) à la fermeture d'une session (§11.2) | Oui |
| `ISSUANCE_COVERAGE_GAP` | Écart de couverture de l'émission (converti différent d'émis), constaté avant le passage à `SETTLING`, qui est refusé (§12.1 ; ADR-313, ADR-411) | Non |
| `SALE_LINES_MISMATCH` (mission v3, pas encore en base) | Vente hors ligne acceptée dont les lignes de catalogue sont invalides (§9.6 ; audit, D-018) | Oui |

*Note du 24/11/2026 (décision du porteur, mission 11b, ADR-235).* Le schéma (`CHECK` de `anomaly.kind`, migration `0038`) compte **23 types** ; ce tableau en listait 22 : `PSP_TOPUP_NOT_CREDITED` (ADR-133) manquait. Le schéma prime (§0.3) : la ligne est ajoutée, **aucun type n'est ajouté ni retiré** de la base. La mission 11b n'écrit aucune résolution d'argent : les 13 types « non classables » gardent leur voie de traitement actuelle, ou attendent la mission des résolutions d'anomalie (OP-N185).

*Mission AL (ADR-411, 26/12/2026).* Le `CHECK` de `anomaly.kind` compte **22 types**, `ISSUANCE_COVERAGE_GAP` compris : 10 classables, 12 non. `SALE_LINES_MISMATCH` s'ajoutera avec la mission v3.

*Mission B (ADR-309, 02/12/2026).* `LATE_CHARGEBACK` et `CASH_TOPUP_OVER_LIMIT` sont retirés de la liste : le `CHECK` de `anomaly.kind` (migration `0104`, posé `NOT VALID`) compte désormais **21 types** ; les lignes passées restent lisibles. Une anomalie `CASH_TOPUP_OVER_LIMIT` encore `OPEN` n'a plus de garde de fermeture et fait refuser `release_media` (OP-N224).

### 12.3 Relevés et exports

- **Commerçant** : ventes brutes, annulations, commissions, droit de place, versements, solde.
- **Festivalier** (dans l'app) : recharges, crédits offerts, frais, cautions, achats, casse. Une recharge corrigée ou annulée y apparaît avec son annulation et la bonne recharge, liées entre elles (`reverses_id`, `reversed_by_id` ; `corrects_id` sur la bonne recharge) ; les relevés de recharges nettes ne comptent pas la recharge annulée (§11.2, ADR-475).
- **Organisateur** : ventes internes, commissions, droits de place, frais festivaliers, casse, cautions acquises, moins frais PSP, frais du partenaire, crédits offerts consommés et pertes ; cautions encore détenues.
- **Partenaire** : frais facturés, part de casse, moins la redevance. **Plateforme** : redevance par partenaire et par devise.
- **Export comptable** par entité, par la table `account_mapping` (entité, `purpose`, type de transaction → compte légal), qui DOIT être configurable et non codée. Correspondance indicative SYSCOHADA, **écrite pour l'ancien modèle** où l'organisateur était émetteur et détenteur des fonds ; à refaire avec l'expert-comptable pour le modèle `PLATFORM` (OP-N3) :

| Opération | Débit | Crédit |
|---|---|---|
| Recharge mobile money ou carte | Créance sur PSP (classe 4) ou 585 | 4191 Clients, avances reçues |
| Recharge en espèces | 571 Caisse | 4191 |
| Vente chez un commerçant externe | 4191 | Compte de tiers « fonds à reverser » (classe 4) |
| Vente interne | 4191 | 701 / 706 + 443 |
| Commission, droit de place, frais festivalier | Tiers commerçant ou 4191 | 706 + 443 |
| Frais PSP | 631 | Créance sur PSP |
| Frais du partenaire | Classe 6 + 445 | 401 |
| Crédits offerts consommés | Charge selon la nature (classe 6) | 4191 |
| Casse | 4191 | Classe 7 (part organisateur) ; tiers (part partenaire) |
| Caution encaissée | 4191 (mode C) ou 571 / PSP (mode D) | Dépôts et cautionnements reçus (classe 4) |
| Caution acquise | Dépôts et cautionnements reçus | Classe 7 |
| Versement à un commerçant | Tiers commerçant | 521 |

La recharge n'est pas du chiffre d'affaires, ni les ventes des commerçants externes. Si le partenaire est émetteur, c'est lui qui porte 4191 et les comptes de tiers.

## 13. Sécurité et données personnelles

### 13.1 Isolation

- RLS forcée sur toutes les tables métier, filtrée sur `app.operator_id`.
- Toute fonction `SECURITY DEFINER` exposée au rôle applicatif et qui reçoit un identifiant DOIT appeler `assert_tenant(tenant_of_<objet>(id))` en premier. Un objet d'un autre partenaire renvoie la même erreur qu'un objet inexistant, sans détail.
- Les fonctions internes, appelées seulement par des fonctions déjà gardées, DOIVENT être retirées au rôle applicatif : `set_debit_authority` (seules les fonctions de bascule de S12 l'appellent, §9.7), `check_wallet_limits`, `wallet_currency`, `ledger_jurisdiction`, `deposit_accounts`, `advance_device_seq`, `advance_device_chain`, `ledger_purpose_balance`, `ledger_unsettled` et les fonctions `tenant_of_*`. Le schéma de référence fait `REVOKE EXECUTE … FROM PUBLIC` sur chacune (le droit par défaut de `PUBLIC` suffirait sinon à les appeler) ; une migration NE DOIT PAS le rendre au rôle applicatif.
- La table `party` est sous RLS : un partenaire voit ses parties, sa propre fiche et la plateforme. Les configurations et règles de frais de niveau plateforme (`operator_id` NULL) sont lisibles par tous les partenaires, jamais modifiables par eux.
- Les vues sont en `security_invoker = true`. `vendor_public` et `edge_device_seq_acked` s'y alignent sans exposer `pin_hash` (ADR-439, ADR-411). `cashless_edge` ne lit plus `edge_device_seq_acked` en direct : ce droit ne servait à rien.
- Un test DOIT échouer si `assert_tenant` est neutralisé (le test existe dans la suite pgTAP ; il DOIT être conservé).

### 13.2 Clés et secrets

- Clés maîtres et clés de signature dans AWS KMS ; jamais dans le code, les variables d'environnement ou la base en clair.
- Rôles IAM séparés (§3.2) : API publique (sans `kms:Decrypt` ni `kms:GenerateMac` sur les clés des bracelets) ; service des clés de bracelet (`/media/auth-keys` et snapshots, `kms:Decrypt`) ; service de personnalisation ; service du contrôle quotidien ; service de signature.
- Exception : la clé de signature des snapshots de la passerelle n'est pas dans le KMS (§9.4).
- Secrets applicatifs (identifiants PSP, secrets de webhooks) dans AWS Secrets Manager, rattachés au titulaire du compte marchand (§11.1).
- Clés des terminaux dans l'Android Keystore (non exportables) ; données locales chiffrées (SQLCipher). **Terminaux iOS (ADR-455)** : clé dans le Keychain ou le Secure Enclave, non exportable ; attestation de l'application (App Attest) à l'enrôlement ; base locale chiffrée comme sur Android. À coder avec l'application.
- **Photos des reçus « Autre »** (ADR-352, ADR-417) : rangées dans un compartiment S3 privé, distinct de celui des scellements et sans verrou ; la base ne garde que la clé d'objet, l'empreinte et l'échéance ; une photo échue n'est plus servie, même avant sa suppression ; chiffrées par l'API avant l'envoi (AES-256-GCM) avec l'anneau `RECEIPT_KEYRING` (clé active `RECEIPT_ACTIVE_KID`) de la configuration du processus, sur le modèle d'`IBAN_KEYRING`. Un démarrage en production sans anneau est refusé. **Écart accepté par le porteur le 11/12/2026** (secret plus exposé, OP-N324) : la clé n'est pas dans le KMS ; levé par la mission d'hébergement (clé au KMS, chiffrement par enveloppe). Aucune photo dans un journal.
- **Inventaire des secrets (ADR-455).** Chaque secret applicatif (clés de hachage, secrets de webhooks, trousseaux des photos et des IBAN, mots de passe des rôles de base) est inscrit dans un inventaire unique du guide d'exploitation, avec son lieu de stockage. Tout secret applicatif va dans AWS Secrets Manager ; les écarts acceptés (OP-N324, OP-N326) gardent leur ADR et une mission de levée.
- **Données interdites dans les journaux techniques (ADR-455).** Un journal NE DOIT contenir ni numéro de téléphone, ni PIN, ni code à usage unique ou de rattachement, ni jeton, ni `PWD` ou `PACK` de bracelet, ni IBAN, ni donnée d'identité. Ces champs sont masqués à la source, et un test automatique échoue si l'un d'eux apparaît dans un journal. À coder.

### 13.3 Journal d'audit

Toute action d'administration et toute action à double validation DOIT être écrite dans un journal d'audit en ajout seul : acteur, rôle, action, objet, valeurs avant et après, valideur, date, adresse IP ou terminal. **Le journal d'audit est scellé** par le même mécanisme que le grand livre (§13.7 ; `audit_seal`) et copié hors de la base (ADR-455).

### 13.4 Terminaux

Appareil rooté, attestation invalide ou application altérée : révocation. Code PIN vendeur obligatoire. Verrouillage de l'écran en mode kiosque sur les terminaux dédiés.

**Durées de session (relevées dans la configuration du serveur d'identité, `tools/keycloak/`, ADR-455).** Back-office : jeton d'accès 5 minutes, inactivité 30 minutes, durée maximale 8 heures. Terminaux : jeton d'accès 5 minutes, inactivité et durée maximale 12 heures ; verrou après 10 échecs de PIN, attente maximale 15 minutes. Ces valeurs sont les valeurs de référence. La durée du jeton de rafraîchissement et la révocation d'une session ne sont pas fixées : à décider avant la mission d'hébergement.

### 13.5 Données personnelles

- Minimisation (ADR-353) : un festivalier anonyme n'a aucune donnée personnelle. Un compte a un numéro de téléphone vérifié et un profil (date de naissance, sexe, ville, quartier, photo facultative) ; une personne du personnel a le même profil.
- Durée de conservation des historiques des festivaliers identifiés : paramètre du profil de législation (`rules.retention_days`). À l'échéance, les données personnelles sont anonymisées ; les écritures comptables sont conservées, sans lien nominatif. Valeurs : OP-N12. **Pas encore codé pour le numéro et l'historique du compte** (seul le profil est anonymisé) : une mission dédiée le fait avant le premier événement réel (audit, D-028, OP-N328).
- **Aucune donnée personnelle dans `memo` ni `metadata`** d'une écriture (nom, téléphone, e-mail) : ces champs sont scellés (§13.7), et les effacer ensuite romprait la chaîne. Un test DOIT le vérifier (audit, C-D05-008 ; mission d'anonymisation).
- **Date de naissance et sexe** (ADR-455) : facultatifs et jamais bloquants, jusqu'à l'avis du juriste (OP-N327). Aucune collecte pour une personne qui se déclare mineure ; le seuil d'âge est fixé par le juriste.
- **Message après la correction d'une recharge** (ADR-471, ADR-475). Le festivalier dont le portefeuille a un compte au téléphone vérifié reçoit un seul message par correction ou annulation : WhatsApp s'il est configuré, sinon SMS ; SMS aussi après un échec définitif de WhatsApp. Il porte l'événement, l'ancien montant et le nouveau, ou « annulée » ; jamais de solde, de nom ni de lien. Dans la langue du festivalier, à défaut en français : la base ne connaît pas encore cette langue, le texte part donc en français (OP-N455). Le message est mis en file avec l'écriture, 5 essais au plus ; un échec d'envoi n'annule jamais l'opération et reste visible de l'exploitant. Le numéro n'est pas recopié dans la file ; la fermeture du compte annule les messages en attente (la fermeture elle-même reste à coder, mission AF, OP-N466). Un bracelet anonyme ne reçoit rien. Aucun faux canal en production.
- **Notification dans l'application (ADR-476).** Chaque correction ou annulation écrit aussi, dans la même transaction, une ligne dans la liste de notifications du compte rattaché au portefeuille, que WhatsApp ou le SMS parte ou non. Le festivalier lit la liste, le nombre de non lues, et marque une ligne comme lue ; il ne voit que les siennes. Une alerte part en plus vers ses téléphones enregistrés : texte général, sans montant, événement ni nom, car elle passe par Google ou Apple. Le jeton d'un téléphone appartient à un seul compte à la fois ; il est retiré à la demande, à la fermeture du compte et quand le fournisseur le dit périmé ; il n'est jamais journalisé. **Envoi incertain** : si le fournisseur ne répond pas, le message est renvoyé, 5 essais au plus ; un doublon est possible et accepté (porteur, 29/12/2026). Échec définitif : ligne d'alerte dans les journaux, sans numéro ni jeton.
- **Aucune donnée directement identifiante dans une ligne scellée ni dans le journal d'audit** (ADR-455) : seulement des identifiants opaques. L'anonymisation ne touche que les tables d'identité. Un test automatique le vérifie. À coder.
- **Acceptation des conditions** (ADR-455). La version, la date et la langue des conditions acceptées sont enregistrées à la création du compte. Pour un bracelet anonyme, les conditions sont affichées et acceptées au guichet. Le consentement WhatsApp est enregistré et aligné avec le contrat (champs à ajouter au contrat de la mission v3). À coder.
- **Registre des sous-traitants et des flux de données** (ADR-455) : produit depuis `docs/SERVICES-EXTERNES.md` et le tableau ci-dessous, validé par le juriste avant la production.
- **Restauration d'une sauvegarde** : les anonymisations faites après la date de la sauvegarde DOIVENT être rejouées avant la remise en service.

| Donnée | Finalité | Durée | À l'échéance |
|---|---|---|---|
| Compte festivalier (numéro, historique nominatif) | Compte, paiements | 13 mois après la dernière activité (OP-N12, à confirmer) | Anonymisation ; à coder (D-028) |
| Profil festivalier et personnel | ADR-353 | `rules.retention_days` | Champs et photo effacés |
| Écritures comptables, sans nom | Obligation comptable | 5 ans (OP-N12, à confirmer) | — |
| Identification (KYC, 4 derniers caractères) | Plafonds réglementaires | **Provisoire** : 5 ans après la fin de la relation (ADR-455), à valider par le juriste | Effacement |
| Personnel et vendeurs | Droits, traçabilité | **Provisoire** : 5 ans après la fin de l'accès (ADR-455), à valider par le juriste | Anonymisation |
| Journal d'audit | Traçabilité | **Provisoire** : 5 ans, comme les écritures (ADR-455), à valider par le juriste | Archivage hors ligne, puis purge |
| Journaux techniques | Exploitation | **Provisoire** : 90 jours (ADR-455), à valider | Purge |
| Sauvegardes | Reprise | **Provisoire** : 35 jours (ADR-455), à valider ; les anonymisations sont rejouées à la restauration | Purge |
| Codes à usage unique | Connexion | **Provisoire** : 7 jours après l'expiration (ADR-455) | Purge |
| Notifications WhatsApp (corps bruts) | Preuve d'envoi | 30 jours (ADR-343, OP-N319) | Purge |
| Message de correction d'une recharge (file d'envoi) | Prévenir le festivalier (ADR-475) | 30 jours après l'état final | Purge |
| Notification dans l'application et jeton d'un téléphone | Prévenir le festivalier (ADR-476) | Notification : 12 mois (provisoire, OP-N457) ; jeton : jusqu'à son retrait ou la fermeture du compte | Purge |
| Contenu d'une notification de paiement refusée (§11.1) | Enquête sur un incident | 30 jours (ADR-435) | Purge |
| Photo d'un reçu « Autre » | Rapprochement | 90 jours après le rapprochement (ADR-352) ; ou la perte confirmée, sauf si cette perte est annulée avant l'effacement (ADR-477) ; sans limite si jamais rapproché, achat contre-passé compris (OP-N325, ADR-416) | Effacement |
| Journal local d'un terminal | Reprise | 7 à 30 jours après acquittement (§9.8) | Effacement par l'app |

Les durées marquées « provisoire » sont des propositions de l'audit : le juriste DOIT les valider, ou les corriger, avant la production. Les durées « à fixer » bloquent la production.

- **Droits des personnes (ADR-453, remplace ADR-404).** Deux opérations de l'API, pour le festivalier connecté : la copie de ses données, et la demande de fermeture du compte. Chacune exige un code à usage unique envoyé au numéro vérifié, et reçoit une réponse dans les 30 jours. La fermeture s'appuie sur l'outil d'anonymisation (D-028) ; les écritures restent, sans lien nominatif. L'application a un écran pour chacune. Le support garde une procédure écrite (preuve d'identité, délai, trace) pour les cas où l'application n'est pas utilisable. À coder (contrat de la mission v3, mission AF).
- **Responsable du traitement, déclarations à la CDP, registre des traitements, mineurs** : non fixés, en attente du juriste. Le registre se tirera du tableau ci-dessus.
- Localisation des données : région paramétrable ; `eu-west-3` (Paris) à titre provisoire (ADR-65).

### 13.6 Audit de sécurité externe

Un audit externe en deux temps est prévu (ADR-44) :

1. **Revue de conception**, dès maintenant, sur les documents : cloisonnement entre partenaires, gestion des clés KMS, format et protection des bracelets, protocole hors ligne et passerelle. Ses conclusions peuvent modifier cette spécification.
2. **Test d'intrusion** de l'API, de l'app terminal, de l'app festivalier et de la passerelle, avant le premier événement pilote. Aucun argent réel ne DOIT être encaissé avant la correction des failles jugées critiques ou élevées.

La CI DOIT échouer sur une faille connue, élevée ou critique, d'une dépendance de production (ADR-395). L'analyse statique n'est pas exigée à ce stade. Le test de cloisonnement sur toutes les routes reste un critère d'acceptation (§16). **Registre de menaces (ADR-455)** : un registre par composant (API, serveur d'identité, back-office, terminaux, app festivalier, base, KMS et secrets, services externes) DOIT être écrit avant la revue de conception externe, qui n'a pas encore eu lieu. Il se joint à la SPEC en annexe.

**Incidents.** Une fiche d'une page par type d'incident DOIT exister avant le premier événement réel : terminal volé, clé compromise, compte d'administrateur volé, partenaire à couper, fuite de données, grand livre incohérent. Chacune dit qui décide, quoi couper, qui prévenir et sous quel délai, quoi garder comme preuve. Le délai légal de déclaration d'une fuite est demandé au juriste. Elles font partie du guide d'exploitation (mission d'hébergement).

**Avant le premier événement réel** : liste unique de ce qui bloque, dans `audit-spec/18_D17_synthese/avant_premier_evenement_reel.md`. Le dépôt public contient la liste des écarts ouverts : sa visibilité est à revoir avant la mise en production.

### 13.7 Scellement du journal

Toutes les 5 minutes, une tâche DOIT parcourir la vue `ledgers_to_seal` (grands livres qui ont des lignes après leur dernier scellement, **quel que soit leur statut**, `LOCKED` compris : un grand livre verrouillé ne reçoit plus d'écriture (§5.7), mais ses dernières lignes peuvent rester à sceller) et sceller chacun (ADR-46), par `seal_ledger(grand_livre)` :

1. **Plage.** Du dernier `posting.id` scellé + 1 jusqu'à `W` = plus grand `posting.id` du grand livre dont la transaction a été enregistrée (`recorded_at`) il y a plus de 5 minutes. Sans nouvelle ligne, rien n'est scellé.
2. **Durée maximale d'une transaction SQL : 60 s** (ADR-55). Le rôle applicatif DOIT avoir `transaction_timeout = 60s` (PostgreSQL 17), `statement_timeout = 30s` et `idle_in_transaction_session_timeout = 10s`. Les tâches d'exploitation (migrations, scellement, exports) utilisent un autre rôle et NE DOIVENT PAS écrire au grand livre. En filet de sécurité, une tâche de surveillance DOIT, toutes les 10 s, repérer dans `pg_stat_activity` toute transaction du rôle applicatif ouverte depuis plus de 60 s, l'interrompre (`pg_terminate_backend`) et lever une alerte. La coupure ne vise que les rôles applicatifs qui ont déjà `transaction_timeout = 60s` (liste fixe) ; les autres sessions (migration, sauvegarde, scellement, propriétaire) sont signalées, jamais coupées (ADR-436, ADR-411). Avec un délai d'au moins deux fois cette durée, aucune écriture ne peut encore apparaître sous `W` après le scellement. Un délai trop court ne perd rien en silence : l'écriture tardive fait échouer la vérification (alerte).
3. **Ligne canonique** d'une écriture, en UTF-8, champs séparés par `|`, terminée par `\n` : `posting.id | transaction_id | line_no | account_id | amount | memo | type | idempotency_key | request_hash | occurred_at | source | event_id | reverses_id | created_by | approved_by | device_id | media_id | config_version_id | metadata` (`occurred_at` en UTC, `AAAA-MM-JJTHH:MI:SS.ffffff` ; `metadata` en texte JSON ; un champ NULL est omis avec son séparateur, comme le fait `concat_ws` dans `ledger_lines_sha256`, qui fait foi). Modifier l'auteur, le valideur, la source ou les métadonnées d'une écriture scellée est donc détecté (ADR-71). `lines_sha256` = SHA-256 de la concaténation des lignes de la plage, dans l'ordre de `posting.id`.
4. `seal_hash = SHA-256(seal_hash précédent ‖ ledger_id ‖ premier posting.id ‖ dernier posting.id ‖ lines_sha256)`, identifiants de grand livre sur 16 octets bruts, bornes sur 8 octets gros-boutistes. Le premier scellement part de `SHA-256("CASHLESS/SEAL/v1" ‖ ledger_id)` (`ledger_seal_genesis`).
5. Enregistrer le scellement (`ledger_seal`, en ajout seul) et le copier **hors de la base**, dans un stockage en écriture unique (S3 Object Lock, mode conformité), sous un compte AWS distinct de celui de la base ; renseigner ensuite `external_ref` (une seule fois).
6. Une tâche quotidienne DOIT exécuter `verify_ledger_seals` sur les 24 dernières heures (lignes modifiées, supprimées ou ajoutées dans une plage scellée, chaîne rompue) et comparer chaque `seal_hash` à sa copie externe ; tout écart déclenche une alerte critique.

Le scellement n'intervient pas dans l'écriture des transactions et ne ralentit pas les ventes. Un grand livre qui passe `LOCKED` reçoit un scellement final (`seal_ledger(grand_livre, interval '0')`, appelé par `lock_settled_ledger`).

## 14. Compléments de schéma

Cette section sert d'index vers les tables principales. Le schéma réel est le résultat des migrations ; il se lit dans `packages/ledger-sql/schema_consolide.sql`, produit depuis elles et jamais modifié à la main (ADR-400).

**Règle de migration (ADR-455).** Un changement du schéma se fait en deux temps : ajouter, puis retirer ; une contrainte nouvelle est posée `NOT VALID`, puis validée. Une migration est essayée sur une copie de la base avant chaque événement et reste compatible avec la version précédente de l'API. Chaque migration porte son retour arrière écrit, ou la raison pour laquelle il est impossible. Elle n'est jamais jouée pendant un événement `LIVE`.

**Versions de terminal (ADR-455, complète D-029).** La plateforme fixe la version minimale du protocole hors ligne ; elle accepte les deux versions les plus récentes. Les changements du protocole sont gelés pendant un événement `LIVE`. Hors `LIVE`, le terminal en dessous du minimum est averti, puis ne peut plus ouvrir de session ; une session en cours n'est jamais coupée. À coder.

### 14.1 Déjà dans le schéma de référence

Les éléments critiques du protocole hors ligne, de la passerelle et du scellement sont écrits dans `schema_grand_livre_cashless.sql` (section 18, ADR-47), avec la RLS forcée, `operator_id`, les gardes `assert_tenant` et leurs tests pgTAP. L'agent NE DOIT PAS les réécrire ; il les appelle depuis l'API et peut les compléter par migrations sans en affaiblir les contrôles.

| # | Élément | Contenu | Utilisé par |
|---|---|---|---|
| S4 | `device` (colonnes) | `contiguous_acked_seq`, `last_seq` (plus grand reçu), `next_seq_floor`, `last_chain_seq`, `last_chain_hash`, `agreement_public_key` (ECDH P-256), `cert_sha256`, `personal_phone` | §9.4, §9.5 |
| S6 | `device_seq_registry` | Registre en ajout seul ; `record_device_seq` (idempotent, CL002 si autre contenu, avance la plage continue, clôt `SEQ_GAP`), `device_missing_seqs`, `waive_seq_gap` (deux personnes ; `CL010` si un lot en cours couvre le numéro) ; borne `max_seq_jump()` (10 000, `CL021`) | §9.5 |
| S7 | `offline_batch` | `open_offline_batch` (idempotent sur `batch_id`, un lot en cours, 1 à 500 opérations, chaînage, anomalies `SEQ_GAP` et `CHAIN_BROKEN`), `complete_offline_batch` (chaque numéro a un résultat final) ; lot `PROCESSING` depuis plus de 15 min passé `REJECTED` (`ABANDONED`) à l'ouverture du suivant ; borne `CL021` | Reprise d'un lot |
| S8 | `offline_snapshot` (en-tête) et `snapshot_signing_key` | En-tête complet stocké et contrôlé (version croissante, delta sur base connue, époque courante, clé centrale active) ; ajout seul ; une clé active par signataire | §9.4 |
| S9 | `offline_snapshot_rows` (vue) | Une ligne par rattachement ouvert et par devise ; `last_counter`, statut du portefeuille, mot de passe chiffré | §9.4 |
| S10 | `offline_policy_history`, `device_config_served` | Version de politique et historique automatiques ; `record_config_served` (`config_id` stable), `policy_in_force` | §9.5, contrôle « plafonds en vigueur » |
| S11 | `effective_offline_policy` | Terminal sans événement : une politique, hors ligne interdit (testé) | §9.3 |
| S12 | **V2, désactivé en V1** (ADR-304, garde `CL070` de la migration 0103 sur `register_edge_gateway`, `edge_grant_authority`, `edge_ack_handover` et sur la création d'un grand livre `EDGE`, ADR-308) : `debit_authority_handover`, `edge_gateway` (colonnes) | Transitions contrôlées ; `grant_edge_authority` (filigrane), `ack_edge_handover`, `fail_edge_grant`, `request_edge_release`, `complete_edge_release`, `force_central_authority` (deux personnes, passerelle révoquée) ; elles seules appellent la fonction interne `set_debit_authority` (§13.1) | §9.7 |
| S13 | `edge_sync_registry` | `record_edge_seq` : ordre strict, idempotent, chaîne calculée par le central, clé d'origine unique | §9.7 |
| S24 | `kyc_verification` | Ajout seul (seule la révocation, avec auteur et motif) ; 4 derniers caractères seulement ; `customer_kyc_level`, `wallet_kyc_level` calculés (ADR-54), utilisés par `check_wallet_limits` | §6.3 |
| S25 | `ledger_seal` | `seal_ledger`, `verify_ledger_seals`, `ledger_seal_genesis`, vue `ledgers_to_seal` ; ajout seul, `external_ref` renseignée une fois | §13.7 |
| — | Statut de l'événement (schéma, section 19) | `event_status_transition`, `event_status_history`, `set_event_status`, `ledger_unsettled`, `lock_settled_ledger` (ADR-51, ADR-71) | §12.1 |
| — | Passages et marge de recharge | `register_tap` (renvoie `tap_id`), `consume_tap`, `wallet_topup_headroom` | §7.6, §8.5 |
| — | `approval_request` (schéma, section 18h) | Demandes d'approbation du back-office (ADR-74) : action (liste fermée), objet visé, paramètres figés, auteur, expiration 24 h, statut (`PENDING`, `APPROVED`, `REJECTED`, `EXPIRED`, `EXECUTED`, `FAILED`), valideur ≠ auteur, transaction exécutée ou raison de l'échec ; `decide_approval_request` ; garde (contenu figé, passages permis) ; `CL023` | §3.2 |

### 14.2 Livrés par migration

Toutes ces tables existent (vérifié le 21/12/2026). Une table nouvelle s'ajoute par migration, avec la RLS forcée, `operator_id` et des tests pgTAP pour chaque contrainte.

| # | Élément | Contenu minimal | Utilisé par |
|---|---|---|---|
| S1 | `app_user`, `role_assignment` | Utilisateur (e-mail ou téléphone, statut), rôle (§3.2) et portée (plateforme, partenaire, organisateur, événement, commerçant) | Back-office, double validation |
| S2 | `vendor` | Vendeur d'un commerçant, empreinte du code PIN (argon2id), statut | Terminal |
| S3 | `audit_log` | Ajout seul : acteur, action, objet, avant, après, valideur, date, origine | §13.3 |
| S5 | `device_enrollment_code`, `device_refresh_token` | Empreinte du code, portée, mode, expiration, usage unique ; empreinte du jeton, expiration, révocation | Enrôlement |
| S14 | `psp_topup`, `psp_event` | Recharge PSP en attente (portefeuille, PSP, montant, frais, statut `PENDING`/`SUCCEEDED`/`FAILED`/`EXPIRED`, référence PSP) ; webhook brut (signature valide, reçu, traité) | §11.1 |
| S17 | `customer_identity`, `otp_challenge` | Téléphone E.164 vérifié ; défi (empreinte du code, expiration, tentatives) | §8.5 |
| S18 | `catalog_category`, `catalog_item`, `sale_line` | Catégorie (point de vente, libellés FR/EN, ordre) ; article (catégorie, libellés FR/EN, prix TTC, taux de taxe en points de base, actif) ; lignes d'une vente (transaction, article, quantité, prix unitaire TTC, taux de taxe, total) | Caisse à catalogue (§8.1) |
| S19 | `claim_code`, `media_claim`, `media` (colonnes) | Demandes de rattachement en attente (`media_claim` : compte, bracelet, statut `PENDING`/`CONFIRMED`/`EXPIRED`/`CANCELLED`, empreinte du code de confirmation, essais, expiration, terminal et agent de confirmation, ADR-57) ; codes générés à la commande : lot, empreinte du code normalisé (unique), bracelet associé (NULL jusqu'à la personnalisation), date d'association ; `media.claim_code_hash`, `claim_code_used_at`, `claim_attempts` ; table `claim_attempt` (compte, appareil, date, résultat) pour limiter les essais | §7.8 |
| S20 | `cash_session` | Caisse, agent, ouverture, fermeture, compté, théorique, transaction de fermeture | §11.2 |
| S21 | `api_idempotency` | Clé, portée, empreinte de la requête, statut, réponse, expiration | §10.2 |
| S26 | `psp_configuration` | Par organisateur et par moyen (`WAVE`, `ORANGE_MONEY`, `CARD`) : fournisseur (`WAVE`, `ORANGE_MONEY`, `PAYDUNYA`, `STRIPE`, extensible), titulaire du compte marchand (§11.1), référence des secrets dans Secrets Manager, statut (`DRAFT`, `ACTIVE`, `SUSPENDED`), validité, auteur et valideur ; plusieurs configurations actives possibles par organisateur et par moyen (titulaires différents), dont **au plus une par défaut** (`is_default`) ; `psp_topup` porte la configuration utilisée (ADR-70, ADR-72) | §11.1 |
| S26b | `event_psp_selection` | Par événement et par moyen : configuration S26 retenue (clé `(event_id, method)`). Contrôles à l'écriture, en base (déclencheur ou contrainte) : la configuration appartient à l'organisateur de l'événement, est `ACTIVE`, et son titulaire = `ledger.funds_holder_id` de l'événement. Sans ligne : configuration par défaut de l'organisateur, soumise au même contrôle au moment de la recharge (sinon `PSP_NOT_CONFIGURED`). Changement pendant `LIVE` : auteur et valideur ; il ne vaut que pour les recharges suivantes | §11.1 |
| S22 | `account_mapping` | Entité, `purpose`, type de transaction, compte légal, version | §12.3 |

Les contenus minimaux sont normatifs ; pour les colonnes exactes, lire la migration.

**Livrés par la mission RS** (migrations `0136` à `0141`) : S37 `other_payment`, `receipt_photo`, `cash_session_other_count` (achats « Autre », preuve, photo chiffrée, déclaration par moyen) ; S33 `payout` étendu (statuts `PREPARED` et `BLOCKED`, date due, motif de blocage, saisisseur et valideur du résultat), `closed_day.operator_id`, `royalty_line.payout_id` ; `event_reminder` redéfini par S38 (rappels depuis l'entrée dans l'état).

S23 et S16 : retirés (numéros non réutilisés ; S16, `refund_request`, par la mission B, ADR-309, §14.3).

**V2, à ne pas implémenter en V1** (ADR-43) :

- S15 : `payment_intent`, `webhook_endpoint`, `webhook_delivery`. Intention (montant, devise, point de vente, capture, statut, transaction, expiration, référence externe) ; abonnement (URL, secret, événements) ; envois (boîte d'envoi, tentatives, reprise exponentielle). Utilisé par §8.4.

### 14.3 Retirés par migration (mission B, ADR-309)

| Retrait | Remplacé par | Source |
|---|---|---|
| Table `refund_request` (S16), `refund_request_operator`, `promote_due_refund_requests`, déclencheurs `refund_request_*`, fonctions `refund_cash_due`, `refund_cash_due_for_session`, `open_cash_due_anomaly`, déclencheur `anomaly_cash_due_guard`, index `journal_transaction_partial_refund_idx` | Plus de remboursement ; refus au plafond (§6.3) | ADR-302, `0105_refund_drops.sql` |
| `WALLET_REFUND` et `BREAKAGE_REVERSAL` refusés par `post_transaction` (`CL001`, toute source, tout statut) ; `check_late_claim` supprimée, plus de dérogation sur un grand livre `LOCKED` (`CL003`) ; statut `REFUND_WINDOW` sans transition ; `late_claims_until` plus posée | Casse définitive (§12.1) ; cycle `SETTLING → CLOSED` | ADR-302, ADR-309, `0104_refund_guards.sql` |
| Création du compte `L-ESP-A-RENDRE` ; `allow_negative` forcé des comptes de casse | Casse sans négatif (comptes créés après la migration, C-001) | ADR-302, `0105_refund_drops.sql` |
| Listes fermées, valeurs retirées et contraintes `NOT VALID` (lignes passées lisibles) : `anomaly.kind` (`LATE_CHARGEBACK`, `CASH_TOPUP_OVER_LIMIT`), `approval_request.action` (`WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK`), `otp_challenge.purpose` (`LOGIN`, et `PHONE_CHANGE` pour le changement de numéro du profil, mission K ; ADR-411), `jurisdiction_profile.breakage_destination` (`NONE`) | Valeurs conservées | ADR-309, `0104_refund_guards.sql` |
| Droits et rôles sur les objets retirés (`post-roles.sql`) | Aucun | ADR-309 |

Valeurs d'énumération PostgreSQL, colonnes d'historique (`event.refund_deadline`, `ledger.late_claims_until`) et `deposit_cash_return_single_max` (caution, ancien nom `cash_refund_single_max`, ADR-376) restent : la caution n'est pas touchée (C-004).

## 15. Exigences non fonctionnelles

| Sujet | Exigence |
|---|---|
| Charge | Cible V1 (ADR-45) : 200 terminaux par événement, 50 ventes par seconde sur l'ensemble du site, 20 par seconde sur un même stand. Le test de charge DOIT démontrer **deux fois** cette cible (400 terminaux, 100 ventes par seconde sur le site, 40 sur un stand) pendant 30 minutes, sans interblocage, sans écart dans `balance_drift`, en respectant les objectifs de latence « serveur seul » ci-dessous. **Événements simultanés (ADR-402)** : la V1 tient trois événements à cette cible en même temps, tous partenaires confondus, soit 600 terminaux et 150 ventes par seconde. Le test à deux fois la cible (1 200 terminaux, 300 ventes par seconde) reste à confirmer avec son coût |
| Latence (ADR-60) | Paiement en ligne, du bracelet présenté au succès affiché, découpé en trois tranches. **De bout en bout** : p95 ≤ 1,2 s, p99 ≤ 2 s. **NFC** (lecture, séquence de paiement) : p95 ≤ 300 ms (niveau « recommandé » d'ADR-39). **Réseau + serveur** (un seul aller-retour, `POST /payments` avec la lecture intégrée, jusqu'à la réponse reçue par le terminal) : p95 ≤ 800 ms, p99 ≤ 1,5 s. **Serveur seul** (de la réception de la requête par l'API à l'envoi de la réponse) : p95 ≤ 200 ms, p99 ≤ 500 ms, y compris pendant le test de charge. Le parcours nominal en ligne DOIT être un seul aller-retour pour le paiement lui-même. Il n'exige pas de snapshot : un terminal sans droit au hors ligne (§7.6, étape 2) obtient d'abord `PWD` et `PACK` par `POST /media/auth-keys`, appel qui n'entre pas dans la tranche « réseau + serveur ». Le chiffre de bout en bout est à confirmer par la mesure de latence réseau depuis Dakar (OP-N11) ; au-delà de 3 s sans réponse, le terminal bascule hors ligne (§9.8) |
| Lecture NFC | Deux niveaux par modèle de téléphone, mesurés par le banc (ADR-39). « Recommandé » : 95 % des lectures en 300 ms ou moins et au plus 2 % d'échecs au premier essai. « Toléré » : 500 ms et 5 %. Ces niveaux sont ceux d'ADR-39 et ne comptent aucun p99 (ADR-411). Le back-office DOIT tenir la liste des modèles avec leur niveau et signaler à l'organisateur un terminal enrôlé dont le modèle est « toléré » ou non testé. |
| Disponibilité | L'API centrale DEVRAIT viser 99,9 % pendant les événements `LIVE`, mesuré par événement. **Indisponible** (ADR-455) : plus de 5 % des requêtes en erreur 5xx, ou des paiements plus lents que 3 secondes, pendant 1 minute. Aucun déploiement pendant un événement `LIVE`. **Après une panne grave pendant `LIVE`, le service DOIT repartir en 1 heure au plus (ADR-402).** Pendant une coupure, les stands vendent hors ligne dans leurs limites ; le guichet et les paiements par QR s'arrêtent (passerelle en V2, ADR-304). **Panne d'un prestataire de paiement** (ADR-455) : le guichet recharge en espèces seulement ; il n'y a pas de bascule entre partenaires. Une consigne écrite et un contact par fournisseur sont dans le guide d'exploitation |
| Volumétrie | `posting` DEVRAIT être partitionné par grand livre ou par mois au-delà de 50 millions de lignes (seuil proposé en phase 3, à revoir avec le banc de charge) |
| Langues | Cinq langues dans toutes les interfaces : français, anglais, espagnol, italien, portugais (ADR-249, ADR-276). Français par défaut et en repli. Relecture par une personne de langue maternelle avant la production (OP-N298). **Libellés du catalogue dans les cinq langues** (ADR-454, remplace ADR-274). **Refus d'un terminal hors ligne** : chaque refus porte un code stable, et le texte existe dans les cinq langues dans l'application ; un test vérifie que chaque code a ses cinq messages (ADR-455, à coder). Message envoyé (SMS, WhatsApp, e-mail) : langue enregistrée du destinataire (festivalier : celle de l'application au moment de la demande ; personnel : sa préférence, à ajouter au modèle de données, ADR-455), sinon celle de l'événement, sinon le français ; aujourd'hui les notifications du personnel partent en français seulement (OP-N315) |
| Accessibilité | **Back-office : WCAG 2.2 niveau AA** (ADR-452). **App festivalier : WCAG 2.1 niveau AA.** **App des terminaux : WCAG 2.1 niveau AA, plus** un retour visuel et sonore, ou une vibration, à chaque succès et à chaque échec ; un texte lisible en taille ; un contraste lisible en plein soleil ; aucune information portée par la couleur seule. Contrôle automatique dans chaque application. Défauts connus à corriger au back-office : contraste (OP-N251) et focus des dialogues (OP-N259) |
| Compatibilité des terminaux | Versions minimales d'Android et d'iOS, mémoire et autonomie hors ligne visée : **à fixer** par la campagne de mesure sur les téléphones (action 2 de `POINTS_OUVERTS.md` §7) ; aucune valeur n'est écrite d'ici là (ADR-455) |
| Profils de charge | En plus des ventes (ADR-455) : reconnexion massive de 200 terminaux après 30 minutes de coupure ; rafale de demandes de snapshots ; pointe de recharges au guichet. Les seuils chiffrés sont fixés par le banc de charge de la mission 13 |
| Observabilité | Journaux structurés avec `X-Request-Id`, métriques (latence, erreurs, taille des files hors ligne), alertes des contrôles §12.2 |
| Sauvegardes | Continues, chiffrées, copiées dans une seconde région (à choisir, ADR-65). **Perte admise pendant `LIVE` : 5 minutes de données au plus (ADR-402).** Essai de restauration chronométré avant le premier événement réel ; les anonymisations sont rejouées (§13.5) |
| Limite de débit générale | Départ : 300 requêtes par minute et par personne, 600 par terminal ; jamais sur les lots hors ligne. Valeurs réglables, à confirmer au test de charge (audit, C-D08-003) ; au-delà, `429` (§10.1). À coder |

**Modèles de téléphone, réalisation** (ligne « Lecture NFC »). **Mise en œuvre (mission 11b, ADR-235).** La liste est tenue par la plateforme (table de plateforme, sans partenaire ; lecture par tous les administrateurs, écriture par `PLATFORM_ADMIN` seul) : fabricant, modèle, niveau (`RECOMMENDED` ou `TOLERATED`) et date de mesure. Le niveau d'un terminal est **calculé à la lecture** : `RECOMMENDED`, `TOLERATED`, ou `UNTESTED` si son modèle n'est pas dans la liste ou n'est pas connu. Le modèle est **déclaré par le terminal** (champ facultatif `device_model` à l'enrôlement et au signal de vie) : il est informatif et **non vérifié**, et le niveau ne refuse jamais un enrôlement ni l'usage d'un terminal

**Mesures à faire** (mission 13, liste unique) : latence réseau depuis Dakar, **dès maintenant**, car elle peut changer la région (OP-N11) ; lots de 5 000 bracelets (OP-N61) ; import de l'imprimeur (OP-N66) ; verrou des essais de PIN (OP-N80) ; plusieurs instances et recherches (OP-N193, OP-N195, OP-N205) ; ralentissement des lots hors ligne qui s'enchaînent (`docs/10-charte-performance-securite.md`).

**Environnements (ADR-451, remplace ADR-406).** Trois : la démo (mode développement, données fictives), la **recette** (même configuration que la production : mêmes services, clés et comptes de test, données fictives) et la production. La recette de la V1, le test de charge, le test d'intrusion, l'essai de restauration et chaque migration sont faits en recette ; la production ne reçoit que ce qui a passé en recette. Les clés, comptes et données de la démo ou de la recette NE DOIVENT JAMAIS servir en production.

**Topologie de production (ADR-455).** Elle est écrite avant la mission 13 : plusieurs instances de l'API derrière un répartiteur ; une base avec un réplica dans une autre zone ; un serveur d'identité de production ; des compteurs de limite de débit partagés entre les instances ; la liste des points uniques de défaillance.

**Guide d'exploitation.** Il DOIT exister et avoir été essayé avant le premier événement réel : mise en service, migration, retour arrière, restauration, arrêt d'urgence, suivi d'un jour d'événement, fiches d'incident (§13.6). Il contient aussi l'astreinte pendant `LIVE` (échelle de gravité, délais de prise en compte, canal d'alerte nommé) et le support de terrain pour les stands et le guichet (numéro, canal, horaires). Sans lui, la reprise en 1 heure ne peut pas être tenue.

## 16. Critères d'acceptation

La V1 est acceptée quand chaque critère a sa preuve. Les nombres d'assertions et de cas sont ceux de la CI.

**Socle technique**

| # | Critère | Preuve |
|---|---|---|
| 1 | Les suites pgTAP passent sous PostgreSQL 17 ; le scénario va jusqu'à `CLOSED` et `LOCKED` **en modèle `PLATFORM`** | CI ; scénario réécrit (ADR-407) |
| 2 | Les cas du moteur (§5.5) passent en tests unitaires TypeScript | CI |
| 3 | Le scénario de référence rejoué par l'API donne exactement les soldes attendus ; un second rejeu ne crée rien | CI |
| 4 | Les apps Flutter et le serveur produisent et vérifient les vecteurs du format B, de la dérivation et du chiffrement | Tests des apps, non commencées (§2.1) |
| 5 | Test de charge (§15), trois événements simultanés | Rapport de mesure, en recette |
| 6 | Coupure : 10 terminaux hors ligne pendant 30 minutes, puis synchronisation ; zéro doublon, anomalies ouvertes, `S-ATTENTE` = somme des dépassements | Test automatisé, puis essai avec de vrais terminaux |
| 7 | Tests minimaux V1 de `sync_protocol.md` §13 | CI |
| 8 | Un utilisateur d'un partenaire ne lit ni ne modifie aucun objet d'un autre, par aucune route | CI (balayage de toutes les routes) |

**Parcours**

| # | Critère | Preuve |
|---|---|---|
| 9 | Contrat négocié : proposer, refuser, reproposer, accepter ; publication et retrait d'un événement | Scénario de bout en bout (mission v3) |
| 10 | Clôture complète d'un événement `PLATFORM` : dette du guichet, six étapes, versement unique, verrouillage | Scénario de bout en bout |
| 11 | Personnel : premier accès, sessions, jetons d'approbation, second facteur des administrateurs | Scénario de bout en bout, en configuration de production |
| 12 | Back-office : parcours de chaque rôle, en cinq langues, WCAG 2.2 AA | Tests automatisés et relecture |
| 13 | Une recharge réelle par Wave, Orange Money et carte, rapprochée avec le relevé | Essai réel consigné |
| 14 | Événement annulé (ADR-399) | Scénario, une fois les modalités décidées |

**Avant l'ouverture**

| # | Critère | Preuve |
|---|---|---|
| 15 | Restauration en 1 heure, 5 minutes de perte au plus | Essai chronométré |
| 16 | Aucune faille critique ou élevée ouverte après le test d'intrusion | Rapport de l'auditeur |
| 17 | Avis écrits du juriste et de l'expert-comptable | Documents reçus, points ouverts fermés |
| 18 | Guide d'exploitation essayé, deux personnes d'astreinte désignées, alertes reçues | Exercice consigné |
| 19 | Plus aucun point ouvert « bloque la production » hors V2 | `audit-spec/18_D17_synthese/avant_premier_evenement_reel.md` |
| 20 | Latence de bout en bout mesurée depuis Dakar sur les trois opérateurs ; la région n'est confirmée qu'après cette mesure (OP-N11) | Rapport de mesure |
| 21 | Niveau de lecture NFC mesuré pour chaque modèle de téléphone recommandé ou toléré | Rapport du banc (ADR-39) |
| 22 | Disponibilité mesurée sur un événement pilote avec la définition de §15 | Rapport du pilote |

**Preuve par la CI (ADR-455).** Chaque critère 1 à 8 DOIT être lié à une étape nommée de la CI, avec son statut bloquant ou non ; les étapes qui manquent aujourd'hui (la CI distante n'a que `ledger-tests.yml`, les autres critères tournent en CI locale) sont une mission de CI.

**Traçabilité (audit, D-007).** Un registre séparé donnera à chaque règle un identifiant stable et le test qui échoue si elle est violée. À créer ; les tests demandés par l'audit y entreront.

## 17. Valeurs par défaut

Deux tables : les valeurs **décidées** (une fiche ADR les fixe ; l'agent les code telles quelles, paramétrables quand c'est indiqué) et les valeurs **à confirmer** (défaut provisoire, à coder et à rendre paramétrable, sans le présenter comme validé).

### 17.1 Valeurs décidées

| Point | Valeur à implémenter | Paramètre |
|---|---|---|
| OP-B1 Paiements | Décidé (ADR-70, modifié par ADR-313) : titulaire = plateforme en modèle `PLATFORM` ; Wave et Orange Money en direct ; carte configurée par organisateur (PayDunya ou Stripe en V1). En attendant les accès de test : faux PSP | `psp_configuration` (S26), Secrets Manager |
| OP-B2 Envoi des codes à usage unique | Décidé (ADR-66) : WhatsApp puis SMS, deux fournisseurs SMS. Fournisseurs à choisir sur devis ; en attendant, port `OtpSender` avec chaîne de canaux et faux fournisseurs | Port `OtpSender` |
| Casse (partie d'OP-N3) | Décidé (ADR-302, ADR-309) : casse définitive, au début du règlement ou à la restitution du bracelet ; ni délai de remboursement ni réclamation tardive | — |
| OP-N6 Assiette des frais du partenaire | Décidé (ADR-68) : au choix dans chaque contrat, brut par défaut ; `NET_OF_REFUNDS` vaut `GROSS`, sans remboursement (§5.6, ADR-309) | `contract.operator_fee_basis` |
| OP-N7 MDM | Décidé (ADR-69) : pas de MDM ; téléphone personnel jamais hors ligne (`personal_phone`, §8.2) | — |
| Caution rendue en espèces à une personne | 50 000 XOF (ADR-53), réglé par l'organisateur dans la limite fixée par le partenaire | `event.deposit_cash_return_single_max` |
| Seuils de l'achat « Autre » au guichet | Preuve au-dessus de 10 000 XOF, superviseur au-dessus de 50 000 XOF (ADR-351), réglés par l'organisateur sous un maximum du partenaire | `event.other_payment_proof_threshold`, `event.other_payment_supervisor_threshold` |
| Délai du versement | 3 jours ouvrés après la fin de l'événement, jamais avant `SETTLING` (ADR-413) | `contract.payout_delay`, `payout_day_type`, `jurisdiction_profile.default_payout_delay` |
| Limites d'enrôlement | 6 échecs par code et par heure (3 à 10), alerte à 20 (5 à 200) | `enrollment_max_failures_per_hour`, `enrollment_alert_failures_per_hour` |
| Rappels de clôture | 1 h, 6 h, puis chaque jour ; escalade au partenaire après trois (ADR-305) | Fixe (plateforme) |
| Renvoi d'une lecture, validité d'un `tap_id` en ligne | 120 s, de 0 à 600 s (ADR-50) | `event.tap_replay_window_seconds` |
| Saut maximal de numéro de séquence | 10 000 (ADR-71) | `max_seq_jump()` (plateforme) |
| Lot hors ligne abandonné | 15 min en `PROCESSING` (ADR-71) | Schéma (`open_offline_batch`) |
| Taille d'une tranche (préchargement, cautions acquises) | 500 bracelets par appel (ADR-71) | Paramètre `p_limit` |
| Validation de la puce (décidée par ADR-39 ; en attente de l'action 1 de POINTS_OUVERTS §7) | Séquence de lecture du §7.6, compteur 2, jusqu'au résultat de la validation ; le code de lecture NFC attend ce résultat | Réglages de lecture par modèle de téléphone |

### 17.2 Valeurs à confirmer

| Point | Défaut provisoire | Paramètre | Qui confirme |
|---|---|---|---|
| Plafonds réglementaires (ADR-48) | Sénégal : 200 000 UV par mois non identifié, 2 000 000 identifié ; pas de plafond de solde | `jurisdiction_profile` | Juriste |
| OP-N3 Taxes, caution acquise, SYSCOHADA | TVA 18 % TTC sur frais et commissions ; caution acquise sans taxe ; correspondance SYSCOHADA indicative (§12.3) | `jurisdiction_profile.rules`, `account_mapping` | Expert-comptable |
| `sync_deadline_hours` | Décidé (ADR-73) : 72 h après la fin de l'événement, contrôlé au passage à `SETTLING` | `event.sync_deadline_hours`, `event_sync_deadline` | — |
| OP-N9 Contestations carte | Décidé (ADR-77) : selon le contrat (`chargeback_bearer`, organisateur par défaut) ; contestation tardive non écrite jusqu'à la mission H (OP-N222) | `contract.chargeback_bearer`, `event.card_topup_daily_max_per_card`, `event.card_alert_cards_per_wallet` | — |
| Rattachement de la configuration PSP | Décidé (ADR-72) : configurations de l'organisateur, choix par événement (S26b), défaut de l'organisateur sinon | `psp_configuration`, `event_psp_selection` | — |
| Double validation par l'API | Décidé (ADR-74) : jeton d'approbation sur place au guichet (5 min), demande puis approbation au back-office (24 h) | `X-Approval-Token`, `approval_request` | — |
| OP-N11 Région | `eu-west-3` (Paris), provisoire (ADR-65) | Paramètre de déploiement, par partenaire | Mesure de latence et juriste |
| OP-N12 Conservation | 5 ans pour les écritures ; données personnelles anonymisées 13 mois après la dernière activité | `rules.retention_days` | Juriste |
| OP-N13 Signature des snapshots | ECDSA P-256 dans KMS, algorithme indiqué dans l'en-tête | `snapshot_signing_key.algorithm` | Agent (vérification technique) |

## 18. Règles de produit décidées le 22/12/2026 (à coder)

Décisions du porteur du 22/12/2026 (ADR-456 à 470), confirmées le 29/12/2026. **Aucune n'est dans le code.** Tant que la mission porteuse n'a pas réécrit la section d'origine et livré le code, les règles des §3 à §17 restent en vigueur et priment : un agent NE DOIT PAS coder une règle de cette section au passage d'une autre mission. Points ouverts : OP-N436 à OP-N453.

**À trancher, ou à réécrire dans la section d'origine, avant tout code**, parce que la décision contredit une règle en vigueur :

| Règle | Contredit | Point |
|---|---|---|
| Versement quotidien avec réserve de 10 % (§18.5) : **tranché** (ADR-472, ADR-473) ; §11.4 à réécrire avant le code | Versement unique (§11.4, ADR-413, ADR-448) | OP-N440 |
| Numéro de pièce complet (§18.9) | 4 derniers caractères (§6.3) ; affaiblit la minimisation, avis du juriste d'abord | OP-N445 |
| Écart de caisse en dette du caissier ou du guichet (§18.7) | Payeur du contrat à la fermeture (§11.2) | OP-N453 |
| Frais du PSP ajoutés au prix payé (§18.9) | `psp_fee_bearer = CUSTOMER`, frais retenus sur les UV (§5.3) | OP-N444 |

### 18.1 Annulation d'un événement (ADR-456)

- Un événement DOIT pouvoir être annulé de `PUBLISHED` jusqu'à `LIVE`, par deux personnes (§3.4).
- Les soldes payés sont remboursés hors système à partir d'une liste numérotée produite par le système ; la plateforme se retourne ensuite contre l'organisateur selon le contrat. Chaque remboursement porte une référence de paiement et le bracelet restitué ; le total est rapproché du grand livre avant `CLOSED`.
- Les crédits offerts expirent sans remboursement. Les cautions de mode D sont rendues ; celles de mode C ne le sont pas (ADR-302). Les ventes déjà faites sont conservées.
- Un bracelet anonyme est remboursé au guichet sur présentation, dans un délai à fixer (OP-N436).

### 18.2 Pays, devises et avis de non-remboursement (ADR-457)

- Le pays d'un événement DOIT figurer dans la liste des pays autorisés du partenaire ; l'organisateur peut venir de n'importe quel pays.
- Pour un événement `LIVE`, le profil de législation de la mise en `LIVE` reste appliqué jusqu'à la fin.
- Une autre devise que celle du profil est permise avec un taux fixé par le partenaire pour l'événement, figé à la première recharge ; avant, il se change par deux personnes (**reporté après la V1**, OP-N451 ; la V1 garde la devise du profil, §4.1).
- L'avis de non-remboursement est affiché au guichet dans la langue du festivalier et enregistré (version, date, langue). Il n'y a pas de case à cocher.

### 18.3 Règles du festivalier (ADR-458)

- Aucun transfert de solde entre festivaliers ni entre bracelets, quelle que soit la version : l'API et la base NE DOIVENT offrir aucune opération qui le permette.
- Aucune règle sur les mineurs ni sur l'alcool, pas même un affichage.
- Un bracelet `PERSONAL` et un portefeuille commun ne servent que chez un seul organisateur.
- Le solde s'affiche en total ; le détail payé et offert apparaît sur un geste.
- Un bracelet de remplacement est payant (prix = paramètre de l'événement, 0 permis, payé en espèces) ; un bracelet retrouvé après remplacement n'est jamais réactivé. Écriture du prix : OP-N437.
- Changement de numéro de téléphone : au guichet, bracelet et pièce d'identité ; le caissier demande, un superviseur approuve ; alerte de nouvel appareil.
- Messages envoyés : reçu, confirmation de perte, solde bas (facultatif). Aucun message de marketing. S'y ajoute le message qui suit la correction ou l'annulation d'une recharge en espèces (§13.5 ; ADR-471, ADR-475).
- La langue d'un membre du personnel est choisie par personne. L'aide de l'application est faite de textes courts dans les cinq langues. Sons et vibrations pour le retour d'information ; le solde peut être dit à l'oral.
- Après l'événement : historique jusqu'à l'anonymisation (13 mois après la dernière activité), reçu par recharge, facture seulement si le pays l'exige.

### 18.4 Voir son solde (ADR-459)

- Le terminal du vendeur DOIT afficher le solde restant après chaque paiement (hors ligne, depuis le snapshot : OP-N439).
- Le guichet DOIT pouvoir consulter, en lecture seule, le bracelet présent.
- Le code de rattachement imprimé est facultatif sur les lots `VIP` et `STAFF`, au choix de l'organisateur pour chaque lot ; il reste imprimé sur tout lot `PUBLIC` (§7, modifie ADR-56).

### 18.5 Versements et commerçants (ADR-460)

- L'organisateur choisit pour chaque événement : versement à la clôture seulement, ou versement quotidien avec une réserve de 10 % gardée jusqu'à la clôture (OP-N440). Le partenaire prépare, une seconde personne valide, le virement est fait hors système puis enregistré. Disponible dès le pilote (ADR-472). Règles d'argent (ADR-473) :
  - la plateforme verse au partenaire, avec un justificatif par commerçant ; le système calcule et prépare, personne ne saisit de montant ;
  - base par commerçant, le lendemain : ventes enregistrées du jour (fuseau de l'événement), moins annulations, commissions et taxes prévues et droit de place restant dû ; une vente hors ligne compte le jour de sa remontée, un montant en `S-ATTENTE` ne compte pas ;
  - 10 % de cette base sont gardés jusqu'au versement final ; les droits de l'organisateur et du partenaire ne sont versés qu'à la clôture ;
  - un versement NE DOIT PAS dépasser l'argent réellement arrivé en banque ; les montants dus depuis le plus longtemps sont payés d'abord, le reste passe au lendemain (ADR-479) ;
  - un droit négatif ne donne aucun versement : il est retenu sur les versements suivants, puis sur la réserve ;
  - le mode se choisit avant la mise en `LIVE` et ne change plus ensuite (ADR-479) ;
  - un jour où les banques sont fermées, le versement est préparé quand même, un par jour de ventes, et viré au jour ouvré suivant (ADR-479) ;
  - deux personnes de la plateforme valident chaque versement quotidien (ADR-466) ; une seule valide le versement final, comme le versement unique (§11.4, ADR-413, ADR-479, OP-N378) ; le résultat reste à deux (ADR-397) ;
  - le versement final verse les droits totaux moins ce qui a déjà été versé.
- Le droit de place est par défaut payé d'avance hors système ; l'organisateur le marque payé, sinon la participation du commerçant n'est pas activée (remplace le défaut `DEDUCT_OR_DEBT` de §12.1, ADR-40).
- Entrée d'un commerçant : invitation par l'organisateur ; le commerçant saisit identité, activité et mode de paiement ; l'organisateur valide ; une pièce d'identité est vérifiée par l'organisateur ou le partenaire avant le premier versement, avec trace.
- Changement de mode de paiement : deux personnes et alerte à l'ancien mode.
- Un commerçant exclu ou retiré garde ses droits sur les ventes passées, payés à la clôture moins ses dettes.
- Annulation d'une vente : 15 minutes en ligne par le vendeur, puis demande validée par un superviseur (`LIVE` et `CLOSING`). Une erreur de saisie au guichet : la recharge en espèces se corrige ou s'annule à deux, selon le §11.2, écrit avant le code (ADR-471, ADR-475).
- Pas de stock ni d'horaires. Un `MERCHANT_ADMIN` peut désactiver un article. Un vendeur est habilité par point de vente ; changer de stand ouvre une nouvelle session. Une modification du catalogue prend effet à la prochaine synchronisation ; hors ligne, on vend au prix du snapshot. Les frais sont figés à la mise en `LIVE`.
- Le suivi en direct de l'organisateur ne montre que des totaux, sans noms ni soldes.
- Le modèle reste : un commerçant par organisateur, une participation par événement, un terminal enrôlé sur un seul événement à la fois.

### 18.6 Pourboires et bonus de recharge (ADR-461)

- Pourboire : champ de paiement vers le commerçant, redistribué hors système ; montant tracé par vendeur ; frais et TVA selon le profil du pays.
- Bonus de recharge : paliers fixes par événement, réglés par l'organisateur ; le bonus est un crédit offert pris dans l'enveloppe de l'événement ; annuler la recharge annule le bonus.
- À coder après la mission v3 (OP-N441).

### 18.7 Espèces au guichet (ADR-462)

- Le détenteur du guichet, selon le contrat, est responsable de l'espèce et la dépose à la banque de la plateforme à l'échéance convenue (OP-N442).
- Le caissier saisit le montant reçu, le système affiche la monnaie à rendre, et seule la recharge est écrite.
- Un seuil d'espèces par guichet envoie une alerte au superviseur, sans blocage.
- Un écart de caisse est écrit comme une dette du caissier ou du guichet, par décision de deux personnes. Les faux billets se traitent par la formation.

### 18.8 Clôture et crédits offerts (ADR-463)

- L'organisateur arrête les ventes ; le partenaire peut forcer l'arrêt après un délai (48 h proposé, OP-N443), par deux personnes.
- Les crédits offerts valent jusqu'à la clôture, puis expirent.
- L'organisateur accorde des crédits offerts dans l'enveloppe de l'événement ; au-delà, deux personnes. L'enveloppe est une limite de la base.

### 18.9 Recharges et identification (ADR-464)

- Le plafond de recharge par carte et par jour est fixé par le partenaire seul (ADR-77).
- Webhook du PSP manquant : demande en attente, interrogation du PSP, puis anomalie visible.
- Recharge minimale 500 UV ; maximale selon les plafonds réglementaires ; réglable par événement.
- Frais du PSP : réglage du contrat, mode A (supportés par les parties du contrat, le festivalier reçoit autant d'UV qu'il paie) ou mode B (frais ajoutés au prix payé). Le sens de `psp_fee_bearer = CUSTOMER` est à clarifier (OP-N444).
- Identification au guichet : le caissier choisit le type de pièce dans une liste et saisit le **numéro complet**, conservé chiffré (KMS), lisible par un rôle restreint, chaque lecture tracée, avis du juriste avant la production (OP-N445). Remplacera « 4 derniers caractères » (§6.3, S24, ADR-38, ADR-48) après cet avis.

### 18.10 Terminaux (ADR-465)

- Perte ou vol : révocation immédiate. V1 : liste, affectation, révocation, origine (« apporté par » partenaire, organisateur ou commerçant) ; inventaire, prêt et lieu en V2. Un terminal apporté suit le même enrôlement.
- Plafonds hors ligne à régler pour le pilote (le défaut du système reste 0, §9.3) : 5 000 UV par vente, 10 000 UV par bracelet et par terminal, 50 000 UV par terminal.

### 18.11 Personnel, double validation et sécurité (ADR-466)

- Un compte par personne, plusieurs habilitations, une session active.
- `DRAFT` → `LIVE` exige un contrat accepté, un catalogue valide, au moins un terminal enrôlé et une vente de test réussie.
- Actions à deux personnes, sans seuil de montant : annulation d'événement, versements, résolution d'anomalie, ajustement, annulation tardive d'une vente, sortie de liste noire, arrêt forcé des ventes, correction ou annulation d'une recharge en espèces (sur place, §11.2), perte « Autre », simple ou groupée, et son annulation (§11.3). L'expiration d'une demande est un réglage de la plateforme (24 h par défaut).
- Approbation à distance au back-office : second facteur et connexion récente.
- Journal d'audit : le partenaire voit son périmètre, la plateforme tout, l'organisateur ses actions ; 5 ans (provisoire).
- Un administrateur qui part est retiré tout de suite par un autre, ses sessions coupées. Le support voit le numéro masqué ; la révélation est tracée.
- Les exports sont sans donnée personnelle et journalisés. Un nouvel appareil exige un second facteur et envoie un e-mail.
- Fraude interne : alertes de seuil au superviseur, sans blocage. `ADJUSTMENT` : bornes déjà écrites en §3.4 et §5.3 (ADR-433).

### 18.12 Partenaires, textes légaux et données (ADR-467)

- Agrément d'un partenaire tiers : contrat signé, identité de la société vérifiée, deux administrateurs, formation faite.
- Retrait d'un partenaire : plus d'événement nouveau, les événements en cours se terminent, la plateforme reprend la main en cas de faute grave (deux personnes).
- Textes légaux : un par pays et version, écrits par la plateforme avec le juriste ; l'organisateur ajoute son nom.
- La plateforme est responsable du traitement des données des festivaliers ; le partenaire a un accès limité et reçoit en fin de contrat un export de ses ventes et comptes.
- Audit par un tiers : demande écrite, export sans donnée personnelle, validé par deux personnes.
- Rapport final de l'organisateur après `CLOSED` ; relevé du commerçant. Archive : 12 mois actifs, lecture seule jusqu'à 5 ans, puis purge (provisoire).
- Une configuration d'événement peut être copiée en brouillon, sans contrat, ventes ni données de festivaliers.
- Facturation et billetterie sont hors du produit. La plateforme paie les coûts de WhatsApp et de SMS.

### 18.13 Bracelets : fourniture et commandes (ADR-468)

- La plateforme fournit les bracelets aux partenaires sur demande ; les organisateurs les commandent aux partenaires. Une commande par lot a un statut (demandée, acceptée, livrée) ; aucun paiement dans le système.
- Le poste `PERSONALIZER` est tenu par le partenaire avec les clés de la plateforme.
- Un lot inutilisé est clos ; seul un lot `POOL` se réutilise. Alerte sous 10 % de bracelets non affectés. Le caissier déclare un bracelet défectueux : retiré et tracé.

### 18.14 Pilote (ADR-469)

- Quelques centaines à 2 000 festivaliers, un organisateur ; une société tierce est le partenaire. Support N1 partenaire, N2 plateforme avec astreinte (horaires : OP-N450). Incident critique pris en compte en moins de 15 minutes, service rétabli en moins d'une heure.
- Tous les moyens de paiement V1 sont actifs ; le hors ligne est actif avec des plafonds bas sur quelques terminaux.
- Arrêt du pilote : écart comptable inexpliqué, fuite de données, ou indisponibilité au-delà de la définition pendant 15 minutes ; l'arrêt suit §18.1.

### 18.15 Fonds des festivaliers (ADR-470)

- Un compte de cantonnement séparé protège les fonds en cas de faillite de la plateforme. Son régime, son titulaire et le sort de l'espèce avant son dépôt sont précisés par le juriste avant l'argent réel (OP-N442, `questions_juriste.md`).

## Annexe A — Glossaire

| Terme | Sens |
|---|---|
| Pool | Réserve d'argent réel dans une devise, avec la liste des droits sur cet argent ; un grand livre |
| Partenaire | Opérateur cashless (`OPERATOR`) ; unité d'isolation des données (tenant). Appelé « prestataire » jusqu'à la version 1.8, et encore dans les fiches d'ADR antérieures, les archives, les écrans et le contrat d'API (ADR-474). À ne pas confondre avec le prestataire de paiement (PSP) |
| UV | Unité de valeur du système : ce que le festivalier achète et dépense. 1 UV = 1 FCFA (base XOF) ; hors XOF, taux non fixé (OP-N360). Les écritures sont en devise, les plafonds en UV |
| Crédits payés, crédits offerts | Les deux comptes d'UV d'un portefeuille : achetées (`WALLET_PAID`) ou données (`WALLET_PROMO`) |
| Achat d'UV | Argent réel échangé contre des UV. « Recharge » est son nom technique (`TOPUP`, `TOPUP_CASH`) |
| Émetteur | Partie qui doit les UV aux festivaliers : toujours la plateforme |
| Détenteur du guichet | Titulaire des espèces du guichet, désigné par le contrat (`funds_holder`, §4.4). Ancien nom : détenteur des fonds |
| Dette du guichet | Espèces encaissées et pas encore déposées à la banque de la plateforme (§11.2) |
| Modèle `PLATFORM` | Plateforme émettrice des UV et titulaire de l'argent en banque et chez les PSP ; seul modèle (§4.4) |
| Virement d'un PSP | Argent encaissé par un PSP et viré à la banque de la plateforme, enregistré à deux personnes (`PSP_SETTLEMENT`, §11.3) |
| Contrat | Accord entre le partenaire et l'organisateur pour un événement ; statuts `PROPOSED`, `ACCEPTED`, `REFUSED` (§4.3) |
| Modèle de contrat | Valeurs réutilisables, par pays, pour préparer un contrat ; n'engage personne (§4.3) |
| Profil de législation | Règles légales d'un pays, par versions (`jurisdiction_profile`, §4.1) ; appelé « juridiction » dans les traductions du back-office |
| Participation | Présence d'un commerçant à un événement, avec ses conditions (`merchant_participation`) |
| Publication | L'organisateur soumet son événement au partenaire, qui l'accepte ou le refuse (§4.3) |
| Lot de bracelets | Série de bracelets fabriqués et personnalisés ensemble (§7.7) |
| Liste noire | Supports qui ne peuvent plus payer (§7.8) |
| Part non couverte | Partie d'une vente hors ligne que le solde ne paie pas ; placée en `S-ATTENTE` (§9.6) |
| Garantie du commerçant | Une vente hors ligne régulière lui est due en entier, part non couverte comprise |
| Demande d'approbation | Action à deux personnes en attente du valideur (`approval_request`, §3.4) |
| Caissier | Personne du guichet (`CASHIER`). « L'agent » désigne dans ce document l'outil d'IA qui code, sauf « agent » d'une identification (§6.3), qui est un caissier ou un administrateur |
| Terminal | Appareil enrôlé qui encaisse (`device`) |
| Casse | Solde payé non dépensé d'un bracelet, à la fin de l'événement ou à sa restitution : acquis définitivement (ADR-302) |
| Compte chaud | Compte à très fort volume, sans solde en cache ni verrou |
| Compte de contrepartie | Sous-compte de droit à solde normal débiteur (charges, versements reçus) |
| Snapshot | Liste signée des bracelets et soldes envoyée aux terminaux pour le hors ligne |
| Marge de recharge | Montant qu'une recharge peut encore créditer à un portefeuille sans dépasser le plafond de solde ni le plafond mensuel : `wallet_topup_headroom(portefeuille, date)` (§5.3, ADR-63) ; une recharge qui la dépasse est refusée (§6.3) |
| Droit net | Somme de tous les comptes de droits d'une partie dans un grand livre (vue `party_position`) |
| Position soldée | Droit net nul pour une partie titulaire ; solde nul pour un compte sans titulaire. Condition de `CLOSED` (§12.1) |
| Passage (`tap_id`) | Lecture d'un bracelet enregistrée par `register_tap` ; sert à une seule écriture (`consume_tap`, §7.6) |
| Passerelle | Serveur local d'un site qui peut prendre l'autorité de débit pendant une coupure (V2, ADR-304) |
| Époque d'autorité | Entier incrémenté à chaque bascule de l'autorité de débit |
| `seq` | Numéro d'opération d'un terminal, unique et croissant |
| PSP | Prestataire de services de paiement (Wave, Orange Money, carte) |
| HT, TTC | Hors taxe, toutes taxes comprises |
