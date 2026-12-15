---
work_package_id: WP06
title: Royaume Keycloak des terminaux
dependencies: []
requirement_refs:
- FR-010
- FR-013
- FR-015
- NFR-005
- C-004
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-personnel-droits-01M9R1ES
base_commit: 061c692510cc3fb99f11c90fe0b8ec324e4a24ca
created_at: '2026-12-13T20:55:44.940498+00:00'
subtasks: [T031, T032, T033, T034]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-13T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tools/keycloak/realm-cashless-terminal.json
create_intent: [tools/keycloak/realm-cashless-terminal.json, tools/keycloak/verifier-pin.sh, apps/api/src/identity/staff-accounts/terminal-identity.ts, apps/api/src/identity/staff-accounts/terminal-identity.module.ts, apps/api/test/unit/identity/terminal-admin-bounds.spec.ts, apps/api/test/unit/identity/terminal-realm.spec.ts, apps/api/test/unit/config-terminal.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [tools/keycloak/realm-cashless-terminal.json, tools/keycloak/verifier-pin.sh, tools/keycloak/docker-compose.yml, tools/keycloak/.env.example, tools/keycloak/README.md, apps/api/src/identity/staff-accounts/terminal-identity.ts, apps/api/src/identity/staff-accounts/terminal-identity.module.ts, apps/api/src/config/config.ts, apps/api/src/external-services/services.ts, apps/api/src/processes/bootstrap.ts, apps/api/test/unit/identity/terminal-admin-bounds.spec.ts, apps/api/test/unit/identity/terminal-realm.spec.ts, apps/api/test/unit/config-terminal.spec.ts, apps/api/test/unit/production-guard.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP06 : Royaume Keycloak des terminaux

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-E/fiche-implementation.md` (ne la recopie pas), ce prompt, puis
seulement :

- `<M>/interfaces.md` §0 (E4, E6, E8), §5 (liste fermée des actions Keycloak), §6 (variables, **tableau complet**) ;
  `<M>/research.md` R-01, R-02, R-12, R-13, R-14, R-15, R-16 ; `<M>/data-model.md` §1.2 (miroir) ;
- code existant : `apps/api/src/identity/staff-accounts/identity-accounts.ts` (**le modèle** : interface, faux
  `isFake`, client axios borné, `createIdentityAccounts`), `apps/api/src/config/config.ts` (`IdentityAdminSettings` l.239,
  `identityAdminSettings` l.1469, `externalMode` l.1249, `httpsUrl`, `optionalSecret`, `hmacKey` l.426),
  `apps/api/src/kms/production-guard.ts`, `processes/bootstrap.ts` l.88, `external-services/services.ts` ;
- Keycloak : `tools/keycloak/realm-cashless.json` (client `cashless-staff-admin` : forme d'un client de service,
  secrets `${…}`), `docker-compose.yml`, `.env.example`, `verifier-auth-time.sh` (modèle d'un script de vérification) ;
- tests modèles : `test/unit/identity/staff-accounts.spec.ts` (borne des appels), `test/unit/production-guard.spec.ts`
  l.225-258 (faux refusé).

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E12** : `terminal-identity.ts` et `terminal-identity.module.ts` dans `apps/api/src/identity/staff-accounts/`, comme
  ci-dessous ; WP05, WP07, WP08 et WP10 importent ce module. **E13** : pas de variable `staff_session_max_minutes`.
- **E14** : les variables de l'émetteur côté passerelle sont à WP11 (`apps/gateway`), pas ici.

## Objective

Le royaume `cashless-terminal` (PIN = mot de passe de 6 chiffres, force brute en seconde couche, trois clients), l'interface
`TerminalIdentity` avec sa réalisation Keycloak et son faux, les variables de configuration du §6 et le refus de démarrer
en production avec un faux ou un secret faible. Rien de la logique des routes : WP07, WP08, WP10 consomment ce lot.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Aucune dépendance (parallèle de WP01 et WP02).
- `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission personnel-droits-01M9R1ES`.
- **Jamais le Keycloak partagé du porteur** (`exports/keycloak`, port 8180) ni l'API partagée ; aucun `pkill`. Pour importer
  le royaume, lance **ton propre conteneur** (nom et port distincts, ex. `cashless-keycloak-ewp06` sur `127.0.0.1:8190`,
  `docker run` avec l'image et la version de `docker-compose.yml`), et arrête-le par son nom à la fin.

## Périmètre et arbitrages

- `config.ts` est à toi seul : tu y portes **toutes** les variables du §6, y compris celles que d'autres lots lisent
  (`VENDOR_CODE_HMAC_KEY`, `STAFF_SESSION_RETENTION_HOURS`, `APPROVAL_GRANT_RETENTION_HOURS`, `OIDC_TERMINAL_*`).
  Les nouveaux champs de `AppConfig` sont **facultatifs** ou ont une valeur dans le helper de test, pour ne pas casser les
  configurations construites à la main (modèle : `identityAdmin?`, `whatsapp?`).
- §6 fait foi : `TERMINAL_IDENTITY_MODE` absente en production est **refusée** (l'existant `externalMode` rend `real`) ;
  garde la règle du §6 et signale l'écart de convention dans la note du lot.
- Le compte de service du royaume est **`cashless-terminal-admin`**, distinct de `cashless-staff-admin` (R-14, extension
  d'ADR-359) : secret propre, liste fermée du §5. Le client `cashless-staff-admin` du royaume `cashless` est élargi par
  WP05, pas ici.
- `TerminalIdentity` vit dans `terminal-identity.ts` ; le module `terminal-identity.module.ts` (à créer) fournit et exporte
  le jeton d'injection `TERMINAL_IDENTITY` : WP05, WP07, WP08 et WP10 l'importent, aucun ne modifie ce fichier.

## Subtask T031 : royaume `realm-cashless-terminal.json`

- `tools/keycloak/realm-cashless-terminal.json`, importé à côté de `realm-cashless.json` (`docker-compose.yml` : second
  volume, nouvelles variables `${…}` dans `environment`, `.env.example` complété ; **aucun secret dans le fichier**).
- Contenu (R-12, valeurs à valider par essai) : `passwordPolicy` `length(6) and maxLength(6) and digits(6) and
  regexPattern(^[0-9]{6}$) and notUsername` ; force brute `permanentLockout: false`, `failureFactor: 10`,
  `waitIncrementSeconds: 900`, `maxFailureWaitSeconds: 900`, `maxDeltaTimeSeconds: 43200` (jamais sous le seuil de la base :
  la base bloque à 5 **avant** Keycloak, R-02) ; `registrationAllowed: false` ; aucun e-mail ni nom dans les jetons.
- Trois clients confidentiels (R-13), `standardFlowEnabled: false` partout, `directAccessGrantsEnabled` sur les deux premiers
  seuls : `cashless-terminal-session` (jeton d'accès **12 h**, audience `cashless-api`), `cashless-terminal-approval`
  (**5 min**, audience `cashless-approval`), `cashless-terminal-admin` (compte de service, `manage-users` borné au groupe
  `staff` si les permissions fines v2 de Keycloak 26.8.2 le permettent ; sinon rôle étroit et liste fermée côté API, dis
  lequel dans la note). Groupe `staff`. Mappeurs d'audience par client.
- `tools/keycloak/verifier-pin.sh` (modèle `verifier-auth-time.sh`, mêmes garde-fous, aucun jeton affiché) : PIN juste →
  jeton ; PIN de 5 chiffres refusé à la pose ; client du royaume `cashless` incapable d'y obtenir un jeton ; durées
  12 h et 5 min lues dans les jetons ; code ≠ 0 sinon. `README.md` : une section « Royaume des terminaux ».

## Subtask T032 : `TerminalIdentity`

- Interface (interfaces.md §5) : `createMirror`, `setEnabled`, `setPin`, `clearPin`, `clearBruteForce`,
  `passwordGrant(client, username, pin)`, plus `readonly isFake`. Erreur typée `TerminalIdentityError` (`REJECTED`,
  `UNAVAILABLE`) sans le PIN ni le secret dans le message.
- `KeycloakTerminalIdentity` : appels exacts, jeton du compte de service par `client_credentials` gardé jusqu'à 30 s de sa
  fin, **aucune redirection suivie**, réponse bornée à 64 Kio, aucun nouvel essai sur une écriture, délai
  `IDENTITY_ADMIN_HTTP_TIMEOUT_MS`-like. Jamais de PIN, de secret ni de jeton dans un journal ou une erreur. `setPin` pose un
  mot de passe **non temporaire**. Service externe `identity.keycloak-terminal` à ajouter à `services.ts` (hors liste de
  production tant que non essayé : `PRODUCTION_ENABLED_SERVICES` reste vide).
- `FakeTerminalIdentity` : en mémoire, `isFake = true`, imite le format du PIN et le comptage de force brute (modèle de
  `FakeIdentityAccounts`). `createTerminalIdentity(config)` choisit selon `TERMINAL_IDENTITY_MODE`.

## Subtask T033 : configuration et garde de production

- `config.ts` : `TERMINAL_IDENTITY_MODE`, `OIDC_TERMINAL_ISSUER`, `OIDC_TERMINAL_JWKS_URI`, `OIDC_TERMINAL_SESSION_AUDIENCE`,
  `TERMINAL_IDP_BASE`, les trois couples `TERMINAL_*_CLIENT_ID`/`_SECRET`, `VENDOR_CODE_HMAC_KEY` (même forme que
  `cashierCodeKey`, clé de test exportée), `STAFF_SESSION_RETENTION_HOURS`, `APPROVAL_GRANT_RETENTION_HOURS`. Refus de
  démarrage en production : exactement la dernière colonne du §6 (non `https`, émetteur égal à `OIDC_ISSUER`, secret de
  moins de 32 caractères ou égal à un autre secret du processus, deux secrets identiques entre eux, rétentions trop
  courtes). Secrets enveloppés (`Secret`), jamais affichés.
- `bootstrap.ts` : `assertNoFakeInProduction` gagne la ligne « l’identité du terminal du personnel » (modèle l.88).

## Subtask T034 : tests

- `terminal-admin-bounds.spec.ts` : toute requête hors de la liste fermée du §5 (méthode, chemin) échoue ; seules les six
  actions passent ; aucune redirection ; PIN et secret absents des journaux et erreurs.
- `terminal-realm.spec.ts` : lit le JSON : politique du PIN, trois clients, durées 12 h et 5 min, direct grant sur deux clients
  seulement, aucun `secret` en clair, `registrationAllowed` faux.
- `config-terminal.spec.ts` : une assertion de refus par variable du §6 (production), acceptation hors production.
- `production-guard.spec.ts` : `FakeTerminalIdentity` refusé en production (modèle l.225), `fake` posé refusé.

## Points de sécurité du lot

- Écarts acceptés : ADR-359 étendu (compte de service du royaume des terminaux, R-14), ADR-360 (PIN chez Keycloak, E4 : le
  PIN du valideur transite par l'API, qui ne le garde ni ne le journalise). Test de borne : `terminal-admin-bounds.spec.ts`.
- Ce compte peut poser un PIN connu de l'API sur un caissier ou un superviseur : à faire relire par une personne
  (`terminal-identity.ts`, `realm-cashless-terminal.json`, `config.ts` des secrets).

## Tests ciblés à lancer

Depuis `apps/api` (base du lot) : `npx jest test/unit/identity test/unit/config-terminal.spec.ts test/unit/config.spec.ts
test/unit/production-guard.spec.ts test/unit/architecture.spec.ts --runInBand --forceExit` ; typecheck et eslint (code de
sortie lu). Puis, sur **ton** conteneur Keycloak : `bash tools/keycloak/verifier-pin.sh`.

## Ce que le relecteur doit tenter de casser

- Un faux démarrant en production ; un secret de moins de 32 caractères, égal à un autre, ou un émetteur égal à celui du
  royaume `cashless` accepté ; un client du royaume `cashless` qui obtient un jeton du royaume des terminaux.
- Un PIN de 5 ou 7 chiffres, `abcdef` ou égal à l'identifiant accepté par le royaume ; un client en flux navigateur ; un
  jeton de session de plus de 12 h ou d'approbation de plus de 5 min ; un PIN dans un journal ou une erreur.
- Une action Keycloak hors liste (suppression d'un compte, lecture de mot de passe, changement de rôle) qui passe.

## Definition of Done

- Tests ci-dessus verts ; `verifier-pin.sh` vert sur ton conteneur, arrêté ensuite ; mutations vérifiées (retire une
  garde de production, une borne de liste fermée ; l'échec est constaté, `cmp`).
- Retouche hors carte à nommer : `apps/api/test/unit/architecture.spec.ts` (liste des importateurs d'`axios`, l.776, si
  `terminal-identity.ts` l'importe).
- Commit, `mark-status T031 … T034`, `align-lane`, `move-task --to for_review`.
