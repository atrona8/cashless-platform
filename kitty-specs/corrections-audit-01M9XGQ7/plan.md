# Plan d'implémentation : Corrections issues de l'audit UI/UX du back-office (mission AU)

**Mission** : `corrections-audit-01M9XGQ7` · **Branche** : `feat/corrections-audit` (base de planification et cible de
fusion des lots) · **Spécification** : [spec.md](spec.md) · **Créé** : 15/12/2026

**Décisions du porteur au plan (15/12/2026)** :
- Reprise de la PR #68 : intégration préalable sur feat avant les lots (`DM-01M9XJWA2S38V5PNA840X7F95V`).
- Scénarios et accessibilité : Playwright en local avant la PR, avec rapport, sans job de CI GitHub
  (`DM-01M9XJWHGRDQXH1Z08E03Y2MN1`).
- Miroir orphelin : recherche en lecture seule par identifiant ajoutée à la liste fermée du compte de service du
  royaume `cashless-terminal`, en échange du retrait de `bruteForceStatus` (`DM-01M9XJYXK5V6FNVWPWXVESP5EW`).

## Résumé

AU sert au back-office ce que le contrat permet déjà, et que l'audit a trouvé impossible, introuvable ou en double.

Le travail commence par une **reprise préalable** de la PR #68, faite par l'orchestrateur sur la branche de la mission :
- rebase sur `feat/corrections-audit` ;
- renumérotation des ADR, OP et migrations entrés en collision avec la mission E ;
- une seule désactivation, celle de E, et la réactivation ajoutée à l'écran ;
- relecture par un relecteur distinct.

Les lots partent de cette base et suivent les thèmes de l'audit. Il y a d'abord des maquettes, puis des écrans
(menu, réglages, fiches, plateforme, prestataire, terrain, vendeurs pour l'organisateur), des correctifs serveur issus
de la revue de E, et enfin une revérification complète en Playwright, faite en local.

Côté serveur, AU apporte :
- une migration (`0134`) : la borne d'ADR-371 en base, et l'état « à synchroniser » des comptes du royaume `cashless` ;
- un changement de `x-roles` : `listVendors` et `getVendor` sont ouverts à `ORGANIZER_ADMIN` ;
- l'échange d'une action dans la liste fermée du compte de service des terminaux ;
- l'idempotence entre l'API et le processus des PIN.

Tout le reste est du back-office.

## Technical Context

**Language/Version** : TypeScript 5 (Node 22) pour l'API NestJS et le back-office Next.js ; SQL PostgreSQL 17
(migrations et pgTAP).
**Primary Dependencies** : NestJS (API), Next.js et React (back-office, BFF `server/bff/operations.ts`), Keycloak
(royaumes `cashless` et `cashless-terminal`), Playwright 1.65 avec `@axe-core/playwright` 4.14 (déjà dans
`apps/back-office/package.json`). Aucune dépendance ajoutée ni mise à jour.
**Storage** : PostgreSQL ; migration `0134` (après `0132` et `0133`, que la reprise de la PR #68 renumérote).
**Testing** :
- Jest pour l'API (intégration sur base recréée) et pour le back-office (tests d'interface et tests i18n) ; pgTAP pour
  la base ;
- balayages d'isolement et `x-roles` existants, étendus aux opérations nouvellement servies ;
- Playwright pour les scénarios CU-01 à CU-31 et axe-core sur tous les écrans, lancés **en local** par un script, avec
  le rapport commité ;
- CI GitHub inchangée.
**Target Platform** : back-office web (navigateur de bureau et tablette), API Linux ; environnement de test local
(colima, Keycloak `exports/keycloak`).
**Project Type** : web (monorepo : `apps/api`, `apps/back-office`, `packages/contracts`, `packages/ledger-sql`).
**Performance Goals** : tâche fréquente en 2 clics au plus (NFR-001) ; rattrapage en 2 passes du travailleur au plus
(NFR-006).
**Constraints** :
- contrat stable, avec le seul ajout décidé (C-002) ;
- règles 1 à 4 de `CLAUDE.md` ;
- cinq langues ;
- `.sql` générés jamais modifiés à la main ;
- maquette avant le code des écrans nouveaux (C-006).
**Scale/Scope** : environ 25 écrans touchés, 28 FR, une migration, un changement de `x-roles`, 31 scénarios
Playwright.

### Sécurité de la chaîne d'approvisionnement (DIRECTIVE_051)

Aucune dépendance ajoutée, mise à jour ni retirée : Playwright et axe-core sont déjà épinglés dans
`apps/back-office/package.json` et `package-lock.json`. Il n'y a donc pas de passe adverse pour une dépendance. Le
contrôle reste : `npm ci --ignore-scripts` en CI, sans changement.

## Charter Check

Pas de charte Spec Kitty (`.kittify/charter/charter.yaml` absent) : contrôle sauté. Les règles normatives du projet
s'appliquent à la place :
- `CLAUDE.md`, règles 1 à 4 ;
- les sources normatives et leur priorité (C-001) ;
- les consignes en mémoire : contrat partagé stable, cinq langues, implémenteur et relecteur distincts par lot,
  sous-agents en modèle sonnet.

Contrôle des écarts de sécurité prévus :

| Écart | Nature | Traitement |
|---|---|---|
| `listVendors` et `getVendor` ouverts à `ORGANIZER_ADMIN` (FR-021) | Droit de lecture plus large | Décidé par le porteur le 15/12/2026 ; ADR-377, OP-N348 ; test d'isolement (commerçant externe, autre organisateur : 404) |
| Recherche par identifiant dans la liste fermée du compte de service `cashless-terminal`, `bruteForceStatus` retiré (FR-023) | Action ajoutée, lecture seule, même taille de liste | Décidé par le porteur le 15/12/2026 ; ADR-378, OP-N349 ; test de borne sur la liste des chemins |
| Écarts de la PR #68 (règles à deux tenues par l'API, désactivation par l'`ORGANIZER_ADMIN`, renvoi d'invitation sans limite) | Acceptés le 15/12/2026, avec la réactivation | Renumérotés ADR-373 à 376, OP-N345 à 347 ; tests de borne gardés |
| Borne d'ADR-371 en base (FR-022) | Renforcement | Se fait, puis se consigne (précision d'OP-N344) |

## Architecture

```mermaid
flowchart LR
  subgraph Avant les lots
    R[Reprise PR #68<br/>rebase, renumérotation,<br/>désactivation de E, réactivation]
  end
  R --> M[Maquettes et fiches screens.json]
  R --> S[Serveur : suites de E<br/>0134, liste fermée, idempotence]
  M --> N[Menu et coque]
  M --> H[Réglages hors ligne, clôture]
  M --> F[Fiches modifiables]
  M --> P[Plateforme : redevance, téléphones]
  M --> O[Prestataire : comptes, clés,<br/>justificatif, grand livre]
  M --> T[Terrain : lots, import, détails]
  R --> V[Vendeurs pour l'organisateur]
  N & H & F & P & O & T & V & S --> X[Revérification Playwright locale<br/>CU-01 à CU-31, axe-core, rapport]
```

- **Back-office** : chaque écran passe par le BFF existant (`apps/back-office/src/server/bff/operations.ts`, liste des
  opérations relayées). Les droits affichés viennent d'`operation-roles.ts`, généré depuis `x-roles`. Aucun appel par
  URL tapée.
- **API** : aucune opération nouvelle. Seuls les `x-roles` des vendeurs changent, plus les correctifs serveur
  ci-dessous.
- **Réactivation dans le royaume `cashless`** (FR-024) : à l'échec de l'appel Keycloak, `app_user` est marqué « à
  synchroniser » par une fonction de `0134`. Le travailleur de rapprochement existant (`staff-mirror-reconcile`) est
  étendu à ces comptes et efface la marque après succès.
- **Miroir orphelin** (FR-023) :
  - l'erreur SQL n'est plus avalée, et la transaction est abandonnée proprement ;
  - sur un 409 de Keycloak à la création, la recherche par identifiant retrouve le compte, puis l'enregistre ;
  - le travailleur fait de même pour une personne qui a un accès sans miroir.
- **Processus des PIN** (FR-025) : l'API transmet une clé d'idempotence par opération (activation, changement). Le
  processus garde le résultat (succès ou refus, **jamais le PIN**) sous cette clé. À la coupure de 2 s, l'API refait
  un seul appel avec la même clé et reçoit le résultat enregistré, sans nouvel essai compté.

## Structure du projet

```text
kitty-specs/corrections-audit-01M9XGQ7/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/x-roles-vendors.md           # seul changement de contrat
└── decisions/                             # DM du specify et du plan

apps/back-office/
├── src/features/{offline-policy,closing,operators,organizers,merchants,events,platform,royalty,fee-rules,
│                 accounts,tag-keys,payouts,app-ledger,media-batches,devices,vendors,supervision,...}
├── src/lib/nav/{screen-map.json,nav-model.ts}
├── src/server/bff/operations.ts
├── e2e/audit/                             # scénarios CU-01 à CU-31 (nouveau)
├── e2e/a11y/                              # étendu à tous les écrans
└── test/ui/...                            # tests d'interface par écran

apps/api/src/
├── identity/cashier-access/staff-mirror.ts
├── identity/staff-accounts/terminal-identity.ts         # liste fermée (recherche ; bruteForceStatus retiré)
├── identity/users/user-lifecycle.service.ts             # état « à synchroniser »
├── identity/staff-mirror/staff-mirror-reconcile.worker.ts
├── vendors/vendor-pin.client.ts, vendor-pin/*           # idempotence
└── vendors/vendors.controller.ts                        # lecture par ORGANIZER_ADMIN

packages/ledger-sql/migrations/0134_audit_corrections.sql  (+ post-roles.sql, pgTAP)
packages/contracts/openapi.yaml                            (x-roles de listVendors, getVendor)
docs/maquettes-backoffice-v2/screens.json, docs/audit-ui-ux/ (rapport, résultats, captures)
tools/audit-ui/run-scenarios.sh                            # pile locale puis Playwright (nouveau)
```

## Implementation Concern Map

### IC-00 — Reprise de la PR #68 (avant les lots, par l'orchestrateur)

- **Purpose** : mettre dans `feat/corrections-audit` les corrections déjà codées par le collaborateur, alignées sur la
  mission E.
- **Relevant requirements** : FR-001, FR-002, FR-003, FR-004 (en partie), FR-006, FR-013 ; C-003.
- **Affected surfaces** : branche `fix/audit-au7-coque` (20 commits, 287 fichiers) ; migrations renumérotées `0132`
  et `0133` ; ADR-373 à 376 et OP-N345 à 347 ; `consignation.spec.ts`, `post-roles.sql`, `roles.json`,
  `operation-roles.ts`, `action-roles.ts`, `bff-client.ts`, `layout.tsx`.
- **Sequencing/depends-on** : rien ; tout le reste dépend de lui.
- **Risks** :
  - collisions avec E : deux implémentations de la désactivation (AU-3) ; garder celle de E (`disableUser`,
    `enableUser`) ;
  - recouvrement d'AU-1 avec G (règlement et clôture à deux) ;
  - types Dart et test de consignation rouges en CI, d'après la PR ;
  - fichiers sensibles listés dans la PR à faire relire par une personne.

### IC-01 — Maquettes, fiches d'écran, carte et branche v2

- **Purpose** : fiches `screens.json` et maquettes des écrans nouveaux (PLT-12, OPE-19, ORG-13b) et des écrans gardés
  hors maquette ; carte PDF régénérée ; fermeture de la branche `feat/back-office-maquettes-v2` après vérification.
- **Relevant requirements** : FR-027 ; C-006.
- **Affected surfaces** : `docs/maquettes-backoffice-v2/`, carte PDF, branche distante.
- **Sequencing/depends-on** : IC-00.
- **Risks** : rien d'utile ne doit être perdu en fermant la branche ; il faut faire un relevé des fichiers absents
  de `main`.

### IC-02 — Menu, accueils, coque

- **Purpose** : un accueil par rôle, un seul endroit par réglage, « Prestataires de paiement », lien du poste du
  superviseur vers la sortie de liste noire, message de `APP_USE_NOT_ALLOWED` ; aucune route sans entrée.
- **Relevant requirements** : FR-004, FR-005, FR-011, FR-026 ; NFR-001, NFR-003.
- **Affected surfaces** : `screen-map.json`, `nav-model.ts`, `features/operator-dashboard`, `features/platform-overview`,
  `features/config` (BO-06 à 08), `features/psp`, `features/psp-selection` (BO-16 dans ORG-20),
  `features/supervision`, `i18n/errors.*.json`.
- **Sequencing/depends-on** : IC-00 (menu en 7 thèmes), IC-01.
- **Risks** : les e2e existants qui cherchent un lien par son texte ; les redirections des anciennes routes.

### IC-03 — Réglages hors ligne et clôture

- **Purpose** : écrans du plafond hors ligne du prestataire (OPE-07) et de la politique de l'organisateur (ORG-05),
  avec la règle à deux d'IC-00 ; bloc « Terminaux à remonter » dans ORG-17.
- **Relevant requirements** : FR-007, FR-008 ; NFR-004, NFR-005.
- **Affected surfaces** : `features/offline-policy`, `features/closing`, BFF.
- **Sequencing/depends-on** : IC-00, IC-01.
- **Risks** : recouvrement avec G (`OFFLINE_LIMITS_CHANGE`) : AU livre l'écran sur la règle d'IC-00 ; G se recadre.

### IC-04 — Fiches modifiables

- **Purpose** : `updateOperator`, `updateOrganizer`, `updateMerchant`, `updateParticipation`, `renamePointOfSale`
  depuis les fiches, au rôle du contrat.
- **Relevant requirements** : FR-012 ; NFR-004, NFR-005.
- **Affected surfaces** : `features/operators`, `features/organizers`, `features/merchants`, `features/events`, BFF.
- **Sequencing/depends-on** : IC-00, IC-01.
- **Risks** : écritures concurrentes (409 puis relecture) ; champs modifiables limités au schéma du contrat.

### IC-05 — Plateforme : redevance et modèles de téléphone

- **Purpose** : PLT-12 (lister, créer, remplacer une règle ; ouvrir une ligne de redevance) ; BO-05 modifiable.
- **Relevant requirements** : FR-014, FR-017.
- **Affected surfaces** : `features/fee-rules`, `features/royalty`, `features/platform`, BFF.
- **Sequencing/depends-on** : IC-01 (maquette de PLT-12).
- **Risks** : 409 pour une règle en vigueur de même portée, payeur, bénéficiaire et assiette : proposer le
  remplacement.

### IC-06 — Prestataire : comptes, clés, justificatif, grand livre de l'app

- **Purpose** : OPE-19 (correspondances comptables), OPE-08 (relance d'un travail de clé, contrôles quotidiens), lien
  « Justificatif » dans OPE-09 et PLT-07, OPE-12 (actions à deux si le serveur de H existe, sinon lecture seule avec
  message).
- **Relevant requirements** : FR-009, FR-010, FR-015, FR-018.
- **Affected surfaces** : `features/accounts`, `features/tag-keys`, `features/payouts`, `features/royalty`,
  `features/app-ledger`, BFF.
- **Sequencing/depends-on** : IC-01.
- **Risks** : le justificatif rend 403 au `PLATFORM_ADMIN` (OP-N237, gardé par F ou P) : le lien est masqué pour lui
  tant que F n'a pas levé la limite.

### IC-07 — Terrain : lots, import de journal, lectures de détail

- **Purpose** : ORG-13b (modifier un lot, commander les codes de rattachement, importer les associations, rattrapage
  du préchargement) ; résultat d'import dans SUP-04 ; détails d'un paiement, d'un vendeur, d'une recharge PSP, d'une
  participation et d'un point de vente.
- **Relevant requirements** : FR-016, FR-019, FR-020.
- **Affected surfaces** : `features/media-batches`, `features/devices`, `features/sales`, `features/vendors`,
  `features/psp`, `features/events`, BFF.
- **Sequencing/depends-on** : IC-01.
- **Risks** : les codes de rattachement sont des secrets d'impression ; ne rien garder dans le navigateur.

### IC-08 — Vendeurs pour l'organisateur

- **Purpose** : `listVendors` et `getVendor` ouverts à `ORGANIZER_ADMIN` pour les commerçants internes de son
  organisateur ; entrée de menu et écran des vendeurs pour le profil ORG.
- **Relevant requirements** : FR-021 ; C-002, NFR-005.
- **Affected surfaces** : `packages/contracts/openapi.yaml` (`x-roles`), `contract-baseline.json`, `roles.json`, types
  TypeScript et Dart, `apps/api/src/vendors/vendors.controller.ts` (`VENDOR_READERS`), balayages d'isolement et
  `x-roles`, `screen-map.json` (profil ORG), `features/vendors`.
- **Sequencing/depends-on** : IC-00.
- **Risks** : élargissement de droit (ADR-377, OP-N348) ; borne identique à celle des écritures ; 404 sans oracle.

### IC-09 — Serveur : suites de la revue de la mission E

- **Purpose** : DRIFT-1, RISK-1, RISK-2, RISK-3, RISK-4.
- **Relevant requirements** : FR-022, FR-023, FR-024, FR-025 ; NFR-006, NFR-007 ; C-003, C-004.
- **Affected surfaces** :
  - base : `packages/ledger-sql/migrations/0134_audit_corrections.sql` (`user_reactivate` resserré, marque « à
    synchroniser »), `post-roles.sql`, pgTAP ;
  - API : `identity/cashier-access/staff-mirror.ts`, `identity/staff-accounts/terminal-identity.ts`,
    `identity/users/user-lifecycle.service.ts`, `identity/staff-mirror/staff-mirror-reconcile.worker.ts`,
    `vendors/vendor-pin.client.ts`, `vendor-pin/*` ;
  - tests : `terminal-admin-bounds.spec.ts`, `tools/keycloak/realm-cashless-terminal.json` si un droit Keycloak doit
    suivre.
- **Sequencing/depends-on** : IC-00 (migrations renumérotées avant `0134`).
- **Risks** :
  - l'idempotence ne doit jamais garder de PIN ;
  - la recherche par identifiant reste dans la liste fermée de même taille (test de borne) ;
  - une migration ne nomme pas de rôle `cashless_*`.

### IC-10 — Revérification de l'audit

- **Purpose** : script local qui monte la pile, scénarios CU-01 à CU-31 en Playwright avec deux comptes par rôle,
  axe-core sur tous les écrans, rapport et captures, rapport d'audit mis à jour (chaque UX-nnn levé, ou porté par une
  mission nommée).
- **Relevant requirements** : FR-028 ; NFR-001, NFR-002 ; SC-001 à SC-005.
- **Affected surfaces** : `apps/back-office/e2e/audit/`, `apps/back-office/e2e/a11y/`, `tools/audit-ui/`,
  `docs/audit-ui-ux/`, semis de comptes de test.
- **Sequencing/depends-on** : tous les autres.
- **Risks** : machine chargée (la pile complète en local) ; scénarios instables si les données semées se recouvrent ;
  un semis par passage.

## Hors du périmètre (rappel)

Q-C (écran dédié de la liste noire), Q-E (autorité de débit), Q-G (guichet au back-office), changement du format des
montants, règle à deux pour la redevance, rappels et escalade de la clôture (G), serveur du grand livre de l'app (H),
calendrier des versements et 403 du justificatif pour la plateforme (F ou P).

## Complexity Tracking

Aucune violation de charte (pas de charte). La reprise préalable hors lane (IC-00) est un choix du porteur : 287
fichiers dans une lane alourdiraient la consolidation. Elle garde une relecture par un relecteur distinct.
