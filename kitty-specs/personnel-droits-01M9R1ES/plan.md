# Plan d'implémentation : Personnel et droits — « qui gère qui », connexion du personnel (mission E)

**Branche** : `feat/personnel-droits` (planification, base et fusion finale) | **Date** : 13/12/2026 |
**Spec** : `kitty-specs/personnel-droits-01M9R1ES/spec.md`
**Décisions du plan (porteur, 13/12/2026)** : `DM-01M9R2F4QRAX7TF3FYNDQARZW0` (PIN dans un royaume Keycloak dédié),
`DM-01M9R2FC1KK089E2XFWMMHR2PT` (jeton d'approbation signé par Keycloak, liaison en base), `DM-01M9R2FKBPZP6M5RMQT62VPVVN`
(portée `EVENT` imposée par l'API seule), `DM-01M9R2FTMTZFHGX5ZS4VE5814G` (`party.parent_id` écrit et rempli),
`DM-01M9R2G1YS9ED6EVPQFCTD9DG2` (compte de service élargi au seul personnel), `DM-01M9R3AMPG3NAB82S41Q6VV0QX` (session
du caissier liée au terminal en base), `DM-01M9R3AW0PA4QB2FAYBDA2VMR8` (`OFFLINE_LIMITS_CHANGE` et `enrollment_*` hors de E), `DM-01M9R3Y835642XRJSP512S325Q`
(compte de service `cashless-terminal-admin` distinct), `DM-01M9R3YFDDBRMMWMZQAGHPH3SD` (valideur sur terminal :
`SUPERVISOR` seul), `DM-01M9R3YPQPE78QJ1ZCB5V25SXZ` (auteur du retrait par migration), `DM-01M9R3YY33PXA4RCYQZCYK1BT0`
(contrat validé).

## Résumé

Deux chantiers dans une mission (décision `DM-01M9R1GHC8GX4KHAY408ARQ8HD`) :

1. **« Qui gère qui »** : une seule table de règles côté API (`role-rules.ts`), servie au back-office par un champ
   `manageable` par personne et par attribution (fin du double `role-scope.ts`), appliquée à toutes les écritures du
   personnel (créer, attribuer, retirer, désactiver, **réactiver**, renvoyer l'accès, débloquer), plus la liste et la
   fiche filtrées par descendance, sans oracle. Une migration retire les attributions hors règle (auditées) ; une autre
   rend la réactivation possible, ajoute l'exclusion `CASHIER`/`SUPERVISOR` d'un même événement et la fin des rôles
   d'événement au passage en `CLOSED`, et remplit `party.parent_id` des commerçants.
2. **Connexion du personnel** : activation du caissier par son code (déjà émis par la 14m), PIN de vendeur généré ou
   choisi (`activateVendor`, `changeVendorPin`), session du caissier (`createStaffSession`), jeton d'approbation
   (`createApprovalToken`), déblocages (`unlockVendor`, `unlockCashier`). Les PIN des caissiers et superviseurs sont des
   mots de passe d'un **royaume Keycloak dédié aux terminaux** (`cashless-terminal`) ; l'API compte les essais en base
   avant tout appel au serveur d'identité ; la session et le jeton d'approbation sont liés en base au terminal et à
   l'action.

## Technical Context

**Language/Version** : TypeScript 5 sur Node 22 (API NestJS, passerelle, back-office Next.js) ; SQL PostgreSQL 16 (migrations
`packages/ledger-sql/migrations`, tests pgTAP) ; Keycloak 26.8.2 (`tools/keycloak/`).
**Primary Dependencies** : déjà en place (doc `docs/08-pile-logicielle.md`, ADR-78) : NestJS, `pg`, `jose` (vérification
OIDC), `argon2` 0.44.0 (processus `vendor-pin`), next-intl. **Aucune dépendance ajoutée** : le contrôle de chaîne
d'approvisionnement (DIRECTIVE_051) est sans objet ; si un lot en ajoute une, il s'arrête et la soumet.
**Storage** : PostgreSQL (`app_user`, `role_assignment`, `cashier_activation_code`, `vendor`, nouvelles tables
`vendor_activation_code`, `staff_pin_state`, `staff_session`, `approval_token_grant`) ; Keycloak (royaume `cashless`
pour le back-office, royaume `cashless-terminal` pour les PIN).
**Testing** : Jest (unitaires et intégration de l'API sur la base du lot, `apps/api/test/support/db.ts`), pgTAP
(`packages/ledger-sql/tests/`), Vitest et Testing Library (back-office, `test/ui/`), balayages d'isolement et matrice
`x-roles` (`apps/api/test/integration/end-to-end/`).
**Target Platform** : serveurs Linux (démo AWS : EC2 + ALB), navigateur pour le back-office, terminaux Android (client
du contrat, hors de ce dépôt).
**Project Type** : web multi-applications (monorepo `apps/` + `packages/`).
**Performance Goals** : liste des utilisateurs d'un prestataire de 2 000 personnes, première page < 1 s au p95 (NFR-004) ;
écart médian < 20 ms entre « hors périmètre » et « inexistant » (NFR-001).
**Constraints** : 0 secret journalisé (NFR-002) ; retrait effectif à la requête suivante (NFR-003) ; essais comptés en
base, 0 dépassement sur 20 essais parallèles (NFR-005) ; cinq langues (NFR-006) ; règle du 13/10/2026 sur les écarts.
**Scale/Scope** : ~18 FR ; 8 opérations ajoutées, 11 modifiées (`contracts/operations.md` §3) ; 3 migrations ; 1 royaume Keycloak ; ~6 écrans ou
dialogues du back-office.

## Charter Check

Pas de charte Spec Kitty (`.kittify/charter/` absent) : section sautée. Les règles qui en tiennent lieu sont celles de
`CLAUDE.md` et de la méthode commune (ADR-307) ; elles sont vérifiées ici.

| Règle | Application dans ce plan |
|---|---|
| Sources normatives (SPECIFICATION §0.3) | Les écarts à la lettre de la SPEC 2.0 sont **nommés** ci-dessous (ADR-358 à ADR-362), aucun en silence |
| Écarts qui affaiblissent la sécurité | Tous soumis au porteur au plan et acceptés (DM ci-dessus) ; dette nommée : ADR + OP + test de borne + report |
| Aucun faux en production | Royaume de test, faux SMS/e-mail, faux Keycloak terminal : refus de démarrage, test par service (IC-07) |
| `.sql` générés intouchés | Aucun ; migrations `0128` à `0130` (une par lot, `interfaces.md` E1 ; `0123` à `0125` pris par la mission C), SQLSTATE `CL086` à `CL092` (`CL078` à `CL081` pris par C) ; mappage dans `interfaces.md` §0 |
| Contrat stable | Ajouts rétrocompatibles et retraits listés au porteur (`contracts/operations.md`) avant tout code, ADR-307 pour les retraits |
| Cinq langues, `ProblemCode` fr et en | Tests existants (`i18n-translations`, `satisfies` de `language.ts`) |

**Écarts à la lettre de la SPEC 2.0, acceptés et consignés** (rédigés au plan dans `docs/DECISIONS_ADR.md` et
`docs/POINTS_OUVERTS.md`) :

| ADR | OP | Écart | Test qui échoue si la limite s'élargit |
|---|---|---|---|
| ADR-358 | OP-N331 | Portée `EVENT` de `SUPERVISOR`/`CASHIER` imposée par l'API ; la contrainte `role_assignment_role_scope` accepte encore `ORGANIZER` | pgTAP `tests_role_scope_bound.sql` : aucune ligne active `ORGANIZER` pour ces rôles après migration, liste des portées figée ; Jest : `grantRole` portée `ORGANIZER` → `422` |
| ADR-359 | OP-N332 | Compte de service `cashless-staff-admin` élargi (désactiver, réactiver, poser le PIN), borné par permissions fines au personnel | `staff-accounts.spec.ts` : liste fermée des chemins et méthodes ; essai réel du royaume : refus sur un compte hors groupe du personnel |
| ADR-360 | OP-N333 | PIN des caissiers et superviseurs = mot de passe du royaume `cashless-terminal`, vérifié par l'API en échange direct (ROPC) | `terminal-realm.spec.ts` : clients `cashless-terminal-session` et `cashless-terminal-approval` seuls à avoir le *direct grant*, aucune autre méthode de connexion ; essais comptés en base avant l'appel |
| ADR-361 | OP-N334 | Jeton du caissier non lié au certificat (RFC 8705) : liaison `jti` ↔ terminal tenue en base (`staff_session`), vérifiée par l'API et la passerelle | Jest : jeton présenté par un autre terminal → `401` ; passerelle : idem sur `edge_staff_session` |
| — | OP-N336 | Valideur sur terminal : `SUPERVISOR` seul (SPEC §3.4 admet aussi l'`ORGANIZER_ADMIN`) ; écart de forme, sans affaiblissement | Jest : `createApprovalToken` pour un `ORGANIZER_ADMIN` → `403` |
| ADR-362 | OP-N335 | Jeton d'approbation signé par Keycloak sans claims `act`/`act_hash` : la liaison à l'action est en base (`approval_token_grant`) | Jest : jeton sans ligne de liaison, d'une autre action ou d'un autre corps → `403 APPROVAL_INVALID` |

**Re-vérification après conception** : aucune violation nouvelle ; les deux réductions de droits (FR-001 à FR-003) sont
des renforcements, faits puis consignés (ADR-363 à la livraison, citant ADR-280, ADR-284, ADR-291).

## Architecture

```mermaid
flowchart LR
  subgraph BO[Back-office]
    U[Écran Utilisateurs<br/>liste, fiche, actions]
  end
  subgraph API[API centrale]
    R[role-rules.ts<br/>qui gère qui]
    S[users / vendors / staff-session]
    A[approval/onsite]
  end
  subgraph KC[Keycloak]
    K1[royaume cashless<br/>back-office]
    K2[royaume cashless-terminal<br/>PIN]
  end
  DB[(PostgreSQL<br/>compteurs, sessions,<br/>liaisons, audit)]
  VP[processus vendor-pin]
  GW[Passerelle]
  T[Terminal]
  U -->|manageable par personne| S
  S --> R
  S --> DB
  S -->|créer, désactiver| K1
  S -->|PIN, direct grant| K2
  S -->|PIN vendeur| VP
  T -->|createStaffSession, createApprovalToken| S
  T -->|X-Staff-Authorization| GW
  DB -. réplication sessions .-> GW
  A --> DB
```

Session du caissier (flux le plus risqué) :

```mermaid
sequenceDiagram
  participant T as Terminal (guichet)
  participant API
  participant DB as PostgreSQL
  participant KC as Keycloak cashless-terminal
  T->>API: createStaffSession(identifiant, PIN) [terminal authentifié]
  API->>DB: begin_staff_pin_check(personne, terminal) : compte l'essai, refuse si bloqué
  API->>KC: direct grant (client cashless-terminal-session, PIN)
  KC-->>API: jeton (jti, sub, exp)
  API->>DB: finish_staff_pin_check(succès) + staff_session(jti, personne, terminal, fin ≤ 12 h)
  API-->>T: jeton (X-Staff-Authorization), fin de session
  Note over API,DB: échec : l'essai reste compté ; au 5e, blocage 15 min (caissier)
```

## Structure du projet

### Documentation (cette mission)

```
kitty-specs/personnel-droits-01M9R1ES/
├── spec.md
├── plan.md              # ce fichier
├── research.md          # décisions R-01 à R-10, compléments du planificateur
├── interfaces.md        # FAIT FOI entre lots : noms, signatures, SQLSTATE, messages, fichiers communs
├── data-model.md        # tables, contraintes, transitions
├── quickstart.md        # parcours de vérification
├── contracts/
│   ├── openapi-additions.yaml # fragment OpenAPI des ajouts et modifications
│   └── operations.md    # résumé lisible, validé par le porteur le 13/12/2026
├── decisions/           # DM du specify et du plan
└── tasks/               # /spec-kitty.tasks
```

### Code source (racine du dépôt)

```
packages/ledger-sql/
├── migrations/0128_staff_rights.sql         # règles, retrait hors règle, parent_id, descendance (WP02)
├── migrations/0129_staff_login.sql          # codes, compteurs, miroirs, staff_session, approval_token_grant (WP03)
├── migrations/0130_edge_staff_session.sql   # réplication de staff_session vers la passerelle (WP11)
├── post-roles.sql                           # GRANT EXECUTE nommés, REVOKE d'écriture des nouvelles tables
└── tests/tests_staff_*.sql, tests_role_scope_bound.sql
packages/contracts/openapi.yaml              # contracts/operations.md
apps/api/src/
├── identity/users/role-rules.ts             # table unique « qui gère qui », descendance, manageable
├── identity/users/users.{controller,service}.ts   # liste, fiche, réactivation, renvoi, désactivation multi-gestionnaires
├── identity/staff-accounts/identity-accounts.ts   # désactiver, réactiver, poser le PIN (royaume terminal)
├── identity/staff-session/                  # activateCashier, createStaffSession, unlockCashier (interfaces.md)
├── common/pin-rules.ts                      # assertStrongPin, drawPin
├── approval/issue/                          # createApprovalToken, liaison approval_token_grant
├── identity/cashier-access/                 # envoi SMS/e-mail selon cashier_access_method
├── vendors/                                 # activateVendor, changeVendorPin, unlockVendor, PIN tiré par le serveur
├── approval/onsite/                         # createApprovalToken, vérification par liaison en base
├── organization/tenant/                     # createMerchant : ORGANIZER_ADMIN seul, parent_id
└── configuration/settings-catalog.ts        # vendor_pin_mode, cashier_access_method, staff_session_max_minutes
apps/gateway/src/staff/                      # liaison terminal (edge_staff_session)
apps/back-office/src/features/staff/         # liste, fiche, actions selon manageable ; role-scope.ts retiré
apps/back-office/src/features/cashier-access/# ORG-12 complet
apps/back-office/src/lib/nav/screen-map.json # ORG-12 servi
tools/keycloak/realm-cashless-terminal.json  # royaume dédié, brute force, permissions fines du compte de service
tools/demo-data/                             # semis : caissier à activer, vendeur SELF_CHOSEN, attribution hors règle témoin
```

**Choix de structure** : aucun module nouveau hors de `identity/staff-session/` et `approval/issue/` ; tout le reste étend les fichiers existants.
`interfaces.md` fait foi entre les lots sur les noms et la répartition des fichiers communs ; un écart entre ce plan et
`interfaces.md` se signale, il ne se tranche pas en silence.

## Implementation Concern Map

### IC-01 — Règle « qui gère qui » et descendance

- **Purpose** : une seule source de vérité des droits de gestion, servie au back-office, sans oracle.
- **Relevant requirements** : FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, C-006.
- **Affected surfaces** : `apps/api/src/identity/users/role-rules.ts`, `users.service.ts`, `scope-resolver.ts`,
  `vendors/vendors.controller.ts` (`VENDOR_ADMINS`), `organization/tenant/tenant.controller.ts` (`MERCHANT_WRITERS`),
  contrat (`x-roles` de `createMerchant`, `createVendor`, `grantRole`).
- **Sequencing/depends-on** : IC-02 (parent_id) pour la descendance des commerçants.
- **Risks** : la descendance d'un `OPERATOR_ADMIN` sur 2 000 personnes (NFR-004) : une requête SQL unique avec index ;
  oracle par le temps : la fiche hors descendance passe par la même requête qu'un identifiant inconnu.

### IC-02 — Migrations de règles et nettoyage

- **Purpose** : rendre la base cohérente avec la règle : réactivation, exclusion, fin à `CLOSED`, `parent_id`, retrait
  hors règle audité.
- **Relevant requirements** : FR-007, FR-008, cas limites, SC-002.
- **Affected surfaces** : `0128_staff_rights.sql`, `app_user_guard`, `role_assignment_guard`, `post-roles.sql`, pgTAP,
  semis de démo (témoins hors règle).
- **Sequencing/depends-on** : aucune ; premier lot.
- **Risks** : retrait pendant un événement `LIVE` (perte d'accès immédiate, voulue) ; la migration ne doit pas toucher
  une attribution conforme (témoin) ; `audit_log` à chaîne : insertion dans l'ordre, une ligne par retrait, auteur
  absent (`actor_id = NULL`, comme une commande d'exploitation), `origin = 'MIGRATION_0128'`, action `ROLE_REVOKED_BY_RULE`.

### IC-03 — Gestion du compte : désactiver, réactiver, renvoyer l'accès

- **Purpose** : actions de « Gérer » sur le compte entier, y compris la règle multi-gestionnaires.
- **Relevant requirements** : FR-007, FR-009, FR-017, NFR-003.
- **Affected surfaces** : `users.controller.ts` (`enableUser` ; renvoi d'accès par `resendCashierAccess` et l'invitation existante), `identity-accounts.ts` (Keycloak :
  désactiver et réactiver dans les deux royaumes), `recent-auth.guard.ts` sur toutes les écritures du personnel,
  test de borne de la consignation 14f (`apps/api/test/integration/invariants-cloture/`, à mettre à jour).
- **Sequencing/depends-on** : IC-01, IC-02, IC-05 (royaume) pour la désactivation côté terminal.
- **Risks** : désactivation en base réussie mais Keycloak en échec : la base fait foi (relue à chaque requête), Keycloak
  est rattrapé par un réessai idempotent et une alerte ; jamais l'inverse.

### IC-04 — PIN et codes d'activation

- **Purpose** : règles du PIN, codes d'activation à usage unique et compteurs en base, pour caissiers et vendeurs.
- **Relevant requirements** : FR-009, FR-010, FR-011, FR-012, NFR-002, NFR-005.
- **Affected surfaces** : `common/pin-rules.ts` (liste de refus ≥ 20), `cashier-code.ts` (réutilisé et
  généralisé aux vendeurs), `vendor_activation_code`, `vendors.service.ts`, processus `vendor-pin`, `@Idempotent({ transient })`
  sur toute réponse qui porte un code ou un PIN, réglage `vendor_pin_mode`.
- **Sequencing/depends-on** : IC-02 (tables) ; IC-05 pour le PIN caissier.
- **Risks** : comparaison à temps constant (`timingSafeEqual` sur l'empreinte recalculée), recherche par `user_id`
  jamais par empreinte ; essai compté **avant** la comparaison, dans une transaction à verrou de ligne.

### IC-05 — Royaume terminal, session du caissier

- **Purpose** : vérifier le PIN chez Keycloak, ouvrir une session liée au terminal, bloquer et débloquer.
- **Relevant requirements** : FR-013, FR-014, C-004, NFR-003, NFR-005.
- **Affected surfaces** : `tools/keycloak/realm-cashless-terminal.json`, `identity/staff-session/`, `staff-token.decorator.ts`
  et `authentication.guard.ts` (liaison `staff_session`), `apps/gateway/src/staff/staff-token.guard.ts` et la réplication
  (`edge_staff_session`, `0063_edge_replication.sql`), `external-services/services.ts` (`identity.keycloak-terminal`).
- **Sequencing/depends-on** : IC-04.
- **Risks** : brute force : compteur en base (5, puis 15 min) **et** protection de Keycloak (seconde couche, seuil plus
  haut pour ne jamais bloquer avant la base) ; passerelle hors ligne : session acceptée jusqu'à sa fin répliquée
  (SPEC §3.3), retrait propagé à la réplication suivante.

### IC-06 — Jeton d'approbation et déblocages sur le terminal

- **Purpose** : `createApprovalToken` et l'usage du jeton pour `unlockVendor` et `unlockCashier` sur place.
- **Relevant requirements** : FR-014, FR-015.
- **Affected surfaces** : `approval/onsite/onsite-approval.ts`, `act-hash.ts`, `oidc-verifier.ts` (`verifyApproval`
  sans claims `act` : lecture de `approval_token_grant`), `approval_token_use` (inchangé).
- **Sequencing/depends-on** : IC-05.
- **Risks** : les opérations qui utilisent déjà le jeton (`releaseMedia`, `closeCashSession`, achat « Autre ») passent au
  nouveau mode **sans période où les deux sont acceptés** ; test de non-régression sur chacune.

### IC-07 — Aucun faux en production, secrets, isolement

- **Purpose** : refus de démarrage des faux, 0 secret journalisé, balayages d'isolement à jour.
- **Relevant requirements** : C-004, NFR-002, NFR-001, SC-005.
- **Affected surfaces** : `production-guard.spec.ts`, `external-services/`, `x-roles-cases/people.cases.ts`,
  `backoffice-isolation-cases/registry.ts`, `MISSION_11B_OPERATIONS` (consigne seule : ajouter les opérations), test de
  parcours journalisé (recherche des codes et PIN semés dans les journaux, l'audit et `idempotency_record`).
- **Sequencing/depends-on** : après IC-03 à IC-06.
- **Risks** : listes d'exclusion des balayages tenues à la main (ligne de `CLAUDE.md`).

### IC-08 — Back-office « Utilisateurs » et ORG-12

- **Purpose** : écrans de chaque niveau, actions selon `manageable`, ORG-12 servi.
- **Relevant requirements** : FR-016, FR-018, NFR-006, SC-004.
- **Affected surfaces** : `apps/back-office/src/features/staff/` (liste, fiche, dialogues), `role-scope.ts` (retiré),
  `cashier-access/`, `screen-map.json` (ORG-12 servi ; `nav-model.test.ts` lignes 289 et 376 à mettre à jour),
  `staff-coherence.test.tsx`, messages en cinq langues.
- **Sequencing/depends-on** : contrat d'IC-01 à IC-04 (le back-office suit le contrat, pas le code).
- **Risks** : un bouton présent pour une action que l'API refuse : `manageable` vient de l'API, le test de cohérence le
  vérifie.

## Hors du périmètre (rappel et reports)

- `OFFLINE_LIMITS_CHANGE` et `enrollment_max_failures_per_hour` / `enrollment_alert_failures_per_hour` : hors de E
  (`DM-01M9R3AW0PA4QB2FAYBDA2VMR8`), reportés à la mission G (`PROMPTS-A-ENVOYER.md`, `PRD.md` §2.10).
- `WALLET_UNBLOCK` à deux `OPERATOR_ADMIN` et le rôle `PERSONALIZER` : déjà livrés (`0117`, `0011`).
- `DeviceConfig.cashiers` (SPEC §3.3) : ajouté au contrat ici (champ facultatif), servi par l'API ; l'app terminal est
  hors de ce dépôt.

## Complexity Tracking

| Écart | Pourquoi | Alternative plus simple écartée |
|---|---|---|
| Second royaume Keycloak | Le PIN n'est pas le mot de passe du back-office ; politique de blocage propre ; le *direct grant* n'est ouvert que là | Même royaume : le *direct grant* et un PIN de 6 chiffres affaibliraient la connexion du back-office |
| Liaisons en base (session, approbation) | Seul moyen de lier au terminal et à l'action quand l'API obtient le jeton (ADR-361, ADR-362) | SPI Java dans Keycloak ou mTLS terminal → Keycloak : écartés par le porteur |
