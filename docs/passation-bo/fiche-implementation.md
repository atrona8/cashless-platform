# Fiche commune — implémentation et relecture des lots (back-office web, premier lot)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `back-office-web-01M8W82D` (`<M>` = `<R>/kitty-specs/back-office-web-01M8W82D`), `<A>` =
  `apps/back-office`.
- **Branche** : planification et fusion sur `feat/back-office-web`.
- **Échéance** : démonstration au directeur le **vendredi 04/12/2026**. Priorité au démontrable ; rien de ce qui
  touche la sécurité n'est sacrifié pour autant.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-web-01M8W82D
   ```
   Pour une relecture : `… action review WPxx …`. Le prompt affiché est la source du lot. Lis aussi
   `<M>/interfaces.md` (fait foi sur les noms, signatures et la répartition des fichiers). **Prends le lot (claim)
   avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/back-office-web-01M8W82D-lane-x`). Fais
   `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Si ta lane dépend d'autres lanes : `bash <R>/docs/passation-bo/scripts/merge-deps.sh <lettre>` (depuis `<R>`).
4. **Dépendances npm** : WP01 les ajoute et met à jour `package-lock.json`. Dans toute lane qui contient
   `apps/back-office/package.json` : `npm ci --prefer-offline --no-audit --no-fund` à la racine de la lane (une fois).
   Jamais `npm install <paquet>` ailleurs que dans WP01 : une dépendance manquante se signale (C-002).

## Ce que fait la mission

Application web du personnel (`apps/back-office`, Next.js 15 App Router) : connexion Keycloak, menus selon les rôles,
écrans de lecture (événements, ventes, anomalies, recherche, terminaux, modèles, demandes à deux personnes, finances
de l'événement) et une seule écriture : classer une anomalie. Le navigateur ne parle qu'au back-office ; le serveur du
back-office garde les jetons et relaie une **liste fermée** d'opérations vers l'API (`contracts/bff-operations.md`).

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Socle : paquet, Next, Tailwind, Jest, Playwright, composants ui, carte `x-roles` | — |
| WP02 | Keycloak (royaume de démo) et `seed-staff.ts` | — |
| WP03 | Configuration, garde de production, session, connexion, déconnexion, rafraîchissement | WP01 |
| WP04 | Relais `/api/bff/[operation]` | WP03 |
| WP05 | Coquille : client du relais, profil, menus, langues, erreurs, formats, composants communs | WP01, WP03 |
| WP06 | Écrans événements, ventes, anomalies | WP05 |
| WP07 | Écrans recherche, terminaux, modèles, demandes | WP05 |
| WP08 | Écrans finances de l'événement | WP05 |
| WP09 | Parcours de démonstration (Playwright), documents | WP02, WP04, WP06, WP07, WP08 |

Les écrans (WP06 à WP08) se testent avec le relais simulé (mock de `bff-client`), sans WP04.

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité (droit plus large, contrôle retiré ou reporté, secret
  plus exposé, faux gardé) est soumis au porteur **avant d'être codé** : décris-le dans ton compte rendu (risque,
  options), ne le code pas, continue le reste. Un renforcement se fait, puis se signale.
- **NFR-001** : aucun jeton (accès, rafraîchissement, `id_token`) ne sort du serveur du back-office : ni HTML, ni JSON,
  ni cookie lisible en JavaScript, ni `localStorage`/`sessionStorage`, ni journal. Aucun `NEXT_PUBLIC_*` secret.
- **NFR-002** : le back-office n'accorde aucun droit. Masquer selon `x-roles` est du confort ; l'API juge. Ne jamais
  filtrer des données côté écran pour « protéger » : afficher ce que l'API rend.
- **Aucun faux en production** (règle 2, C-003) : pas d'identité simulée dans le code applicatif ; les tests simulent
  par `jest.mock`, jamais par un interrupteur de configuration lisible en production.
- **C-001** : contrat `packages/contracts/openapi.yaml` **inchangé**. Une route manquante se signale.
- **C-002** : dépendances = celles de WP01, versions exactes. **C-004** : types de l'API importés de
  `@cashless/contracts`, jamais recopiés.
- **Données personnelles** : le numéro de téléphone saisi (recherche) ne s'écrit ni dans l'URL, ni dans un journal,
  ni dans un état persistant ; effacé du champ après la recherche.
- **Fichiers** : seulement les `owned_files` du lot, plus une retouche hors carte justifiée en une ligne dans la note.
  Lignes de 100 caractères au plus (Prettier du dépôt). Pas de `any` sans commentaire qui le justifie.
- **Langues** : tout texte affiché passe par `useT`/`useCommonT` ; chaque clé existe en `fr` et en `en`.
- **Fichiers temporaires** : dans `<scratchpad>/wpXX-implementation/` ou `wpXX-relecture/`.
- **Ne touche jamais** à l'API partagée du porteur (ngrok, `exports/cashless-api`, base `cashless-api-db-1`). Aucun
  `pkill`. Aucun serveur laissé en marche à la fin du lot (arrêt par PID).

## Tests (mode accéléré)

- Par lot : seulement les tests du lot, `cd <lane>/apps/back-office && npx jest <chemins> --runInBand`. Jamais en
  tâche de fond. Jamais la batterie de l'API.
- Écrans : Testing Library, `jest.mock('@/lib/api/bff-client')`, `StaffProvider` remplacé par un fournisseur de test
  (`test/ui/support/render.tsx`, WP05).
- Chaque contrôle de sécurité ajouté (garde de production, liste fermée, `Origin`, `returnTo`, cookie) a une
  **mutation vérifiée** : retire le contrôle, constate l'échec du test, rétablis, `git status --short` propre.

## Fin d'implémentation

1. Depuis la lane : `npx eslint <tes fichiers>`, `npx prettier --check <tes fichiers>`,
   `npm run typecheck -w @cashless/back-office` (quand le paquet existe).
2. `git add <tes fichiers>` puis `git commit -m "feat(WPxx): …"`, message terminé par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission back-office-web-01M8W82D`.
4. Depuis `<R>` : `bash docs/passation-bo/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde
   `kitty-specs` bloque : pas de `--force`, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission back-office-web-01M8W82D --note
   "…"` (retouches hors carte, écarts, mutations).
6. Compte rendu final de 25 lignes au plus : commits et fichiers ; retouches hors carte ; écarts (renforcent ou
   affaiblissent la sécurité) ; points soumis au porteur ; fichiers à faire relire par une personne ; preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** : un jeton visible du navigateur (réponse, HTML, cookie sans `HttpOnly`, journal) ; une
  opération hors liste relayée ; un paramètre de chemin qui fabrique un autre chemin (`../`, `%2F`) ; un POST accepté
  sans `X-Requested-With` ou depuis une autre origine ; un `returnTo` qui redirige hors du site ; un `state`/`nonce`
  non vérifié ; une configuration de production acceptée avec `http` ou un émetteur de test ; un droit accordé côté
  écran ; un texte absent en anglais ; un numéro de téléphone écrit dans une URL ou un journal ; un type de l'API
  recopié à la main ; une dépendance ajoutée hors WP01.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Analyse (02/12/2026, `analysis-report.md`, verdict « prêt » à la seconde passe)** : WP05 dépend de WP03 (F1) ;
  `x-pathname` posé par le `middleware` (F2) ; `onForbidden` (C2) ; étape « le serveur juge » dans WP09 (E1).
- **WP01 (relecture, 02/12/2026)** : override racine `postcss 8.5.34` (renforcement ; `npm ls` le dit « invalid »,
  attendu). `cross-spawn` critique antérieur à la mission (ne pas le traiter dans un lot). `npx eslint .` doit
  passer à la racine (CI) : `next-env.d.ts` est ignoré.
- **WP02 (approuvé, 02/12/2026)** :
  - Keycloak : `docker compose -f tools/keycloak/docker-compose.yml up -d` (la lane doit contenir WP02) ; démarrage à
    froid ~55 s ; mots de passe de démo dans `tools/keycloak/README.md`.
  - Une personne absente d'`app_user` reçoit `401 UNAUTHENTICATED` : lancer `seed-staff.ts` avant tout essai.
  - **Données de démo de l'événement A vides** (0 vente, anomalie, caisse, versement, terminal, demande) : les écrans
    doivent tous avoir un état vide propre ; les tests utilisent des données simulées.
  - Contrôle `env | grep DATABASE_URL` avant tout script : un relecteur a visé `cashless_test` par erreur.
- **WP03 (approuvé, 02/12/2026)** — limites à consigner par WP09 dans `docs/POINTS_OUVERTS.md` (aucune n'affaiblit
  une règle de la spec ; à soumettre au porteur dans le compte rendu) :
  - journal de `next dev` : l'URL de retour Keycloak (code d'autorisation et `state`) est imprimée en développement
    seulement (code à usage unique, lié au PKCE) ; `next start` ne l'écrit pas ;
  - déconnexion : `id_token_hint` passe dans l'adresse de redirection vers Keycloak (navigateur, journaux de
    Keycloak), comme le prévoit `contracts/session.md` ; jamais lisible par le JavaScript de l'application ;
  - connexions en cours plafonnées à 1000 avec éviction de la plus ancienne : un flot de `/login` anonymes peut
    annuler des connexions légitimes (déni de service léger) ;
  - pas de durée absolue de session (inactivité 30 min + jeton de rafraîchissement Keycloak, 8 h) ; magasin en
    mémoire, une instance ;
  - Safari refuse le cookie `Secure` en `http://localhost` (démonstration sur Chrome).
  - Renforcement en cours sur lane-c : `isTestHost` (point final, 127/8, `0.0.0.0`, `::`, IPv4 mappées) et hôtes de
    test refusés pour `BO_PUBLIC_URL` et `BO_API_BASE_URL` en production.
- **Décisions du porteur (02/12/2026, soir)** :
  1. **Données de démonstration** : script `tools/demo-data/seed-backoffice-demo.ts` (lane-b, `097bd899`), lancé par
     `node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-backoffice-demo.ts` après `seed-demo.ts`
     et `seed-staff.ts` : 66 ventes (3 annulées), 1 anomalie `CASH_DIFF` classable, 2 sessions de caisse (1 close avec
     écart), 1 demande `PENDING`, 4 terminaux, 2 modèles, droits à versement et 1 versement. Pas d'anomalie non
     classable (aucune route simple). Les ventes portent la date du lancement.
  2. **`cross-spawn`** corrigé : override racine `7.1.2` (lane-a, `ab7963cd`) ; `npm audit --omit=dev` : 0.
  3. **API partagée** : redéployée par l'orchestrateur depuis `main` + Keycloak (A et B quand leurs PR seront dans
     `main`). Aucun lot n'y touche.
- **API partagée redéployée (03/12/2026, ~00:30)** : code de `main` (`e47fd7d8`) dans `.worktrees/shared-api-main`
  (checkout détaché, hors Spec Kitty ; lancé par `demarrer-local.sh --fond` avec `COMPOSE_PROJECT_NAME=cashless-api`,
  même base `cashless-api-db-1`, même URL ngrok), reliée à Keycloak (`OIDC_ISSUER=http://localhost:8180/realms/cashless`).
  Keycloak tourne en permanence depuis `exports/keycloak` (copie de `tools/keycloak`) : **aucun lot ne le lance ni ne
  l'arrête** (`docker compose … down` interdit). Personnel de démo et `seed-backoffice-demo` appliqués à `cashless_dev`.
  Sauvegarde de la base avant bascule : `exports/sauvegardes/cashless_dev-avant-main-20261203-0006.dump`. Ancienne
  version (export du 06/11) gardée dans `exports/cashless-api`, arrêtée. Vérifié : `orga.demo`, `presta.demo`,
  `sansrole.demo` → 200 avec leurs rôles ; jeton altéré → 401 (`verifier-jeton.sh` via ngrok).
- **WP06, WP07, WP08 (approuvés, 03/12/2026)** : aucun écart de sécurité. Corrections de l'orchestrateur après relecture :
  lane-f `72cff828` (403 au classement → `onForbidden`, test et mutation) ; lane-g `d1c067ee` (fichier vide
  `src/features/.tsx` retiré). WP08 passé en relecture par l'orchestrateur (session de l'implémenteur interrompue).
  À faire relire par une personne : `src/features/search/customer-search.tsx` (numéro en clair dans le corps de la
  requête vers le relais), `src/features/finance/csv-download.tsx` (téléchargement par le relais). Pour WP09 : le
  champ du numéro n'est pas vidé quand le format E.164 est invalide (aucun appel n'est fait) ; relevés `OPERATOR` et
  `PLATFORM` envoyés sans `party_id` (conforme au contrat).
