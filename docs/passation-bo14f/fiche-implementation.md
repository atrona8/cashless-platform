# Fiche commune : implémentation et relecture des lots (back-office, mise en place, argent et écrans du prestataire, mission 14f)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`, noté `<R>`.
- **Mission** : `back-office-mise-en-place-argent-01M984P6`, notée `<M>` pour `<R>/kitty-specs/back-office-mise-en-place-argent-01M984P6`.
  `<A>` désigne `apps/back-office`, `<D>` désigne `docs/maquettes-backoffice-v2`.
- **Branche** : planification et fusion sur `feat/back-office-mise-en-place` (partie de `main` après la fusion des
  14b à 14e, PR #41 à #44). `<P>` désigne `apps/api`.
- **Nature** : partie 1, écrans de mise en place et d'argent sur les opérations **existantes** (relais étendu de 26
  opérations) ; partie 2, cinq opérations **nouvelles** de l'API réservées au prestataire (WP01 contrat, WP03 à WP05
  API) et le réglage `customer_app_mode` (WP02), avec leurs écrans (WP12). Logique d'écriture : `useWrite` (14b),
  visuels de la 14c, libellés de la 14e.
- **Décisions du porteur à respecter** (DM dans `<M>/decisions/`) : mot de passe SMTP scellé par l'anneau
  `SMTP_KEYRING`, **aucun droit KMS** au processus public (écart accepté) ; grand livre de l'app réduit à l'existant ;
  `customer_app_mode` au niveau du prestataire, `NONE` seul en production ; indicateurs approchés du tableau de bord.

Ne relis pas `CLAUDE.md`, le `README` ni la `SPECIFICATION` en entier : l'essentiel est ici. **Toute commande
`spec-kitty` se lance avec `LC_ALL=C LANG=C`.**

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-mise-en-place-argent-01M984P6
   ```
   Pour une relecture, remplace `implement` par `review`. Le prompt affiché est la source du lot. Lis aussi
   `<M>/interfaces.md` : il fait foi sur les noms, les signatures, la répartition des fichiers et les règles communes
   (§0). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane : `<R>/.worktrees/back-office-mise-en-place-argent-01M984P6-lane-x`.
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave. Aucun
   `git checkout`, `switch` ni `stash` dans le checkout principal.
3. Si ta lane dépend d'autres lanes, lance depuis `<R>` : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>`.
4. Dans la lane, lance `npm ci --prefer-offline --no-audit --no-fund` à la racine, une fois. **Aucune dépendance
   ajoutée**, sauf `nodemailer` par WP05.

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Contrat : 5 opérations, `x-roles`, base de stabilité, types générés | — |
| WP02 | API : réglage `customer_app_mode` | — |
| WP03 | API : tableau de bord et grand livre de l'app | WP01, WP02 |
| WP04 | API : compte d'envoi des e-mails (migration 0111, coffre) | WP03 |
| WP05 | API : e-mail d'essai (`nodemailer`, garde anti-SSRF) | WP04 |
| WP06 | Relais : 31 opérations | WP01 |
| WP07 | Commerçants, points de vente, catalogue | WP06 |
| WP08 | Enrôlement des terminaux, personnel | WP06 |
| WP09 | Lots de bracelets, vendeurs | WP06 |
| WP10 | Argent : anomalie, versements, relevés, caisse | WP06 |
| WP11 | Demandes, réglages du prestataire, mode de l'app | WP06 |
| WP12 | Écrans du prestataire : tableau de bord, e-mails, grand livre | WP06 |
| WP13 | Navigation, captures, consignation | WP05, WP07 à WP12 |

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : un écart qui affaiblit la sécurité (droit plus large, contrôle retiré, donnée ou secret
  plus exposé) est soumis au porteur **avant d'être codé**. Décris-le dans ton compte rendu avec le risque et les
  options, ne le code pas, et continue le reste.
- **Code existant** : on ne modifie ni `useWrite`, ni `WriteDialog`, ni `RequireOperation`, ni `ReauthPrompt` ; on les utilise
  (`interfaces.md` §0.2 de la 14e). Les écrans des missions précédentes ne changent que dans les fichiers du lot
  (`interfaces.md` §9).
- **Masquer n'est pas protéger** : on ne retire ni ne contourne aucune garde. L'API reste seule juge.
- **CSP** : aucun attribut `style`, ni en JSX ni dans les SVG. Aucune origine externe : polices et icônes sont servies
  par l'application.
- **Valeurs** : seulement les composants et jetons de la 14c (§0.7 de l'interface de la 14e). L'or est réservé à l'action attendue et au bandeau `202`.
- **Contrat** : seul WP01 le modifie, par ajouts rétrocompatibles (`interfaces.md` §1). Aucun autre appel d'API que
  ceux de `contracts/bff-operations.md`.
- **Données personnelles** : leur exposition ne change pas. Rien de plus dans une URL, un journal, la console ou le
  stockage du navigateur.
- **Fichiers** : seulement les `owned_files` du lot (`interfaces.md` §5), plus une retouche hors carte justifiée en une
  ligne dans la note. Lignes de 100 caractères au plus. Pas de `any` sans commentaire.
- **Langues** : tout texte affiché passe par `useT` ou `useCommonT`, et chaque clé existe en `fr` et en `en`. Seul
  WP13 modifie `src/i18n/common.*.json` : demande tes clés communes dans ta note.
- **Fichiers temporaires** : dans le scratchpad de ta session, jamais dans le dépôt.
- **Ne touche jamais** à l'API partagée du porteur (ngrok, `exports/cashless-api-main`, base `cashless-api-db-1`) ni
  au Keycloak permanent (`exports/keycloak`, conteneur `cashless-keycloak`, port 8180) : jamais de `docker compose
  down`, `stop` ou `restart` sur eux, et jamais de `pkill`. Aucun serveur laissé en marche à la fin du lot (arrêt par
  PID).

## Tests

- Par lot, seulement les tests du lot :
  `cd <lane>/apps/back-office && npx jest <chemins> --selectProjects ui --runInBand`. Les chemins viennent **avant**
  `--selectProjects`. Jamais en tâche de fond.
- WP13 lance en plus tout `test/ui`.
- WP06 : `npx jest test/server --selectProjects server --runInBand`.
- Les tests d'écran simulent le relais par `jest.mock('@/lib/api/bff-client')`.
- Une attente de test changée ne porte que sur l'apparence : sélecteur, classe, format. Justifie-la dans le message de
  commit. Ne retire aucun cas de comportement.

### Tests de l'API (WP02 à WP05, WP13)

- Base Docker partagée `cashless-platform-pg17` (`127.0.0.1:5433`). Si colima est arrêté : `colima start --memory 3`
  puis `docker start cashless-platform-pg17`. **Ta propre base** : `cashless_wpXX` (ex. `cashless_wp04`), créée par
  `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh` depuis la lane ; puis **toutes** les URL
  `DATABASE_URL_*` lues par `apps/api/test/support/db.ts` pointées vers elle (mot de passe `<rôle>_local`), sinon les
  tests retombent en silence sur `cashless_test` (réservée à l'orchestrateur).
- `cd <lane>/apps/api && npx jest <chemins> --runInBand` ; jamais en tâche de fond ; jamais la batterie complète.
- Dans la lane, créer `node_modules/@cashless/{api,contracts,ledger-sql}` en liens vers `../../apps/api`,
  `../../packages/contracts`, `../../packages/ledger-sql` avant `typecheck`/`jest` (sinon types du principal).
- Horloge Docker décalée de quelques dizaines de ms : ne compare jamais l'heure de Node à une date posée par la base.

## Fin d'implémentation

1. Depuis la lane :
   - `npx eslint <tes fichiers>` ;
   - `npx prettier --check <tes fichiers>` ;
   - `npm run typecheck -w @cashless/back-office` ou `-w @cashless/api` selon le lot (**lis le code de sortie**, ne
     filtre pas par `| tail`).
2. `git add <tes fichiers>`, puis `git commit -m "feat(14f-WPxx): …"`. Le message se termine par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission back-office-mise-en-place-argent-01M984P6`.
4. Depuis `<R>`, avant `move-task` : `bash docs/passation-bo14f/scripts/align-lane.sh <lettre>`. Si la garde
   `kitty-specs` bloque : pas de `--force`, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission back-office-mise-en-place-argent-01M984P6 --note "…"`.
   La note dit : retouches hors carte, écarts, icônes ajoutées, attentes de test changées.
6. Compte rendu final de 25 lignes au plus :
   - commits et fichiers ;
   - retouches hors carte ;
   - écarts, en précisant s'ils renforcent ou affaiblissent la sécurité ;
   - points soumis au porteur ;
   - fichiers à faire relire par une personne ;
   - preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** ce que liste la section « Ce que le relecteur doit casser » du prompt, plus :
  - un diff de logique dans un fichier à comportement ;
  - un attribut `style` ;
  - une couleur hors jetons ;
  - l'or employé comme décoration ;
  - un texte absent en anglais ;
  - une propriété de composant retirée ;
  - un fichier hors répartition non signalé ;
  - un test de comportement retiré ou affaibli ;
  - un appel d'API hors de `contracts/bff-operations.md` ;
  - pour l'API : un droit élargi, un secret journalisé ou rendu, une requête sans cloisonnement explicite.
- Compare l'écran aux PNG de référence cités dans le prompt, sur la structure et les composants (pas au pixel).
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Rouge attendu** : entre WP01 et WP05, la matrice `x-roles` signale « route non servie » pour les opérations du
  prestataire non encore servies (`interfaces.md` §1). Rien d'autre ne doit être rouge.
- **Secrets** : code d'enrôlement, PIN, mot de passe SMTP : jamais dans une URL, le stockage du navigateur, la
  console, un journal, le cache de requêtes (`interfaces.md` §0.5).
- **Analyse (07/12/2026, verdict « prête », `779c3a745`)** : consignes à appliquer sans modifier les lots.
  - I1 : la spec garde trois formulations contraires au contrat (SUP-09 avec montants, code d'activation de FR-004,
    mode par événement) ; **le contrat prime**, suivre le plan et `interfaces.md`.
  - I2 (WP13) : carte attendue à 20 écrans « servi » + ORG-12 et OPE-12 « partiel » avec leurs manques nommés.
  - U1 (WP10) : vérifier si `listAnomalies` filtre par identifiant ; sinon recherche paginée bornée et « introuvable »,
    noté ; aucune opération ajoutée.
  - U2 (WP11) : « Mes demandes » : filtre du contrat par demandeur s'il existe ; sinon le dire à l'écran.
- **WP02 (en relecture)** : les violations de configuration portent `rule` (pas `code`) :
  `{field: 'settings.customer_app_mode', rule: 'APP_MODE_NOT_ALLOWED_IN_PRODUCTION', …}`. WP11 lit `rule`.
  Retouche hors carte admise : `apps/api/src/organization/tenant/config-versions.service.ts` (drapeau de production).
- **WP02 approuvé (07/12/2026)**. À consigner par WP13 : à faire relire par une personne `apps/api/src/configuration/customer-app-mode.ts`
  et `apps/api/src/organization/tenant/config-versions.service.ts` (câblage du drapeau de production) ; réserve mineure :
  une valeur inconnue en production est refusée par `catalog.enum` et non par `APP_MODE_NOT_ALLOWED_IN_PRODUCTION`.
- **WP01 approuvé (07/12/2026, `fd950c67d`)**. Codes `EMAIL_SETTINGS_NOT_SET`, `SMTP_PASSWORD_MISSING`, `RECIPIENT_MISSING`,
  `SMTP_HOST_NOT_ALLOWED` dans `ProblemCode` ; `RATE_LIMITED` existait. Schémas réutilisés : `Timestamp`, `Currency`,
  `Amount`, `EventStatus`. Les cas `x-roles` sont lus par dossier (`registry.ts` inchangé). À consigner par WP13 :
  relecture humaine de `contract-baseline.json` ; rouge pré-existant de la matrice `x-roles` (`registerPersonalizedMedia`,
  `associateClaimCode` en 500, hors 14f) ; noms Dart génériques des schémas en ligne (cosmétique).
- **WP06 approuvé (07/12/2026, `97fbaf79d`)** : relais à 119 opérations ; `exportPayoutBatch` en `csv: true` comme
  `exportAccounting` ; `closeCashSession` par la voie `humanBearer` (sans corps). Lots d'écrans : avant tout, depuis
  `<R>`, `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` (fusionne les lanes a et f), puis `npm ci` et les
  liens `node_modules/@cashless/*` dans la lane. À consigner par WP13 : relecture humaine de `operations.ts`, `log.ts`,
  `test/server/bff/no-secret-body-log.test.ts`.
- **WP07 approuvé (07/12/2026, `905553353`)**. Règle commune pour les `202` : détection par `'approval_request_id' in r`
  (comme `event-settings.tsx`), sûre quand le schéma du succès n'a pas ce champ (à vérifier par lot). À consigner par
  WP13 : ORG-06 sans décompte des points de vente (lien), ORG-07 sans commission ni e-mail d'administrateur (absents
  du contrat).
- **WP08 approuvé (07/12/2026, `27a6a8291`)**. À consigner par WP13 : relecture humaine de `features/enrollment/enrollment-dialog.tsx`
  et `features/staff/role-scope.ts` ; pas de test de la reprise après réauthentification pour l'enrôlement (repose sur
  `useWrite`) ; conformité aux PNG ORG-09 à ORG-12 non vérifiée par la relecture.
- **WP09 approuvé (07/12/2026, `4c726ceff`)**. À consigner par WP13 : relecture humaine de `features/vendors/pin-dialog.tsx` ;
  pas de test dédié de la reprise du PIN après réauthentification ; conformité aux PNG ORG-13, MCH-04, MCH-05 non
  vérifiée ; clôture d'un lot (`closeMediaBatch`) hors périmètre.
- **WP10 approuvé (07/12/2026, `66d24d67a`)**. À consigner par WP13 : relecture humaine de `features/payouts/batch-request-dialog.tsx` ;
  ORG-18 sans Valider/Bloquer ni onglets À valider/À payer/Payés (opérations absentes du contrat) ; destinations de
  versement gardées en mémoire du dialogue tant qu'une erreur est affichée ; recherche d'une anomalie bornée à 500.
- **Régression de WP01 à corriger par WP05** (retouche hors carte admise) : `media-isolation`, `payment-isolation` et
  `configuration-isolation` (`apps/api/test/integration/end-to-end/`) comptent toutes les opérations du contrat et
  deviennent rouges avec les 5 opérations du prestataire ; les en exclure par `OPERATOR_CONSOLE_OPERATIONS` (liste du
  registre de `operator-console-isolation-cases/`), comme `MISSION_11B_OPERATIONS`, sans affaiblir le reste.
- **WP03 approuvé (07/12/2026, `b2ce6ae2c`)**, verdict enregistré par l'orchestrateur après réalignement de la lane
  (`align-lane.sh c` : des prompts de `kitty-specs/` venus d'une fusion bloquaient `move-task` ; aucun `--force`).
  **Avant `move-task`, lancer toujours `align-lane.sh <lettre>` et vérifier qu'il ne reste que `status.*` et
  `acceptance-matrix.json`.** À consigner par WP13 : relecture humaine de `operator-console.sql.ts` et `phone-mask.ts` ;
  `topups_today` sans déduction des annulations (`REVERSAL`) ni des remboursements PSP ; `to_validate` sur tous les
  événements ; `by_event` limité à 500 sans signal ; `ends_at` nul rendu à `now` ; p95 23,8 ms.
- **WP12 approuvé (07/12/2026)**. À consigner par WP13 : relecture humaine de
  `features/operator-preferences/email-settings-form.tsx` (secret SMTP, reprise après réauthentification) ;
  conformité aux PNG OPE-01, OPE-11, OPE-12 non vérifiée ; OPE-12 partiel (liaisons et remboursements : mission H),
  OPE-11 limité à l'onglet E-mails ; `failure_reason` du grand livre affiché tel que rendu (texte libre du PSP, à
  vérifier côté API) ; statut des événements du tableau de bord en code brut (`e.status`) ; chiffres hérités des
  réserves de WP03.
- **WP11 approuvé (07/12/2026, `405eb4004`)**. À consigner par WP13 : relecture humaine de
  `features/app-mode/app-mode-screen.tsx` (renvoi du contenu complet du niveau) et `features/event-settings/diff.ts`
  (répartition des clés par rôle) ; COM-05 sans blocs « conditions au moment de la demande » ni « ce qui se passera » ;
  COM-04 sans colonne Montant, filtres demandeur et événement locaux aux pages chargées (absents du contrat) ; un
  compte organisateur et prestataire est traité en organisateur (restriction, pas d'élargissement) ; OPE-06 ne lit que
  la première page des versions du niveau ; pas de test de reprise après réauthentification ; PNG COM-04, COM-05,
  OPE-06, OPE-07 non comparés.
- **WP04 approuvé avec réserve (07/12/2026, `f0b77d143`)**. **Réserve soumise au porteur** : la réauthentification
  récente (`REAUTH_REQUIRED`) n'est exigée que par le relais du back-office, pas par l'API, sur
  `setOperatorEmailSettings` (ni sur `sendOperatorTestEmail` sans décision) ; T019 prévoyait un test côté API. Un jeton
  `OPERATOR_ADMIN` volé, utilisé directement sur l'API, change l'hôte et le mot de passe SMTP sans réauthentification.
  À consigner par WP13 : relecture humaine de `smtp-vault.ts`, `0111_operator_email_settings.sql`, `post-roles.sql`
  §19 et du parseur `SMTP_KEYRING` de `config.ts` ; à ajouter à `docs/SERVICES-EXTERNES.md`
  (`SMTP_KEYRING`, `SMTP_ACTIVE_KID`) ; mineurs : mot de passe commençant par `enc:v1:` → 500 au lieu de 422 ; kid
  hors AAD ; hôte IP ou `localhost` accepté à l'enregistrement (garde anti-SSRF en WP05) ; `from_address` et
  `smtp_username` en clair dans l'audit ; pgTAP non lancé (`pg_prove` absent).
- **Décision du porteur (07/12/2026) sur la réserve de WP04 : garde de réauthentification côté API, faite par WP05**
  (écart qui renforce la sécurité). Sur `setOperatorEmailSettings` et `sendOperatorTestEmail` : l'API lit `auth_time`
  du jeton d'accès (secondes epoch) ; absent, non numérique, plus vieux que 300 s ou plus de 60 s dans le futur → `401`
  `REAUTH_REQUIRED` (mêmes bornes que `apps/back-office/src/server/auth/reauth.ts`). L'absence n'est jamais une
  acceptation. Keycloak : le mappeur `auth_time` du scope `basic` est actif sur le jeton d'accès (flux navigateur).
  Retouches hors carte admises pour WP05 : ajout rétrocompatible au contrat (`REAUTH_REQUIRED` dans `ProblemCode`,
  réponse `401` sur les deux opérations, base de stabilité, types générés), message fr/en, fichiers de WP04
  (`operator-settings/`) pour poser la garde. Les autres écritures du personnel (`createUser`…) restent garde au relais
  seul : à consigner par WP13 (OP, limite connue).
- **WP05 approuvé (07/12/2026, `a4ab41009`)**. Garde `RecentAuthGuard` / `@RequireRecentAuth()` (API) sur les deux
  opérations, avant l'idempotence ; relais : un 401 `REAUTH_REQUIRED` sur une écriture garde la session (tout autre 401
  la supprime). À consigner par WP13 : relecture humaine de `smtp-host-guard.ts`, `smtp-mail-sender.ts`,
  `recent-auth.guard.ts`, `oidc-verifier.ts` (lecture d'`auth_time`), `route.ts` du relais, `contract-baseline.json` ;
  garde SSRF sans `::ffff:0:a.b.c.d` (SIIT), `64:ff9b:1::/48`, `fec0::/10` ; limite de 5 essais en mémoire du
  processus ; `mail.smtp` hors `PRODUCTION_ENABLED_SERVICES`, jamais essayé contre un vrai serveur (à ajouter à
  `docs/SERVICES-EXTERNES.md` avec `SMTP_KEYRING`, `SMTP_ACTIVE_KID`, `MAIL_SMTP_REAL`) ; mot de passe en chaîne JS
  pour nodemailer (non effaçable) ; écritures du personnel (`createUser`…) gardées au relais seul.
- **WP13 doit vérifier `auth_time` en vrai** : le relais juge la fraîcheur sur le jeton d'identité, l'API sur le jeton
  d'accès. Un jeton obtenu par flux direct (mot de passe) n'a `auth_time` ni dans l'un ni dans l'autre ; le flux
  navigateur doit le porter (mappeur `auth_time` du scope `basic`, jetons d'accès compris). Preuve attendue : par le
  back-office branché sur le Keycloak de démo, `presta.demo` enregistre le compte d'envoi après réauthentification
  (pas de boucle `REAUTH_REQUIRED`). Sinon, le signaler au porteur sans contourner la garde.
- **WP13 approuvé (07/12/2026, `6ca7bebc3`)** : ADR-321 à 325, OP-N271 à N285, tous les points des lots retrouvés par
  le relecteur. **`auth_time` vérifié en vrai par l'orchestrateur (07/12/2026)** sur le Keycloak de démo, flux
  code + PKCE du client `cashless-back-office` : présent et identique dans le jeton d'identité et le jeton d'accès,
  rafraîchi par `prompt=login` ; outil `bash tools/keycloak/verifier-auth-time.sh presta.demo` (étendu au jeton
  d'accès, et réparé : cookies `Secure` de Keycloak 26 non renvoyés en http). **OP-N285 à lever après la fusion**
  (la ligne est dans la lane m approuvée : ne pas y commiter). Reste à prouver de bout en bout par le back-office
  (enregistrement réel du compte d'envoi).
