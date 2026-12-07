# Fiche commune : implémentation et relecture des lots (back-office, écrans du prestataire et de la plateforme, mission 14d)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`, noté `<R>`.
- **Mission** : `back-office-prestataire-plateforme-01M96BW6`, notée `<M>` pour `<R>/kitty-specs/back-office-prestataire-plateforme-01M96BW6`.
  `<A>` désigne `apps/back-office`, `<D>` désigne `docs/maquettes-backoffice-v2`.
- **Branche** : planification et fusion sur `feat/back-office-prestataire`, au-dessus de la 14b. La PR vers `main`
  vient après la #41.
- **Nature** : écrans nouveaux du prestataire et de la plateforme sur les opérations **existantes** du contrat, dans
  l'apparence de la 14c ; le relais est étendu de 22 opérations (WP01, liste fermée). Logique d'écriture : celle de la
  14b (`useWrite`, réauthentification récente). Le contrat reste inchangé.

Ne relis pas `CLAUDE.md`, le `README` ni la `SPECIFICATION` en entier : l'essentiel est ici. **Toute commande
`spec-kitty` se lance avec `LC_ALL=C LANG=C`.**

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-prestataire-plateforme-01M96BW6
   ```
   Pour une relecture, remplace `implement` par `review`. Le prompt affiché est la source du lot. Lis aussi
   `<M>/interfaces.md` : il fait foi sur les noms, les signatures, la répartition des fichiers et les règles communes
   (§0). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane : `<R>/.worktrees/back-office-prestataire-plateforme-01M96BW6-lane-x`.
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave. Aucun
   `git checkout`, `switch` ni `stash` dans le checkout principal.
3. Si ta lane dépend d'autres lanes, lance depuis `<R>` : `bash docs/passation-bo14d/scripts/merge-deps.sh <lettre>`.
4. Dans la lane, lance `npm ci --prefer-offline --no-audit --no-fund` à la racine, une fois. **Aucune dépendance
   ajoutée** (C-002).

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Relais : 22 opérations, entier strict | — |
| WP02 | Contrats partagés (`ContractsPanel`) | WP01 |
| WP03 | Plateforme : trésorerie, prestataires | WP01, WP02 |
| WP04 | Profils de législation | WP01 |
| WP05 | Organisateurs | WP01, WP02 |
| WP06 | Clés des bracelets | WP01 |
| WP07 | Navigation, captures, consignation | WP03 à WP06 |

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : un écart qui affaiblit la sécurité (droit plus large, contrôle retiré, donnée ou secret
  plus exposé) est soumis au porteur **avant d'être codé**. Décris-le dans ton compte rendu avec le risque et les
  options, ne le code pas, et continue le reste.
- **Code existant** : on ne modifie ni `useWrite`, ni `WriteDialog`, ni `RequireOperation`, ni les écrans des missions
  précédentes ; on les utilise (`interfaces.md` §0.3).
- **Masquer n'est pas protéger** : on ne retire ni ne contourne aucune garde. L'API reste seule juge.
- **CSP** : aucun attribut `style`, ni en JSX ni dans les SVG. Aucune origine externe : polices et icônes sont servies
  par l'application.
- **Valeurs** : seulement les composants et jetons de la 14c (`interfaces.md` §0.7). L'or est réservé à l'action attendue et au bandeau `202`.
- **Contrat** : `packages/contracts/openapi.yaml` reste **inchangé** (C-001). Aucun appel d'API ajouté.
- **Données personnelles** : leur exposition ne change pas. Rien de plus dans une URL, un journal, la console ou le
  stockage du navigateur.
- **Fichiers** : seulement les `owned_files` du lot (`interfaces.md` §5), plus une retouche hors carte justifiée en une
  ligne dans la note. Lignes de 100 caractères au plus. Pas de `any` sans commentaire.
- **Langues** : tout texte affiché passe par `useT` ou `useCommonT`, et chaque clé existe en `fr` et en `en`. Seul
  WP04 modifie `src/i18n/common.*.json`.
- **Fichiers temporaires** : dans le scratchpad de ta session, jamais dans le dépôt.
- **Ne touche jamais** à l'API partagée du porteur (ngrok, `exports/cashless-api-main`, base `cashless-api-db-1`) ni
  au Keycloak permanent (`exports/keycloak`, conteneur `cashless-keycloak`, port 8180) : jamais de `docker compose
  down`, `stop` ou `restart` sur eux, et jamais de `pkill`. Aucun serveur laissé en marche à la fin du lot (arrêt par
  PID).

## Tests

- Par lot, seulement les tests du lot :
  `cd <lane>/apps/back-office && npx jest <chemins> --selectProjects ui --runInBand`. Les chemins viennent **avant**
  `--selectProjects`. Jamais en tâche de fond.
- WP01, WP02 et WP04 lancent en plus tout `test/ui`, parce que leurs changements touchent tous les écrans.
- Les tests d'écran simulent le relais par `jest.mock('@/lib/api/bff-client')`.
- Une attente de test changée ne porte que sur l'apparence : sélecteur, classe, format. Justifie-la dans le message de
  commit. Ne retire aucun cas de comportement.

## Fin d'implémentation

1. Depuis la lane :
   - `npx eslint <tes fichiers>` ;
   - `npx prettier --check <tes fichiers>` ;
   - `npm run typecheck -w @cashless/back-office` (**lis le code de sortie**, ne filtre pas par `| tail`).
2. `git add <tes fichiers>`, puis `git commit -m "feat(14d-WPxx): …"`. Le message se termine par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission back-office-prestataire-plateforme-01M96BW6`.
4. Depuis `<R>`, avant `move-task` : `bash docs/passation-bo14d/scripts/align-lane.sh <lettre>`. Si la garde
   `kitty-specs` bloque : pas de `--force`, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission back-office-prestataire-plateforme-01M96BW6 --note "…"`.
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
  - un appel d'API ajouté.
- Compare l'écran aux PNG de référence cités dans le prompt, sur la structure et les composants (pas au pixel).
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)

- **Faux positif de l'outil** : `move-task --to approved` peut refuser avec « issue-matrix : ligne manquante #<chiffres> »
  (une couleur prise pour un ticket). Réponse admise : `LC_ALL=C LANG=C spec-kitty agent tasks issue-verdict --issue
  "#<valeur>" --verdict not-applicable --mission back-office-prestataire-plateforme-01M96BW6`, puis l'approbation sans
  `--force`.
- **Écriture à deux (`202`)** : modèle `features/psp/change-request-dialog.tsx`.
- **Analyse (06/12/2026, verdict « prêt »)** :
  - U1 (WP04) : `createJurisdictionProfileVersion` rend 201 ou 202 ; traiter les deux réponses, sans supposer laquelle.
  - A1 (WP04) : les plafonds sont en unités mineures. Afficher la devise si le schéma la donne ; sinon, la valeur brute
    avec la mention « unités mineures ».
  - U2 (WP07) : signaler dans l'index des captures les écrans vides faute de données de démonstration.
- **WP01 approuvé (06/12/2026)** : relais à 73 opérations. Le relecteur a vérifié par script que les 22 ajouts
  correspondent au contrat et qu'aucune entrée existante n'a changé. `key_index` refuse toutes les valeurs piégeuses
  essayées. À faire relire par une personne : `src/server/bff/operations.ts`, `validate.ts`.
- **WP06 approuvé (06/12/2026)**. À consigner par WP07 :
  - (a) `TagKeyJob.last_error` est affiché tel quel, sans garantie du contrat qu'il ne contienne rien de sensible. Le
    back-office n'expose rien de plus que l'API. Ouvrir un point pour que l'API précise sa description, ou pour
    tronquer ou masquer le champ.
  - (b) Le bouton de retrait est proposé sur une clé `SHARED` active, alors que l'API refuse (`409`). C'est un défaut
    de confort.

  À faire relire par une personne : `features/tag-keys/**`, en particulier `tag-key-requests.tsx`.
- **WP05 approuvé (06/12/2026)**, sans constat bloquant. À consigner par WP07 :
  - (c) Le dialogue de création d'un organisateur (écrit à la main, `interfaces.md` §0.3) n'a pas de piège de focus :
    défaut d'accessibilité, sans lien avec la sécurité. Même vérification à faire sur la création d'un prestataire.
  - (d) La clé `create.legalName.required` de `features/organizers/messages.*.json` n'est pas utilisée : à retirer.

  À faire relire par une personne : `features/organizers/create-organizer-dialog.tsx`.
- **WP03 approuvé (06/12/2026)**, sans constat bloquant. Liste des organisateurs de la fiche prestataire bornée par
  `GET /operators/{operator_id}/organizers`. Rien de nouveau à consigner. À faire relire par une personne :
  `features/operators/create-operator-dialog.tsx`.
