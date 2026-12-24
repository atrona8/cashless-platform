# Tasks: Modèle d'argent unique (mission MU)

**Mission** : `modele-unique-01MAMQCC` | **Branche** : `feat/modele-unique` (planification et fusion) | **Date** : 2026-12-24

Sources : `spec.md`, `plan.md`, `interfaces.md` (noms, codes, fichiers partagés), `contracts/contract-delta.md`. Fiche commune des agents : `docs/passation-MU/fiche-implementation.md`.

## Ordre

```mermaid
flowchart LR
    WP02 --> WP03 & WP04 & WP06
    WP04 --> WP05 --> WP16
    WP03 & WP16 & WP06 --> WP07
    WP01 & WP07 --> WP09
    WP07 --> WP08
    WP08 & WP09 --> WP10
    WP10 --> WP11 & WP12
    WP11 & WP12 --> WP13 --> WP14 --> WP15
```

En parallèle : WP01 et WP02 ; puis WP03, WP04 et WP06 ; puis WP08 et WP09 ; puis WP11 et WP12. Chaque lot a sa base.

**Rouge attendu** : WP02 fait échouer des suites que WP03 à WP06 et WP16 remettent au vert ; WP01 déclare deux opérations que WP10 sert. Rien ne va vers `main` avant la fin.

**Relecture par une personne avant la fusion** : WP02, WP06, WP07, WP08, WP09, WP10 et le relais de WP11 (argent, droits de la base, accès de la plateforme).

Suivi : `spec-kitty agent tasks mark-status Txxx --status done --mission modele-unique-01MAMQCC`.

## Subtask Index

| ID | Sous-tâche | WP | Parallel |
|---|---|---|---|
| T001 | Retraits R1 à R5 | WP01 | [P] |
| T002 | Ajouts A1 à A4 | WP01 | [P] |
| T003 | Génération et témoin de stabilité | WP01 | [P] |
| T004 | Tests du contrat | WP01 | [P] |
| T005 | Notes aux équipes | WP01 | [P] |
| T006 | Tests qui échouent d'abord | WP02 | [P] |
| T007 | Arrêt sur une base de l'ancien modèle | WP02 | [P] |
| T008 | Défaut et contrainte | WP02 | [P] |
| T009 | Contrôle du titulaire | WP02 | [P] |
| T010 | Mutations et liste des rouges | WP02 | [P] |
| T011 | Inventaire avant de toucher | WP03 | [P] |
| T012 | Suites écrites à la main | WP03 | [P] |
| T013 | Suite générée | WP03 | [P] |
| T014 | Tests propres à l'ancien modèle | WP03 | [P] |
| T015 | Batterie complète | WP03 | [P] |
| T016 | Aide commune | WP04 | [P] |
| T017 | Montages partagés | WP04 | [P] |
| T018 | Paiements, moteur, bracelets | WP04 | [P] |
| T019 | Hors ligne et passerelle | WP04 | [P] |
| T020 | Table et preuve | WP04 | [P] |
| T021 | Caisses, recharges, contre-passations | WP05 |  |
| T022 | Versements | WP05 |  |
| T023 | Clôture et redevance | WP05 |  |
| T024 | Événements, configuration, notifications | WP05 |  |
| T025 | Table et preuve | WP05 |  |
| T026 | Preuve rouge | WP06 | [P] |
| T027 | Comptes et recharges | WP06 | [P] |
| T028 | Clôture dans l'ordre d'ADR-309 | WP06 | [P] |
| T029 | Contrôle par une seconde méthode | WP06 | [P] |
| T030 | Générateur | WP06 | [P] |
| T031 | Scénario dans l'API | WP06 | [P] |
| T032 | État de départ | WP07 |  |
| T033 | Test qui échoue d'abord | WP07 |  |
| T034 | Ouverture, caisse, écriture | WP07 |  |
| T035 | Couverture, position, dette | WP07 |  |
| T036 | Versements | WP07 |  |
| T037 | Comparaison et mesure | WP07 |  |
| T083 | Justificatif d'un versement refait (ADR-431) | WP07 |  |
| T038 | Tests qui échouent d'abord | WP08 | [P] |
| T039 | Table | WP08 | [P] |
| T040 | Fonction d'écriture | WP08 | [P] |
| T041 | Droits | WP08 | [P] |
| T042 | Concurrence et mutations | WP08 | [P] |
| T043 | Moteur | WP09 | [P] |
| T044 | Versements | WP09 | [P] |
| T045 | Dette du guichet, achats « Autre », clôture | WP09 | [P] |
| T046 | Événements | WP09 | [P] |
| T047 | Rôles et tests unitaires | WP09 | [P] |
| T048 | Contrôle final | WP09 | [P] |
| T049 | Tests qui échouent d'abord | WP10 |  |
| T050 | Demande | WP10 |  |
| T051 | Approbation | WP10 |  |
| T052 | Accès de la plateforme à la demande | WP10 |  |
| T053 | Liste | WP10 |  |
| T054 | Concurrence, rapprochement, balayages | WP10 |  |
| T055 | Retrait du champ | WP11 | [P] |
| T056 | Relais et génération | WP11 | [P] |
| T057 | Écran du virement | WP11 | [P] |
| T058 | Approbation et libellés | WP11 | [P] |
| T059 | Langues, navigation, inventaire | WP11 | [P] |
| T060 | Vrai navigateur | WP11 | [P] |
| T061 | Semis | WP12 | [P] |
| T062 | Activité simulée | WP12 | [P] |
| T063 | Contrôles | WP12 | [P] |
| T064 | Génération depuis zéro | WP12 | [P] |
| T065 | Plus aucun lecteur | WP13 |  |
| T066 | Migration | WP13 |  |
| T067 | Schéma consolidé | WP13 |  |
| T068 | Contrôle en CI | WP13 |  |
| T069 | Preuves | WP13 |  |
| T070 | Parcours complet | WP14 |  |
| T071 | Refus | WP14 |  |
| T072 | Table de protection | WP14 |  |
| T073 | Latence | WP14 |  |
| T074 | Rapport | WP14 |  |
| T075 | Spécification | WP15 |  |
| T076 | Décisions et points ouverts | WP15 |  |
| T077 | Référence et diagrammes | WP15 |  |
| T078 | PRD et prompts | WP15 |  |
| T079 | Relecture d'ensemble | WP15 |  |
| T080 | Mesure | WP16 |  |
| T081 | Remise au vert | WP16 |  |
| T082 | Table et preuve | WP16 |  |

## Work Packages

### WP01 : Contrat d'API sans l'ancien modèle, virement PSP ajouté

- **Prompt** : `tasks/WP01-contrat.md`
- **Phase** : Phase 1 - Fondations
- **Dépendances** : aucune
- **But** : Le contrat ne connaît plus que le modèle unique et décrit le virement PSP. Un retrait hors liste fait échouer la CI. Deux notes sont prêtes pour les équipes clientes, non envoyées.
- **Exigences** : FR-004, FR-013, FR-015, C-003, C-008
- **Fini quand** : Contrat, types TypeScript et Dart, témoin et tests du contrat verts ; Écart avec `main` identique, ligne à ligne, à `contract-delta.md` ; copie du résultat dans la note de lane ; Rouge attendu ailleurs : opérations sans route jusqu'à WP10, back-office jusqu'à WP11.
- **Risque principal** : Rupture pour les clients : la liste seule est autorisée. Un doute se signale, il ne se tranche pas ici.

**Sous-tâches** :

T001 Retraits R1 à R5 (WP01)
T002 Ajouts A1 à A4 (WP01)
T003 Génération et témoin de stabilité (WP01)
T004 Tests du contrat (WP01)
T005 Notes aux équipes (WP01)

### WP02 : Base : ancien modèle refusé, titulaire de l'argent vérifié

- **Prompt** : `tasks/WP02-base-garde.md`
- **Phase** : Phase 1 - Fondations
- **Dépendances** : aucune
- **But** : Après cette migration, aucune écriture, même directe en base, ne crée un événement de l'ancien modèle ni ne donne la banque ou un compte PSP à une autre partie que la plateforme. Une base qui contient l'ancien modèle n'est ni convertie ni modifiée : la mise à jour s'arrête.
- **Exigences** : FR-001, FR-002, FR-005, C-004, C-005
- **Fini quand** : Les deux suites nouvelles vertes, `tests_platform_ledger.sql` inchangée ou signalée ; Liste des suites rouges remise à l'orchestrateur.
- **Risque principal** : **À faire relire par une personne** : titulaires de l'argent.

**Sous-tâches** :

T006 Tests qui échouent d'abord (WP02)
T007 Arrêt sur une base de l'ancien modèle (WP02)
T008 Défaut et contrainte (WP02)
T009 Contrôle du titulaire (WP02)
T010 Mutations et liste des rouges (WP02)

### WP03 : Suites de la base dans le modèle unique

- **Prompt** : `tasks/WP03-tests-base.md`
- **Phase** : Phase 2 - Tests au vert
- **Dépendances** : WP02
- **But** : Toutes les suites pgTAP montent un grand livre conforme et repassent au vert sans perdre une règle. La suite générée sort de son générateur.
- **Exigences** : FR-007, NFR-005
- **Fini quand** : Suites vertes, hors échecs connus et scénario ; `WP03.md` complet : aucune attente changée sans ligne.
- **Risque principal** : La tentation est d'affaiblir un test. Une attente qui change sans que l'ancien modèle l'explique est un défaut du code : arrête et signale.

**Sous-tâches** :

T011 Inventaire avant de toucher (WP03)
T012 Suites écrites à la main (WP03)
T013 Suite générée (WP03)
T014 Tests propres à l'ancien modèle (WP03)
T015 Batterie complète (WP03)

Depends on WP02

### WP04 : Tests de l'API : aide commune, paiements, bracelets, hors ligne

- **Prompt** : `tasks/WP04-tests-api-1.md`
- **Phase** : Phase 2 - Tests au vert
- **Dépendances** : WP02
- **But** : Une seule aide ouvre un grand livre conforme et crédite un portefeuille. Les suites de paiement, de bracelets, hors ligne et de passerelle l'utilisent et repassent au vert sans changer d'attente.
- **Exigences** : FR-007, NFR-005
- **Fini quand** : Suites des dossiers du lot vertes, hors échecs connus ; Aucun `INSERT INTO ledger` restant dans ces dossiers sans raison écrite.
- **Risque principal** : 57 suites cassaient dans la mesure du 24/12/2026, avant le contrôle du titulaire : traite les montages avant les suites.

**Sous-tâches** :

T016 Aide commune (WP04)
T017 Montages partagés (WP04)
T018 Paiements, moteur, bracelets (WP04)
T019 Hors ligne et passerelle (WP04)
T020 Table et preuve (WP04)

Depends on WP02

### WP05 : Tests de l'API : caisses, recharges, versements, clôture

- **Prompt** : `tasks/WP05-tests-api-2.md`
- **Phase** : Phase 2 - Tests au vert
- **Dépendances** : WP04
- **But** : Les suites d'argent décrivent le modèle unique : un seul versement au prestataire, préparé par le système, validé par la plateforme, résultat à deux. Aucun test ne prouve plus un comportement de l'ancien modèle.
- **Exigences** : FR-004, FR-007, NFR-005
- **Fini quand** : Suites des dossiers du lot vertes ; Chaque test de versement retiré a sa ligne et le test qui protège la règle.
- **Risque principal** : C'est le lot où une protection peut se perdre : le relecteur compare intitulé par intitulé avec `main`.

**Sous-tâches** :

T021 Caisses, recharges, contre-passations (WP05)
T022 Versements (WP05)
T023 Clôture et redevance (WP05)
T024 Événements, configuration, notifications (WP05)
T025 Table et preuve (WP05)

Depends on WP04

### WP06 : Scénario de référence dans le modèle unique

- **Prompt** : `tasks/WP06-scenario.md`
- **Phase** : Phase 2 - Tests au vert
- **Dépendances** : WP02
- **But** : Le scénario chiffré joue le modèle unique dans l'ordre de clôture en vigueur, avec un seul versement au prestataire. La base et le serveur en tirent les mêmes lignes. Il échoue sur l'existant, pour une raison notée.
- **Exigences** : FR-006, FR-007, NFR-001, C-004
- **Fini quand** : `scenario_reference_test.sql` et `apps/api/test/scenario/**` verts ; Contrôle par la seconde méthode écrit dans `WP06.md`.
- **Risque principal** : **À faire relire par une personne** : montants du scénario, générateur.

**Sous-tâches** :

T026 Preuve rouge (WP06)
T027 Comptes et recharges (WP06)
T028 Clôture dans l'ordre d'ADR-309 (WP06)
T029 Contrôle par une seconde méthode (WP06)
T030 Générateur (WP06)
T031 Scénario dans l'API (WP06)

Depends on WP02

### WP07 : Base : fonctions et vues sans double cas

- **Prompt** : `tasks/WP07-base-fonctions.md`
- **Phase** : Phase 3 - Retrait
- **Dépendances** : WP03, WP05, WP06, WP16
- **But** : Plus aucune fonction ni vue ne lit `funds_model`. Pour un événement du modèle unique, chaque résultat est identique, à l'octet près.
- **Exigences** : FR-003, FR-004, C-001, C-002
- **Fini quand** : Aucun objet ne lit plus `funds_model`, hors les deux exceptions ; Droits identiques : `tests_execute_grants.sql` verte sans changement ; Suites de la base et suites d'argent de l'API vertes.
- **Risque principal** : **À faire relire par une personne** : `post_transaction`, vues de position et de versement, fonctions de versement.

**Sous-tâches** :

T032 État de départ (WP07)
T033 Test qui échoue d'abord (WP07)
T034 Ouverture, caisse, écriture (WP07)
T035 Couverture, position, dette (WP07)
T036 Versements (WP07)
T037 Comparaison et mesure (WP07)
T083 Justificatif d'un versement refait (WP07)

Depends on WP03, WP05, WP06, WP16

### WP08 : Base : virement PSP vers la banque

- **Prompt** : `tasks/WP08-base-virement.md`
- **Phase** : Phase 4 - Virement PSP
- **Dépendances** : WP07
- **But** : La base garantit seule qu'un virement est enregistré une fois, par deux personnes, avec le bon montant, et ne se modifie plus.
- **Exigences** : FR-008, FR-009, FR-010, FR-011, NFR-004
- **Fini quand** : `tests_psp_settlement.sql`, `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql` vertes ; `post-roles.sql` rejouable deux fois sans écart.
- **Risque principal** : **À faire relire par une personne** : `0148`, `post-roles.sql` §31.

**Sous-tâches** :

T038 Tests qui échouent d'abord (WP08)
T039 Table (WP08)
T040 Fonction d'écriture (WP08)
T041 Droits (WP08)
T042 Concurrence et mutations (WP08)

Depends on WP07

### WP09 : Serveur sans double cas

- **Prompt** : `tasks/WP09-serveur.md`
- **Phase** : Phase 3 - Retrait
- **Dépendances** : WP01, WP07
- **But** : Le serveur ne connaît plus de modèle : une seule branche partout, `funds_model` absent des réponses, et aucun droit de versement hérité de l'ancien modèle.
- **Exigences** : FR-003, FR-004, FR-013, C-001, C-002
- **Fini quand** : Suites citées vertes, `x-roles-matrix` comprise ; Aucune lecture de `funds_model` dans l'API : WP13 peut supprimer la colonne.
- **Risque principal** : **À faire relire par une personne** : `payouts.service.ts`, `payout-target.ts`, `payout-action.ts`.

**Sous-tâches** :

T043 Moteur (WP09)
T044 Versements (WP09)
T045 Dette du guichet, achats « Autre », clôture (WP09)
T046 Événements (WP09)
T047 Rôles et tests unitaires (WP09)
T048 Contrôle final (WP09)

Depends on WP01, WP07

### WP10 : Serveur : virement PSP à deux administrateurs

- **Prompt** : `tasks/WP10-serveur-virement.md`
- **Phase** : Phase 4 - Virement PSP
- **Dépendances** : WP08, WP09
- **But** : Un administrateur de la plateforme demande l'enregistrement d'un virement, un autre l'approuve, et l'argent passe une seule fois du compte du PSP à la banque. Tout le reste est refusé.
- **Exigences** : FR-008, FR-009, FR-010, FR-011, NFR-004, C-002
- **Fini quand** : Suites `psp-settlements`, `approval`, `x-roles-matrix`, isolement et `sqlstate-map` vertes ; Mutations vérifiées : même personne, action seule ouverte, rôle, connexion récente, unicité.
- **Risque principal** : **À faire relire par une personne** : `approval-target.ts`, `approval.controller.ts`, `psp-settlement-action.ts`.

**Sous-tâches** :

T049 Tests qui échouent d'abord (WP10)
T050 Demande (WP10)
T051 Approbation (WP10)
T052 Accès de la plateforme à la demande (WP10)
T053 Liste (WP10)
T054 Concurrence, rapprochement, balayages (WP10)

Depends on WP08, WP09

### WP11 : Back-office : modèle unique et écran du virement PSP

- **Prompt** : `tasks/WP11-back-office.md`
- **Phase** : Phase 4 - Virement PSP
- **Dépendances** : WP10
- **But** : Les écrans d'argent montrent ce qu'ils montraient pour un événement `PLATFORM`, sans lire le champ retiré. La plateforme demande, suit et approuve un virement PSP depuis un écran, en cinq langues.
- **Exigences** : FR-012, FR-014
- **Fini quand** : Jest du back-office, lint et typecheck verts (code de sortie lu) ; `git grep -n funds_model apps/back-office` vide ; Essai dans un navigateur décrit dans la note.
- **Risque principal** : Un écran caché n'est pas un droit : le serveur décide.

**Sous-tâches** :

T055 Retrait du champ (WP11)
T056 Relais et génération (WP11)
T057 Écran du virement (WP11)
T058 Approbation et libellés (WP11)
T059 Langues, navigation, inventaire (WP11)
T060 Vrai navigateur (WP11)

Depends on WP10

### WP12 : Démonstration et activité simulée

- **Prompt** : `tasks/WP12-demonstration.md`
- **Phase** : Phase 5 - Fermeture
- **Dépendances** : WP10
- **But** : Une base vide donne une démonstration entière dans le modèle unique, carte comprise. Les virements PSP passent par la nouvelle opération, avec deux personnes.
- **Exigences** : FR-018
- **Fini quand** : Génération depuis une base vide, contrôles verts, commande documentée dans `README-plateforme.md`.
- **Risque principal** : Une base de démonstration existante refusera la mise à jour (WP02) : écris-le en tête du README, avec la marche à suivre. Le porteur régénère la sienne.

**Sous-tâches** :

T061 Semis (WP12)
T062 Activité simulée (WP12)
T063 Contrôles (WP12)
T064 Génération depuis zéro (WP12)

Depends on WP10

### WP13 : Suppression de la colonne et schéma consolidé

- **Prompt** : `tasks/WP13-colonne-schema.md`
- **Phase** : Phase 5 - Fermeture
- **Dépendances** : WP11, WP12
- **But** : La colonne `funds_model` n'existe plus. Un fichier unique donne le schéma réel ; la CI refuse un fichier périmé ou modifié à la main.
- **Exigences** : FR-002, FR-003, FR-016, FR-017, NFR-003, C-004
- **Fini quand** : `check:schema` et `check:generated` verts, batterie pgTAP verte ; Étape de CI décrite ; la CI distante ne tourne qu'au push, décidé par le porteur.
- **Risque principal** : Supprimer une colonne est sans retour : la production part d'une base neuve (C-005), mais les bases locales doivent être régénérées.

**Sous-tâches** :

T065 Plus aucun lecteur (WP13)
T066 Migration (WP13)
T067 Schéma consolidé (WP13)
T068 Contrôle en CI (WP13)
T069 Preuves (WP13)

Depends on WP11, WP12

### WP14 : Preuves de bout en bout

- **Prompt** : `tasks/WP14-preuves.md`
- **Phase** : Phase 5 - Fermeture
- **Dépendances** : WP13
- **But** : Chaque critère de succès a une preuve rejouable : l'argent d'une carte arrive jusqu'au versement du prestataire, aucune protection n'est perdue, les paiements ne ralentissent pas.
- **Exigences** : FR-007, FR-014, NFR-001, NFR-002, NFR-005
- **Fini quand** : Parcours vert, table complète, mesures écrites.
- **Risque principal** : Une protection manquante trouvée ici retourne au lot concerné ; elle ne se comble pas par une ligne de table.

**Sous-tâches** :

T070 Parcours complet (WP14)
T071 Refus (WP14)
T072 Table de protection (WP14)
T073 Latence (WP14)
T074 Rapport (WP14)

Depends on WP13

### WP15 : Documents

- **Prompt** : `tasks/WP15-documents.md`
- **Phase** : Phase 5 - Fermeture
- **Dépendances** : WP14
- **But** : La première source décrit le système réel : un seul modèle, le virement PSP en service, l'ancien modèle comme historique.
- **Exigences** : FR-019
- **Fini quand** : `git grep -nE 'LEGACY|funds_model' docs/SPECIFICATION.md PRD.md` ne rend que l'historique ; Suites qui lisent la doc vertes.
- **Risque principal** : Ne décris pas comme livré ce que `preuves.md` ne prouve pas.

**Sous-tâches** :

T075 Spécification (WP15)
T076 Décisions et points ouverts (WP15)
T077 Référence et diagrammes (WP15)
T078 PRD et prompts (WP15)
T079 Relecture d'ensemble (WP15)

Depends on WP14

### WP16 : Tests de l'API : reste des suites et batterie complète

- **Prompt** : `tasks/WP16-tests-api-3.md`
- **Phase** : Phase 2 - Tests au vert
- **Dépendances** : WP05
- **But** : Toutes les suites de l'API sont vertes dans le modèle unique, avant le retrait des doubles cas.
- **Exigences** : FR-007, NFR-005
- **Fini quand** : Batterie complète de l'API verte, hors échecs connus ; nombre de tests expliqué.
- **Risque principal** : Les suites d'isolement et de rôles sont ici : aucune attente de refus ne faiblit.

**Sous-tâches** :

T080 Mesure (WP16)
T081 Remise au vert (WP16)
T082 Table et preuve (WP16)

Depends on WP05
