# Work Packages: Personnel et droits — « qui gère qui », connexion du personnel (mission E)

**Inputs** : `kitty-specs/personnel-droits-01M9R1ES/` — `spec.md`, `plan.md`, `research.md`, `data-model.md`,
`contracts/openapi-additions.yaml`, `contracts/operations.md`, `quickstart.md`, **`interfaces.md` (fait foi entre lots)**.
**Fiche commune** : `docs/passation-E/fiche-implementation.md` (à lire par chaque implémenteur et relecteur).
**Branche** : planification et fusion sur `feat/personnel-droits`.

**Tests** : exigés par la spec (chaque FR porte un critère « no-op passable : no » ; règle du projet : chaque règle
entre par un test qui échoue). Mode accéléré : tests ciblés par lot, batterie complète par l'orchestrateur avant la PR.

**Organisation** :
- Fondations : contrat et registres communs (WP01), base des droits (WP02) puis de la connexion (WP03), royaume
  Keycloak des terminaux (WP06). WP01, WP02 et WP06 partent en parallèle.
- « Qui gère qui » côté API : WP04 (règle, liste, fiche) puis WP05 (désactiver, réactiver, Keycloak du back-office).
- Connexion du personnel : WP07 (activation du caissier, PIN) ; WP10 (jeton d'approbation) ; WP08 (session du caissier,
  déblocage) ; WP09 (vendeurs) ; WP11 (passerelle).
- Back-office : WP12 (écran Utilisateurs) puis WP13 (ORG-12, PIN des vendeurs).
- Clôture : WP14 (matrice SC-001, isolement, secrets, démo, SPECIFICATION, ADR-363).

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | 8 opérations ajoutées et leurs schémas dans `openapi.yaml` | WP01 | |
| T002 | Opérations modifiées et retraits (`x-roles`, `VendorCreate.pin`, `VendorPinChange.pin`), `DeviceConfig.cashiers` | WP01 | |
| T003 | `contract-baseline.json`, `roles.json`, empreintes, rôles générés du back-office, types TS et Dart | WP01 | |
| T004 | `ProblemCode` (`STAFF_PIN_INVALID`, `ACTIVATION_CODE_INVALID`, `USER_HAS_OTHER_MANAGERS`), messages fr et en, `CL086` à `CL092` | WP01 | [P] |
| T005 | Actions d'audit de la mission dans `audit.service.ts` | WP01 | [P] |
| T006 | Réglages `vendor_pin_mode`, `cashier_access_method` au catalogue | WP01 | [P] |
| T007 | Réactivation : `app_user_guard`, `user_reactivate` | WP02 | |
| T008 | Gardes : dernier `OPERATOR_ADMIN` (`CL086`), `CASHIER`/`SUPERVISOR` du même événement (`CL089`), événement `CLOSED` (`CL092`) | WP02 | |
| T009 | Fin des rôles `EVENT` au passage en `CLOSED` | WP02 | |
| T010 | `party.parent_id` des commerçants : remplissage, garde, contrôle préalable | WP02 | |
| T011 | `user_scope_check` (descendance, `MANAGES`/`READS`/`NONE`) et index | WP02 | |
| T012 | `retire_out_of_rule_roles` et son exécution (audit, `revoked_by` = la personne) | WP02 | |
| T013 | Droits dans `post-roles.sql`, pgTAP `tests_staff_rights.sql`, `tests_role_scope_bound.sql` | WP02 | |
| T014 | Codes du caissier : `cashier_code_attempt`, `cashier_code_consume` | WP03 | |
| T015 | Codes du vendeur : `vendor_activation_code`, `vendor_code_issue`, `vendor_code_attempt`, `vendor_activate`, `vendor_change_pin`, `vendor_unlock` ; vendeur sans PIN | WP03 | |
| T016 | Compteurs du PIN du personnel : `staff_pin_lock`, `begin_staff_pin_check`, `staff_pin_check_ok`, `staff_unlock` | WP03 | |
| T017 | Comptes miroirs : `staff_mirror`, `staff_mirror_upsert`, `staff_mirror_reconcile`, `identify_staff_mirror` | WP03 | |
| T018 | `staff_session` et ses fonctions ; `approval_token_grant` et ses fonctions | WP03 | |
| T019 | Droits (ajout en fin de `post-roles.sql`) et pgTAP `tests_staff_login.sql` | WP03 | |
| T020 | `GRANTERS`, `ROLE_SCOPES`, `canManage` dans `role-rules.ts` ; test de borne | WP04 | |
| T021 | `grantRole`, `revokeRole` : matrice, portée `EVENT`, `409`, réauthentification | WP04 | |
| T022 | `listUsers` : descendance, `managed`, `can_disable`, `role_assignments[].managed`, performance | WP04 | |
| T023 | `getUser` : `404` sans oracle, `recent_audit` | WP04 | |
| T024 | `createUser`, `createStaffAccount` : réauthentification, sans rôle, plus de compte pour un caissier | WP04 | |
| T025 | `createMerchant` : `ORGANIZER_ADMIN` seul, `party.parent_id`, réauthentification | WP04 | |
| T026 | Règle de désactivation (`can_disable`, `USER_HAS_OTHER_MANAGERS`, dernier administrateur) | WP05 | |
| T027 | `disableUser` élargi : Keycloak (deux royaumes), sessions révoquées | WP05 | |
| T028 | `enableUser` | WP05 | |
| T029 | Compte de service `cashless-staff-admin` : `setEnabled`, `resetPassword`, liste fermée, permissions fines | WP05 | |
| T030 | Rapprochement des comptes miroirs par le processus `maintenance` | WP05 | |
| T031 | Royaume `realm-cashless-terminal.json` : politique du PIN, force brute, 3 clients, groupe `staff` | WP06 | |
| T032 | `TerminalIdentity` : implémentations Keycloak et factice | WP06 | |
| T033 | Variables du royaume dans `config.ts`, refus de démarrage en production | WP06 | |
| T034 | Tests : liste fermée du compte de service, royaume, garde de production | WP06 | |
| T035 | `pin-rules.ts` : `assertStrongPin` (liste de refus ≥ 20), `drawPin` | WP07 | [P] |
| T036 | `activateCashier` (un appel : code, PIN) | WP07 | |
| T037 | `resendCashierAccess` : retire le PIN, révoque les sessions, envoi selon `cashier_access_method` | WP07 | |
| T038 | Création du compte miroir à l'émission du premier code | WP07 | |
| T039 | Tests : code faux, expiré, épuisé, parallèle, sans oracle, PIN trop simple | WP07 | |
| T040 | `oidc-verifier.ts` : émetteur du royaume des terminaux (session, approbation) | WP10 | |
| T041 | `createApprovalToken` et `approval_token_grant` | WP10 | |
| T042 | Vérification sur place par liaison en base ; `APPROVAL_OPERATIONS` (liste fermée) | WP10 | |
| T043 | Non-régression `releaseMedia`, `reversePayment` ; tests de borne | WP10 | |
| T044 | `createStaffSession` (compteur, direct grant, `staff_session`) | WP08 | |
| T045 | Liaison au terminal sur toute requête `X-Staff-Authorization` | WP08 | |
| T046 | `unlockCashier` (back-office et terminal par jeton) | WP08 | |
| T047 | `DeviceConfig.cashiers` | WP08 | |
| T048 | Tests : 5 PIN faux, 15 min, 20 essais parallèles, autre terminal, retrait immédiat | WP08 | |
| T049 | `createVendor`, `setVendorPin` : PIN tiré ou code selon `vendor_pin_mode` ; `x-roles` | WP09 | |
| T050 | `activateVendor` | WP09 | |
| T051 | `changeVendorPin` (route interne du processus `vendor-pin`) | WP09 | |
| T052 | `unlockVendor` (back-office et terminal), `setVendorStatus` | WP09 | |
| T053 | `listTerminalVendors` : `state` ; tests | WP09 | |
| T054 | `0130` : `staff_session` dans la réplication de référence | WP11 | |
| T055 | Passerelle : `edge_staff_session`, magasin de référence | WP11 | |
| T056 | Garde `X-Staff-Authorization` de la passerelle : liaison au terminal | WP11 | |
| T057 | Tests de la passerelle | WP11 | |
| T058 | Liste « Utilisateurs » : « géré par moi » / « lecture seule », filtres | WP12 | |
| T059 | Fiche d'une personne (rôles, état, `recent_audit`) | WP12 | |
| T060 | Actions selon `managed`/`can_disable` ; relais `getUser`, `disableUser`, `enableUser`, `unlockVendor`, `unlockCashier` | WP12 | |
| T061 | Dialogue d'attribution : niveau direct seulement, portée `EVENT` ; `role-scope.ts` sans règle | WP12 | |
| T062 | Textes en cinq langues ; test de cohérence boutons = API | WP12 | |
| T063 | ORG-12 : `createUser` → `grantRole` → `resendCashierAccess`, code affiché une fois | WP13 | |
| T064 | `screen-map.json` : ORG-12 servi ; tests de navigation | WP13 | |
| T065 | Vendeurs : plus de saisie de PIN, PIN tiré ou code affiché une fois, déblocage | WP13 | |
| T066 | Réglages `vendor_pin_mode`, `cashier_access_method` à l'écran ; cinq langues | WP13 | |
| T067 | Matrice SC-001 (administrateur × rôle visé × action) | WP14 | |
| T068 | Balayages d'isolement et `x-roles` des opérations de la mission | WP14 | |
| T069 | Test transverse : 0 secret dans journaux, audit, idempotence (SC-005) | WP14 | |
| T070 | Borne de la consignation 14f ; test de réauthentification par opération (FR-017) | WP14 | |
| T071 | Données de démo : caissier à activer, vendeur `SELF_CHOSEN`, témoin hors règle | WP14 | |
| T072 | SPECIFICATION §3.2 à §3.4 reportée, ADR-363 (réductions de droits), PRD et PROMPTS | WP14 | |

---

## Phase 1 — Fondations

### WP01 — Contrat et registres communs (Priorité : P0)

**Prompt** : `tasks/WP01-contrat-registres.md`. **Dépend de** : rien.
**Objectif** : poser au contrat et dans les registres partagés (erreurs, messages, audit, réglages) tout ce que les lots
suivants consomment, pour qu'aucun autre lot ne touche ces fichiers.
**Sous-tâches** :
T001 8 opérations ajoutées et leurs schémas dans `openapi.yaml` (WP01)
T002 Opérations modifiées et retraits, `DeviceConfig.cashiers` (WP01)
T003 Base de stabilité, `roles.json`, empreintes, générations (WP01)
T004 `ProblemCode`, messages, `CL086` à `CL092` (WP01)
T005 Actions d'audit (WP01)
T006 Réglages du catalogue (WP01)
**Test indépendant** : `node tools/contract-stability/check.mjs`, `npm run check -w @cashless/contracts`, typecheck de
l'API (le `satisfies` de `language.ts` échoue si un message manque).
**Risques** : la matrice `x-roles` et les balayages sont rouges entre WP01 et WP14 (opérations sans route) ; seul WP14
les remet au vert. Les opérations nouvelles ne doivent pas casser les tests figés du contrat (bande de retrait comme
`mission-k-strip.ts` si besoin).

### WP02 — Base : droits, réactivation, nettoyage (Priorité : P0)

**Prompt** : `tasks/WP02-base-droits.md`. **Dépend de** : rien.
**Objectif** : migration `0128_staff_rights.sql` : réactivation, gardes, fin à `CLOSED`, `parent_id`, descendance,
retrait audité des rôles hors règle.
**Sous-tâches** :
T007 Réactivation (WP02)
T008 Gardes `CL086`, `CL089`, `CL092` (WP02)
T009 Fin des rôles `EVENT` à `CLOSED` (WP02)
T010 `party.parent_id` (WP02)
T011 `user_scope_check` (WP02)
T012 `retire_out_of_rule_roles` (WP02)
T013 Droits et pgTAP (WP02)
**Test indépendant** : pgTAP `tests_staff_rights.sql`, `tests_role_scope_bound.sql`, `tests_execute_grants.sql`.
**Risques** : un commerçant à deux organisateurs ou sans organisateur arrête la migration (échec nommé, voulu) ; témoins
conformes intacts (SC-002).

### WP03 — Base : connexion du personnel (Priorité : P0)

**Prompt** : `tasks/WP03-base-connexion.md`. **Dépend de** : WP02.
**Objectif** : migration `0129_staff_login.sql` : codes, compteurs, miroirs, sessions liées au terminal, liaisons
d'approbation ; toutes les écritures par fonctions DEFINER étroites.
**Sous-tâches** :
T014 Codes du caissier (WP03)
T015 Codes et fonctions du vendeur (WP03)
T016 Compteurs du PIN du personnel (WP03)
T017 Comptes miroirs (WP03)
T018 `staff_session`, `approval_token_grant` (WP03)
T019 Droits et pgTAP (WP03)
**Test indépendant** : pgTAP `tests_staff_login.sql` (20 essais parallèles : 0 dépassement), `tests_vendors.sql`.
**Risques** : `post-roles.sql` appartient à WP02 : WP03 n'y ajoute qu'une section en fin de fichier (retouche hors
carte déclarée).

### WP06 — Royaume Keycloak des terminaux (Priorité : P0)

**Prompt** : `tasks/WP06-royaume-terminaux.md`. **Dépend de** : rien.
**Objectif** : royaume `cashless-terminal`, interface `TerminalIdentity` (réelle et factice), variables de configuration
et refus des faux en production.
**Sous-tâches** :
T031 Royaume (WP06)
T032 `TerminalIdentity` (WP06)
T033 Configuration et garde de production (WP06)
T034 Tests (WP06)
**Test indépendant** : `production-guard.spec.ts` (faux refusé), `terminal-admin-bounds.spec.ts`, import du royaume
dans le Keycloak local et `tools/keycloak/verifier-pin.sh`.
**Risques** : ne jamais toucher au Keycloak partagé du porteur (`exports/keycloak`) pendant ses tests ; essai sur un
conteneur dédié.

## Phase 2 — « Qui gère qui » côté API

### WP04 — Règle, liste, fiche, attribution (Priorité : P1)

**Prompt** : `tasks/WP04-api-qui-gere-qui.md`. **Dépend de** : WP01, WP02.
**Sous-tâches** :
T020 Table de règles et test de borne (WP04)
T021 `grantRole`, `revokeRole` (WP04)
T022 `listUsers` (WP04)
T023 `getUser` (WP04)
T024 `createUser`, `createStaffAccount` (WP04)
T025 `createMerchant` (WP04)
**Test indépendant** : un `OPERATOR_ADMIN` attribue `ORGANIZER_ADMIN` (succès) puis `CASHIER` (`403`) ; portée
`ORGANIZER` → `422` ; personne d'un autre organisateur et identifiant inventé : même `404`.
**Risques** : oracle par le temps (NFR-001) ; 2 000 personnes en < 1 s (NFR-004).

### WP05 — Désactiver, réactiver, compte du back-office (Priorité : P1)

**Prompt** : `tasks/WP05-api-desactivation.md`. **Dépend de** : WP03, WP04, WP06.
**Sous-tâches** :
T026 Règle de désactivation (WP05)
T027 `disableUser` élargi (WP05)
T028 `enableUser` (WP05)
T029 Compte de service élargi, liste fermée (WP05)
T030 Rapprochement des miroirs (WP05)
**Test indépendant** : récit 4 de la spec (gestionnaire partiel refusé, `OPERATOR_ADMIN` accepté, `401` à la requête
suivante, réactivation qui rend les rôles encore valides).
**Risques** : base faite foi, Keycloak rattrapé ; la route `disableUser` quitte `users.controller.ts` (retouche hors
carte d'une ligne, déclarée).

## Phase 3 — Connexion du personnel

### WP07 — Caissier : activation et renvoi de l'accès (Priorité : P1)

**Prompt** : `tasks/WP07-caissier-activation.md`. **Dépend de** : WP01, WP03, WP06.
**Sous-tâches** :
T035 `pin-rules.ts` (WP07)
T036 `activateCashier` (WP07)
T037 `resendCashierAccess` (WP07)
T038 Compte miroir (WP07)
T039 Tests (WP07)
**Test indépendant** : récit 5 (code bon → PIN posé ; 5 faux → épuisé ; 72 h ; `123456` refusé).

### WP10 — Jeton d'approbation (Priorité : P1)

**Prompt** : `tasks/WP10-jeton-approbation.md`. **Dépend de** : WP01, WP03, WP06.
**Sous-tâches** :
T040 Émetteur du royaume des terminaux (WP10)
T041 `createApprovalToken` (WP10)
T042 Vérification par liaison en base (WP10)
T043 Non-régression et bornes (WP10)
**Test indépendant** : jeton rejoué, d'une autre action, d'un autre corps, de la même personne, d'un `ORGANIZER_ADMIN`
→ `403 APPROVAL_INVALID` ; jeton valide accepté une fois.
**Risques** : aucune période où l'ancien mode (claims `act`) et le nouveau sont acceptés.

### WP08 — Caissier : session, blocage, déblocage (Priorité : P1)

**Prompt** : `tasks/WP08-caissier-session.md`. **Dépend de** : WP07, WP10.
**Sous-tâches** :
T044 `createStaffSession` (WP08)
T045 Liaison au terminal (WP08)
T046 `unlockCashier` (WP08)
T047 `DeviceConfig.cashiers` (WP08)
T048 Tests (WP08)
**Test indépendant** : SC-003 hors back-office ; jeton présenté par un autre terminal → `401`.

### WP09 — Vendeurs : PIN tiré ou choisi (Priorité : P2)

**Prompt** : `tasks/WP09-vendeurs-pin.md`. **Dépend de** : WP04, WP07, WP10.
**Sous-tâches** :
T049 `createVendor`, `setVendorPin` (WP09)
T050 `activateVendor` (WP09)
T051 `changeVendorPin` (WP09)
T052 `unlockVendor`, `setVendorStatus` (WP09)
T053 `listTerminalVendors` et tests (WP09)
**Test indépendant** : récit 6 ; PIN fourni par l'administrateur refusé ; ancien PIN faux = essai faux.

### WP11 — Passerelle : session liée au terminal (Priorité : P2)

**Prompt** : `tasks/WP11-passerelle-session.md`. **Dépend de** : WP03.
**Sous-tâches** :
T054 Réplication `0130` (WP11)
T055 `edge_staff_session` (WP11)
T056 Garde de la passerelle (WP11)
T057 Tests (WP11)
**Test indépendant** : jeton d'un autre terminal refusé à la passerelle ; retrait propagé à la réplication suivante.

## Phase 4 — Back-office

### WP12 — Écran « Utilisateurs » (Priorité : P1)

**Prompt** : `tasks/WP12-bo-utilisateurs.md`. **Dépend de** : WP01, WP04, WP05.
**Sous-tâches** :
T058 Liste (WP12)
T059 Fiche (WP12)
T060 Actions et relais (WP12)
T061 Dialogue d'attribution (WP12)
T062 Cinq langues, cohérence (WP12)
**Test indépendant** : récit 2, scénario 2 ; test de cohérence boutons = API (FR-018).

### WP13 — ORG-12 et PIN des vendeurs (Priorité : P2)

**Prompt** : `tasks/WP13-bo-org12-vendeurs.md`. **Dépend de** : WP07, WP09, WP12.
**Sous-tâches** :
T063 ORG-12 (WP13)
T064 Carte des écrans (WP13)
T065 Vendeurs (WP13)
T066 Réglages à l'écran, cinq langues (WP13)
**Test indépendant** : SC-004 (ORG-12 servi, 6 partiels sur 91) ; code jamais dans l'adresse ni le stockage.

## Phase 5 — Clôture

### WP14 — Bornes, isolement, secrets, démo, documents (Priorité : P1)

**Prompt** : `tasks/WP14-bornes-docs.md`. **Dépend de** : WP05, WP08, WP09, WP11, WP13.
**Sous-tâches** :
T067 Matrice SC-001 (WP14)
T068 Balayages et `x-roles` (WP14)
T069 0 secret journalisé (WP14)
T070 Consignation 14f, réauthentification par opération (WP14)
T071 Démo (WP14)
T072 SPECIFICATION, ADR-363, PRD, PROMPTS (WP14)
**Test indépendant** : `quickstart.md` de bout en bout.

## Dépendances

```
WP01 ─┬─ WP04 ── WP05 ──┐
WP02 ─┤        │        ├─ WP12 ── WP13 ── WP14
      └─ WP03 ─┼─ WP07 ─┼─ WP08 ───────────┘
WP06 ──────────┼─ WP10 ─┤
               └─ WP11  └─ WP09
```

**MVP** : WP01 à WP05 et WP12 (gestion des utilisateurs selon « qui gère qui », démontrable seule).
