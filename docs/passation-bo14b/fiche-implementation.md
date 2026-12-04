# Fiche commune — implémentation et relecture des lots (back-office, second lot, mission 14b)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `back-office-ecritures-01M90MS5` (`<M>` = `<R>/kitty-specs/back-office-ecritures-01M90MS5`),
  `<A>` = `apps/back-office`.
- **Branche** : planification et fusion sur `feat/back-office-ecritures` (PR vers `main` à la fin).
- La mission étend le back-office du premier lot (mission 14) : le code existant est la base, on l'étend.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-ecritures-01M90MS5
   ```
   Pour une relecture : `… action review WPxx …`. Le prompt affiché est la source du lot. Lis aussi
   `<M>/interfaces.md` (fait foi sur les noms, signatures et la répartition des fichiers). **Prends le lot (claim)
   avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/back-office-ecritures-01M90MS5-lane-x`).
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave. Aucun
   `git checkout`/`switch`/`stash` dans le checkout principal.
3. Si ta lane dépend d'autres lanes : `bash <R>/docs/passation-bo14b/scripts/merge-deps.sh <lettre>` (depuis `<R>`).
4. **Dépendances npm** : seul WP01 ajoute `pg` et `@types/pg` 8.23.1. Dans une lane : `npm ci --prefer-offline
   --no-audit --no-fund` à la racine de la lane (une fois). Toute autre dépendance se signale (C-002).

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Sessions en base PostgreSQL chiffrées, 12 h | — |
| WP02 | Plafond 20 par adresse, réauthentification (`auth_time`) | WP01 |
| WP03 | CSP stricte à nonce | — |
| WP04 | Relais (51 opérations, garde de réauthentification), `useWrite`, `WriteDialog` | WP01, WP02 |
| WP05 à WP11 | Décision, terminaux, bracelets, identification, configuration, PSP, relevé | WP04 |
| WP12 | Menus, parcours Playwright, passation | WP03, WP05 à WP11 |
| WP13 | ADR-317, levée d'ADR-310 et ADR-312 (docs) | WP01 à WP04 |

Les écrans (WP05 à WP11) se testent avec le relais simulé (`jest.mock('@/lib/api/bff-client')`) et `useWrite` réel.

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **Aucun faux en production (règle 2)** : magasin de sessions en mémoire, clé de démo, absence de clé ou d'URL de
  base → démarrage refusé en production, avec un test. Les tests simulent par `jest.mock`, jamais par un interrupteur
  lisible en production.
- **NFR-001** : aucun jeton (accès, rafraîchissement, identité) ne sort du serveur : ni HTML, ni JSON, ni cookie
  lisible, ni stockage du navigateur, ni journal, ni `postMessage`. En base, jetons chiffrés, identifiant haché.
- **NFR-002** : le back-office n'accorde aucun droit. Masquer selon `x-roles` est du confort ; l'API juge.
- **NFR-003** : toute écriture relayée exige une authentification de moins de 5 min (`401 REAUTH_REQUIRED` sinon,
  sans appel à l'API). Jamais d'acceptation quand `auth_time` manque.
- **Écritures** : uniquement par `useWrite` + `WriteDialog` (interfaces §4) ; clé d'idempotence créée à l'ouverture,
  gardée pour les nouveaux essais et après réauthentification.
- **C-001** : contrat `packages/contracts/openapi.yaml` **inchangé**. Une route manquante se signale.
- **Données personnelles** (identification, téléphone) : jamais dans une URL, un journal, la console, ni un stockage
  du navigateur.
- **Base `cashless_bo`** : aucune migration ne nomme de rôle (droits dans `db/grants.sql`) ; le rôle de l'application
  n'a aucun droit sur les bases du grand livre.
- **Fichiers** : seulement les `owned_files` du lot (interfaces §6), plus une retouche hors carte justifiée en une
  ligne dans la note. Lignes de 100 caractères au plus. Pas de `any` sans commentaire.
- **Langues** : tout texte affiché passe par `useT`/`useCommonT` ; chaque clé existe en `fr` et en `en`.
- **Fichiers temporaires** : dans le scratchpad de ta session, jamais dans le dépôt.
- **Ne touche jamais** à l'API partagée du porteur (ngrok, `exports/cashless-api-main`, base `cashless-api-db-1`) ni à
  Keycloak permanent (`exports/keycloak` : jamais `docker compose down`). Aucun `pkill`. Aucun serveur laissé en
  marche à la fin du lot (arrêt par PID).

## Base des sessions en local (WP01, WP02, WP12)

- Serveur PostgreSQL du dépôt : `127.0.0.1:5433`, superutilisateur `postgres` sans mot de passe.
- Chaque lane qui teste le magasin PostgreSQL prend **sa propre base** : `cashless_bo_test_<lettre de la lane>`
  (`BO_SESSION_TEST_DATABASE_URL`). Jamais `cashless_test` ni `cashless_dev`.
- Contrôle `env | grep DATABASE_URL` avant tout script.

## Tests (mode accéléré)

- Par lot : seulement les tests du lot, `cd <lane>/apps/back-office && npx jest <chemins> --runInBand`. Jamais en
  tâche de fond. Jamais la batterie de l'API.
- Chaque contrôle de sécurité ajouté a une **mutation vérifiée** : retire le contrôle, constate l'échec du test,
  rétablis, `git status --short` propre.

## Fin d'implémentation

1. Depuis la lane : `npx eslint <tes fichiers>`, `npx prettier --check <tes fichiers>`,
   `npm run typecheck -w @cashless/back-office` (**lis le code de sortie**, ne filtre pas par `| tail`).
2. `git add <tes fichiers>` puis `git commit -m "feat(WPxx): …"`, message terminé par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission back-office-ecritures-01M90MS5`.
4. Depuis `<R>` : `bash docs/passation-bo14b/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde
   `kitty-specs` bloque : pas de `--force`, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission back-office-ecritures-01M90MS5
   --note "…"` (retouches hors carte, écarts, mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; retouches hors carte ; écarts (renforcent ou
   affaiblissent la sécurité) ; points soumis au porteur ; fichiers à faire relire par une personne ; preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** ce que la section « Ce que le relecteur doit casser » du prompt liste, plus : un jeton visible
  du navigateur ; une écriture acceptée avec une authentification ancienne ou sans clé d'idempotence ; une opération
  hors liste relayée ; un droit accordé côté écran ; un texte absent en anglais ; une donnée personnelle dans une URL
  ou un journal ; une migration qui nomme un rôle ; un démarrage en production accepté avec un faux.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Analyse (04/12/2026, `analysis-report.md`, verdict « prêt »)** :
  - I1/C1 (WP08) : la révocation d'une identification crée une demande à deux (`KYC_REVOCATION`, `202`) ; aucune
    route ne liste les identifications (révocation depuis l'identification créée dans la session ou un identifiant
    saisi). Suivre le contrat.
  - F1 (WP02) : `reauth/done` lit `x-nonce` (middleware de WP03) ; sans nonce, le script n'est permis que hors
    production ; l'intégration est prouvée par WP12.
  - U1 (WP01) : la base de test des sessions en CI suppose un rôle propriétaire dans l'étape Jest de
    `ledger-tests.yml` ; si impossible, laisser les tests pg sautés et le signaler.
  - U2 (WP05) : `requested_by` comparé à `StaffProfile.user_id`, à confirmer ; l'API reste seule juge.
  - A1 (WP12) : réauthentification après 5 min prouvée en reculant `auth_time` dans la base locale de test, jamais par
    un réglage lisible en production.
- **WP03 (approuvé, 04/12/2026, `b8b2bbbc`)** : CSP posée par `src/middleware.ts` sur toutes les routes sauf
  `_next/static`, `_next/image`, `favicon.ico` ; `x-nonce` disponible pour `reauth/done` (WP02). Retouche hors carte :
  `test/ui/shell/middleware.test.ts` (matcher). **À vérifier par WP12 en navigateur (Playwright)** : aucune erreur CSP
  dans la console (scripts d'amorçage de Next porteurs du nonce) ; aucune redirection de langue sur `/_next/…`
  (`/_next/data`, `webpack-hmr` en développement). À faire relire par une personne : `src/middleware.ts`,
  `src/server/security/csp.ts`.
- **WP01 (approuvé, 04/12/2026, `56cf8d25`)** : magasin asynchrone (`await getSessionStore()…` partout) ;
  `src/server/session/alive.ts` porte `isSessionAlive` ; `pool.ts` ; base de test par lane
  `BO_SESSION_TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5433/cashless_bo_test_<lettre>` (créer par `createdb`,
  le test pg crée le rôle `cashless_bo_app`) ; `db:create` lit `BO_SESSION_DATABASE_ADMIN_URL` (développement
  seulement). Jest pose `BO_SESSION_STORE=memory` (`test/setup-env.cjs`). À faire relire : `crypto.ts`, `pg-store.ts`,
  `pool.ts`, `config.ts`, `db/grants.sql`.
- **WP02 (approuvé, 04/12/2026, `39496d37`)** : `PendingLoginStore` asynchrone (verrou consultatif, 20 par adresse,
  global 10 000) ; cookie `__Host-bo_login` = `state` (clé de `take`, divergence acceptée) ; `reauth/done` émet son
  script seulement avec un nonce valide en production. À faire relire : `pending-login.ts`, `client-ip.ts`,
  `reauth.ts`, `app/auth/callback/**`, `app/auth/reauth/**`.
- **Décision du porteur (04/12/2026, règle 1, adresse du client)** : `x-real-ip` est forgeable sans proxy de tête.
  **En production, démarrage refusé si `BO_TRUSTED_PROXY_HOPS` vaut 0** : le back-office se déploie derrière un proxy
  ou un équilibreur qui pose `X-Forwarded-For` ; `x-real-ip` n'est cru qu'hors production. Codé par **WP04**
  (retouche hors carte de `src/server/config.ts`, `test/server/config/**`, et `client-ip.ts` si besoin), avec test et
  mutation. Consigné par WP13 (ADR-317).
- **WP04 (approuvé, 04/12/2026, `d0c92789`)** : écritures par `useWrite(run, { onSuccess })` — **appeler `onDone`
  par `onSuccess`** (sinon un envoi relancé après réauthentification perd son résultat) ; `WriteDialog`,
  `ReauthPrompt`, `newIdempotencyKey` dans `src/lib/api/use-write.ts` ; une écriture sans corps métier envoie `{}`
  (le relais exige un objet JSON), sauf `recoverMedia` (aucun corps) ; CSV par `bffPost(op, params, undefined,
  { csv, idempotencyKey })`. Libellés `nav.media`, `nav.config`, `nav.psp` et `write.*` déjà dans
  `src/i18n/common.*.json`. Piège Jest : écrire `npx jest <chemins> --selectProjects ui` (chemins AVANT
  `--selectProjects`). Production : `BO_TRUSTED_PROXY_HOPS` ≥ 1 obligatoire, `x-real-ip` jamais cru. Réserve
  (non bloquante, antérieure) : `readJsonBody` lit un corps sans `Content-Length` avant de le mesurer (à durcir en
  flux, consigné par WP13).
- **WP05, WP06, WP07 (implémentés, 04/12/2026)** — conventions à reprendre par WP08 à WP11 : `WriteDialog` n'a pas de
  `minLength` ni de compteur : une longueur minimale du contrat se contrôle dans `run` (aucun appel, erreur sous le
  champ) ; `errors.CONFLICT_STATE` et `errors.APPROVAL_INVALID` n'existent pas dans les messages communs : message
  local dans la fonctionnalité pour un 409, puis rechargement ; `key={op}` sur le dialogue pour une clé par action.
  Ces deux manques communs seront repris par l'orchestrateur à la fin (une seule retouche de `WriteDialog` et des
  messages communs), pas par les lots.
- **WP05, WP06, WP07 approuvés (04/12/2026, `256ce4e4`, `fd6c18b1`, `544455df`)**. U2 levé par l'orchestrateur :
  l'API pose `requested_by = principal.userId` (`apps/api/src/approval/approval.service.ts:100`), la même valeur que
  `StaffProfile.user_id`.
- **WP08, WP09, WP10 approuvés (04/12/2026, `bbcfa828`, `ef31c9f7`, `b74bff82`)**. WP09 retouche hors carte
  `src/lib/api/bff-client.ts` (`ConfigViolation`, `ApiFailure.violations`, vide par défaut) : à garder à la fusion
  des lanes. Formulaires à plusieurs champs (identification, brouillon PSP) : `useWrite` + `ReauthPrompt` directs,
  hors `WriteDialog`. Révocation d'identification : `202`, demande à deux (I1/C1). Manques communs à reprendre à la
  fin par l'orchestrateur : `errors.CONFLICT_STATE` ; reformatage des lignes de plus de 100 caractères (commentaires,
  JSON de messages). À faire relire par une personne : `features/kyc/kyc-form.tsx`, `features/kyc/kyc-panel.tsx`,
  `features/psp/create-psp-dialog.tsx` (`secret_ref`).
- **WP11 approuvé (04/12/2026, `8d9130a1`, `f33bdd62`)** : import CSV, lignes, rattachement (transaction XOR
  anomalie). `ORGANIZER_ADMIN` a droit à l'import et au rattachement (contrat) ; `reconciliation-export.test.tsx`
  vérifie désormais l'absence de boutons pour `SUPERVISOR`. **À reprendre par WP12** : dans `statement-lines.tsx`,
  `useCursorList('listStatementLines')` part avant le contrôle `can('listStatementLines')` (requête refusée en 403
  pour `SUPERVISOR`, rien d'affiché) : monter le composant seulement avec le droit, ou option `enabled`.
