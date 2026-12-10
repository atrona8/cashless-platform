# Tasks: Back-office, finition (14k)

Mission `back-office-finition-01M9DCFY` · branche `feat/back-office-finition` · interfaces communes :
`contracts/interfaces-lots.md` · fiche commune : `docs/passation-bo14k/fiche-implementation.md`.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Combobox ARIA (recherche, vide, erreur, chargement) + tests | WP01 | [P] |
| T002 | SidePanel (focus piégé, Échap, retour du focus) + tests | WP01 | [P] |
| T003 | DateField et `useOptionsFrom` + tests | WP01 | [P] |
| T004 | Dette au niveau du lot de textes (`"*"` pour un lot à 0 %), cliquet préservé + tests | WP01 | |
| T005 | Glossaire commun es, it, pt (`docs/i18n/glossaire.md`) | WP01 | [P] |
| T006 | Quatre opérations et schémas dans `openapi.yaml` | WP02 | |
| T007 | Base de stabilité, `x-roles`, contrôles du contrat | WP02 | |
| T008 | Types générés, `gen:roles` du back-office | WP02 | |
| T009 | Relais BFF : toutes les opérations de la mission | WP02 | |
| T010 | Tests figés `mission-14k-strip.ts`, listes d'exclusion des balayages | WP02 | |
| T011 | OP-N297 à N299, ADR-330, borne de consignation | WP02 | |
| T012 | Migration `0115` (administrateurs plateforme : liste, retrait verrouillé ; lectures si besoin) | WP03 | |
| T013 | Droits `post-roles.sql` + pgTAP `tests_14k_rights.sql` | WP03 | |
| T014 | `listPlatformAdmins` | WP03 | |
| T015 | `revokePlatformAdmin` (réauthentification, soi, dernier, audit, idempotence) | WP03 | |
| T016 | Tests d'intégration (droits, retraits concurrents, audit) | WP03 | |
| T017 | `listKycVerifications` (prestataire ; organisateur par événement) | WP04 | |
| T018 | `listCashDeposits` | WP04 | [P] |
| T019 | Tests d'intégration des deux lectures | WP04 | |
| T020 | Balayages d'isolement (identifications, dépôts) | WP04 | |
| T021 | Matrice `x-roles` des quatre opérations | WP04 | |
| T022 | PLT-10 : liste et création | WP05 | |
| T023 | PLT-10 : retrait avec réauthentification | WP05 | |
| T024 | PLT-11 : dette du guichet, demande d'abandon à deux | WP05 | [P] |
| T025 | Tests UI + fragment d'inventaire WP05 | WP05 | |
| T026 | OPE-13 : administrateurs et postes de personnalisation (liste) | WP06 | |
| T027 | OPE-13 : attribuer, retirer | WP06 | |
| T028 | OPE-17 : liste des règles de frais | WP06 | [P] |
| T029 | OPE-17 : créer, remplacer (202 pendant LIVE) | WP06 | |
| T030 | Tests UI + fragment WP06 | WP06 | |
| T031 | OPE-15 / ORG-21 : liste des identifications | WP07 | |
| T032 | Révocation à deux depuis la liste | WP07 | |
| T033 | ORG-23 : demande de dépôt et liste des dépôts | WP07 | [P] |
| T034 | Tests UI + fragment WP07 | WP07 | |
| T035 | OPE-16 : page du rapprochement (choix du grand livre par liste) | WP08 | |
| T036 | ORG-22 : rapprochement de l'événement (`?event=`) | WP08 | |
| T037 | Soldes restants et export | WP08 | |
| T038 | Tests UI + fragment WP08 | WP08 | |
| T039 | SUP-10 : portefeuille d'un festivalier | WP09 | |
| T040 | SUP-04 : levée d'un numéro (à deux) | WP09 | [P] |
| T041 | SUP-04 : import du journal (fichier, à deux) | WP09 | [P] |
| T042 | Tests UI + fragment WP09 | WP09 | |
| T043 | Configurations PSP : colonnes et détail distinctifs | WP10 | |
| T044 | Parcours de remplacement expliqué | WP10 | |
| T045 | Choix de la configuration PSP de l'événement | WP10 | |
| T046 | Tests UI + fragment WP10 | WP10 | |
| T047 | Générateur des codes d'audit (`--check`) | WP11 | |
| T048 | Panneau de détail (avant/après champ par champ) | WP11 | |
| T049 | Filtres en listes (acteur, action, type, objet, dates) | WP11 | |
| T050 | Libellés des codes (fr, en), code inconnu | WP11 | |
| T051 | Tests UI + fragment WP11 | WP11 | |
| T052 | Copie du catalogue + test de comparaison avec l'API | WP12 | |
| T053 | Formulaire guidé : réglages du niveau, sans type | WP12 | |
| T054 | Saisie par nature, défaut, hérité, plafond, valeur interdite en production | WP12 | |
| T055 | Tests UI + fragment WP12 | WP12 | |
| T056 | Entrées de menu des écrans nouveaux (carte des écrans) | WP13 | |
| T057 | Libellés du menu par clés, cinq langues, sans repli français | WP13 | |
| T058 | Chaînes serveur (gabarit, réauthentification, titres du relais) traduites | WP13 | |
| T059 | Un message par code d'erreur du contrat, cinq langues + test de complétude | WP13 | |
| T060 | Carte des écrans régénérée | WP13 | |
| T061 | Format et test des fragments d'inventaire, refus du libre sur `enum` | WP14 | |
| T062 | Inventaire et listes : account à contracts | WP14 | |
| T063 | Inventaire et listes : enrollment à events | WP14 | |
| T064 | Inventaire et listes : finance, jurisdictions | WP14 | |
| T065 | Fragment WP14 | WP14 | |
| T066 | Inventaire et listes : kyc à operators | WP15 | |
| T067 | Inventaire et listes : organizers à search | WP15 | |
| T068 | Inventaire et listes : staff à vendors (+ staff traduit en entier) | WP15 | |
| T069 | Fragment WP15 | WP15 | |
| T070 | Espagnol : lots a à f | WP16 | |
| T071 | Espagnol : lots g à z | WP16 | |
| T072 | Espagnol : contrôle de la langue (100 %) | WP16 | |
| T073 | Italien : lots a à f | WP17 | |
| T074 | Italien : lots g à z | WP17 | |
| T075 | Italien : contrôle de la langue (100 %) | WP17 | |
| T076 | Portugais : lots a à f | WP18 | |
| T077 | Portugais : lots g à z | WP18 | |
| T078 | Portugais : contrôle de la langue (100 %) | WP18 | |
| T079 | `@axe-core/playwright` (chaîne d'approvisionnement, pile logicielle) | WP19 | |
| T080 | E2E d'accessibilité des écrans nouveaux | WP19 | |
| T081 | Mesure NFR-002 (listes) | WP19 | |
| T082 | Couverture complète de l'inventaire | WP19 | |
| T083 | Contrôles de fin (0 clé manquante dans les cinq langues, carte sans manquant de la mission) | WP19 | |

## Phase 1 — Fondations

### WP01 — Fondations du front : composants de saisie et dette par langue
Prompt : `tasks/WP01-fondations-front.md` · Priorité P1 · Dépend de : aucun.
Objectif : Combobox, SidePanel, DateField ; dette au niveau du lot de textes ; glossaire. Test indépendant : tests UI des
composants (clavier, ARIA, vide, erreur) et du cliquet par langue.
T001 Combobox (WP01)
T002 SidePanel (WP01)
T003 DateField, useOptionsFrom (WP01)
T004 Dette au niveau du lot (WP01)
T005 Glossaire (WP01)
Risques : accessibilité ; changement du format de dette sans affaiblir le cliquet.

### WP02 — Contrat élargi, relais BFF et consignation
Prompt : `tasks/WP02-contrat-relais.md` · Priorité P1 · Dépend de : aucun.
T006 Opérations et schémas (WP02)
T007 Stabilité et x-roles (WP02)
T008 Types générés (WP02)
T009 Relais BFF (WP02)
T010 Tests figés et exclusions (WP02)
T011 OP, ADR, consignation (WP02)
Risques : tests de contrat figés des missions passées ; balayages d'isolement ; `gen:roles`.

## Phase 2 — API

### WP03 — Base et API : administrateurs de la plateforme
Prompt : `tasks/WP03-api-admins-plateforme.md` · Priorité P1 · Dépend de : WP02.
T012 Migration (WP03)
T013 Droits et pgTAP (WP03)
T014 Liste (WP03)
T015 Retrait (WP03)
T016 Tests (WP03)
Risques : jamais zéro administrateur (verrou) ; aucun rôle nommé dans une migration.

### WP04 — API : identifications des clients et dépôts d'espèces
Prompt : `tasks/WP04-api-identifications-depots.md` · Priorité P1 · Dépend de : WP02, WP03.
T017 Identifications (WP04)
T018 Dépôts (WP04)
T019 Tests (WP04)
T020 Isolement (WP04)
T021 x-roles (WP04)
Risques : données personnelles (4 derniers caractères seulement) ; portée de l'organisateur.

## Phase 3 — Écrans (parallèles)

### WP05 — Écrans de la plateforme : administrateurs (PLT-10), dette du guichet (PLT-11)
Prompt : `tasks/WP05-ecrans-plateforme.md` · P1 · Dépend de : WP01, WP02, WP03.
T022 T023 T024 T025 (WP05)

### WP06 — Écrans du prestataire : administrateurs et personnalisation (OPE-13), règles de frais (OPE-17)
Prompt : `tasks/WP06-ecrans-prestataire.md` · P1 · Dépend de : WP01, WP02.
T026 T027 T028 T029 T030 (WP06)

### WP07 — Identifications (OPE-15, ORG-21) et dépôts d'espèces (ORG-23)
Prompt : `tasks/WP07-ecrans-identifications-depots.md` · P1 · Dépend de : WP01, WP02, WP04.
T031 T032 T033 T034 (WP07)

### WP08 — Rapprochement (OPE-16, ORG-22)
Prompt : `tasks/WP08-ecrans-rapprochement.md` · P1 · Dépend de : WP01, WP02.
T035 T036 T037 T038 (WP08)

### WP09 — Superviseur : portefeuille (SUP-10), actions du terminal (SUP-04)
Prompt : `tasks/WP09-ecrans-superviseur.md` · P1 · Dépend de : WP01, WP02.
T039 T040 T041 T042 (WP09)

### WP10 — Configurations de paiement : distinction, remplacement, choix par événement
Prompt : `tasks/WP10-psp.md` · P1 · Dépend de : WP01, WP02.
T043 T044 T045 T046 (WP10)

### WP11 — Journal d'audit : panneau et filtres en listes
Prompt : `tasks/WP11-audit.md` · P2 · Dépend de : WP01.
T047 T048 T049 T050 T051 (WP11)

### WP12 — Formulaire des configurations guidé
Prompt : `tasks/WP12-configurations.md` · P2 · Dépend de : WP01.
T052 T053 T054 T055 (WP12)

## Phase 4 — Menu, inventaire, langues

### WP13 — Menu, pages serveur et messages d'erreur dans les cinq langues
Prompt : `tasks/WP13-menu-serveur-erreurs.md` · P2 · Dépend de : WP05, WP06, WP07, WP08, WP09, WP10, WP11, WP12.
T056 T057 T058 T059 T060 (WP13)

### WP14 — Inventaire des champs (format, test) et listes : account à jurisdictions
Prompt : `tasks/WP14-inventaire-a.md` · P3 · Dépend de : WP01.
T061 T062 T063 T064 T065 (WP14)

### WP15 — Inventaire et listes : kyc à vendors
Prompt : `tasks/WP15-inventaire-b.md` · P3 · Dépend de : WP14.
T066 T067 T068 T069 (WP15)

### WP16 — Traductions espagnoles
Prompt : `tasks/WP16-traductions-es.md` · P2 · Dépend de : WP13, WP14, WP15.
T070 T071 T072 (WP16)

### WP17 — Traductions italiennes
Prompt : `tasks/WP17-traductions-it.md` · P2 · Dépend de : WP13, WP14, WP15.
T073 T074 T075 (WP17)

### WP18 — Traductions portugaises
Prompt : `tasks/WP18-traductions-pt.md` · P2 · Dépend de : WP13, WP14, WP15.
T076 T077 T078 (WP18)

## Phase 5 — Clôture

### WP19 — Accessibilité, mesures et contrôles de fin
Prompt : `tasks/WP19-cloture.md` · P2 · Dépend de : WP16, WP17, WP18.
T079 T080 T081 T082 T083 (WP19)

## Parallélisme

Après WP01 et WP02 : WP03 puis WP04 (API) en série ; WP06, WP08, WP09, WP10, WP11, WP12, WP14 en parallèle ;
WP05 après WP03, WP07 après WP04. WP13 réunit le menu. WP16, WP17, WP18 en parallèle (fichiers par langue). MVP :
WP01 + WP02 + WP10 (choix PSP, besoin du porteur) ou WP05.
