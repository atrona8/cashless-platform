# Fiche commune : implémentation et relecture des lots (back-office, refonte visuelle, mission 14c)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`, noté `<R>`.
- **Mission** : `back-office-maquettes-v2-01M95XY3`, notée `<M>` pour `<R>/kitty-specs/back-office-maquettes-v2-01M95XY3`.
  `<A>` désigne `apps/back-office`, `<D>` désigne `docs/maquettes-backoffice-v2`.
- **Branche** : planification et fusion sur `feat/back-office-maquettes-v2`, au-dessus de la 14b. La PR vers `main`
  vient après la #41.
- **Nature** : **refonte visuelle**. On restyle le back-office des missions 14 et 14b d'après les maquettes PC v2
  (`<D>/png/`, `<D>/html/styles.css`, `<D>/tokens.json`). Aucune logique d'écriture, garde, session, CSP, relais ni
  contrat n'est modifié.

Ne relis pas `CLAUDE.md`, le `README` ni la `SPECIFICATION` en entier : l'essentiel est ici. **Toute commande
`spec-kitty` se lance avec `LC_ALL=C LANG=C`.**

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-maquettes-v2-01M95XY3
   ```
   Pour une relecture, remplace `implement` par `review`. Le prompt affiché est la source du lot. Lis aussi
   `<M>/interfaces.md` : il fait foi sur les noms, les signatures, la répartition des fichiers et les règles communes
   (§0). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane : `<R>/.worktrees/back-office-maquettes-v2-01M95XY3-lane-x`.
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave. Aucun
   `git checkout`, `switch` ni `stash` dans le checkout principal.
3. Si ta lane dépend d'autres lanes, lance depuis `<R>` : `bash docs/passation-bo14c/scripts/merge-deps.sh <lettre>`.
4. Dans la lane, lance `npm ci --prefer-offline --no-audit --no-fund` à la racine, une fois. **Aucune dépendance
   ajoutée** (C-002).

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Jetons, polices, icônes, formats | — |
| WP03 | Carte des 62 écrans | — |
| WP10 | Thème Keycloak | — |
| WP02 | Composants communs | WP01 |
| WP04 | Coque par profil | WP01, WP02, WP03 |
| WP05 à WP09 | Approbations et talon, événements et piste, finances, terminaux et bracelets, recherche et configuration | WP02 |
| WP11 | Captures, contrôles de fin, consignation | WP04 à WP10 |

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : un écart qui affaiblit la sécurité (droit plus large, contrôle retiré, donnée ou secret
  plus exposé) est soumis au porteur **avant d'être codé**. Décris-le dans ton compte rendu avec le risque et les
  options, ne le code pas, et continue le reste.
- **Comportement inchangé (FR-019)** : dans un fichier qui porte de la logique (`use-*.ts`, `*-actions.tsx`,
  `decision-panel.tsx`, `write-dialog.tsx`, `require-operation.tsx`, `diff.ts`, `csv-check.ts`…), le diff ne touche
  que des `className` et du balisage de présentation.
- **Griser n'est pas protéger (C-005)** : on ne retire ni ne contourne aucune garde. L'API reste seule juge.
- **CSP** : aucun attribut `style`, ni en JSX ni dans les SVG. Aucune origine externe : polices et icônes sont servies
  par l'application.
- **Valeurs** : seulement les jetons d'interfaces §1. L'or est réservé à l'action attendue (§0.3).
- **Contrat** : `packages/contracts/openapi.yaml` reste **inchangé** (C-001). Aucun appel d'API ajouté.
- **Données personnelles** : leur exposition ne change pas. Rien de plus dans une URL, un journal, la console ou le
  stockage du navigateur.
- **Fichiers** : seulement les `owned_files` du lot (interfaces §8), plus une retouche hors carte justifiée en une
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
2. `git add <tes fichiers>`, puis `git commit -m "feat(14c-WPxx): …"`. Le message se termine par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push.
3. `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission back-office-maquettes-v2-01M95XY3`.
4. Depuis `<R>`, avant `move-task` : `bash docs/passation-bo14c/scripts/align-lane.sh <lettre>`. Si la garde
   `kitty-specs` bloque : pas de `--force`, signale-le.
5. `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission back-office-maquettes-v2-01M95XY3 --note "…"`.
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

- **Analyse (06/12/2026, `analysis-report.md`, verdict « prêt »)** :
  - I1 : les libellés des six étapes existent dans `common.*.json` (WP04) et dans les messages d'événements (WP06).
    Les deux jeux doivent être identiques : Brouillon, En cours, Fin des ventes, Rapprochement, Règlement, Clôturé ;
    en anglais Draft, Live, End of sales, Reconciliation, Settlement, Closed.
  - U1 : les globs à crochets (`[locale]`, `(staff)`) ne sont pas reconnus par l'outil. Le relecteur vérifie le diff
    par `git diff --stat` face à la répartition d'interfaces §8.
  - C2 : pour FR-002 (WP04), FR-009 (WP01) et FR-011 (WP05), l'implémenteur montre qu'au moins un test ajouté échoue
    sur le code d'avant le lot (contrôle positif), et le dit dans sa note.
- **Faux positif de l'outil (06/12/2026, relecture de WP10)** : `move-task --to approved` peut refuser avec « issue-matrix :
  ligne manquante #121214 ». C'est une couleur des maquettes, prise pour un numéro de ticket GitHub. Réponse
  admise : `LC_ALL=C LANG=C spec-kitty agent tasks issue-verdict --issue "#<couleur>" --verdict not-applicable
  --mission back-office-maquettes-v2-01M95XY3`, puis la même commande d'approbation, sans `--force`. Signale-le dans le
  compte rendu.
- **WP10 approuvé (06/12/2026)** : le thème n'a pas pu être essayé, faute de Docker. `verifier-theme.sh` reste à lancer par
  l'orchestrateur. À faire relire par une personne : `tools/keycloak/themes/cashless/login/template.ftl` et
  `tools/keycloak/realm-cashless.json`.
- **WP01, retouche hors carte étendue (06/12/2026)** : l'attente de date de `test/ui/events/events.test.tsx` (ligne 38) est
  corrigée par WP01, au même titre que les attentes de finance. WP06 garde cette version.
- **WP03 approuvé (06/12/2026, cycle 2)** : 62 écrans, dont 0 servi, 22 partiels et 40 manquants ; 13 entrées `BO-xx`.
  Règle de WP03 : une route n'appartient qu'à une seule entrée. Réserves pour WP04 :
  - l'entrée MCH-02 (ventes du commerçant) mène à une impasse : `/sales` sans `eventId`, et `listEvents` n'est pas permis ;
  - `/finance/[eventId]` (BO-12) n'a pas d'entrée de barre ;
  - les routes à `[eventId]` prennent l'événement choisi.
- **Décision du porteur (06/12/2026, WP04), entrées « partiel » sans route servies par un onglet existant** : quand un
  événement est choisi, l'entrée mène à l'onglet existant, par exemple `/[locale]/finance/<eventId>?tab=payouts` pour
  ORG-18 (onglets de `features/finance/tabs.ts` : `statement`, `balances`, `cash`, `payouts`, `reconciliation`,
  `export`). Sans événement choisi, l'entrée reste grisée.
  - La correspondance (identifiant d'écran → route et onglet) est une table de `nav-model.ts`. WP04 ne modifie pas
    `screen-map.json`.
  - Chaque cible est testée : la route existe et l'onglet existe dans `FINANCE_TABS`.
  - L'état `forbidden` s'applique si l'opération de l'onglet n'est pas permise.
  - Les autres entrées sans route restent `soon`.
  - WP04 dresse la liste de ces entrées d'après les `manques` de la carte (OPE-06, OPE-07, OPE-09, ORG-04, ORG-18, ORG-19,
    SUP-06, SUP-09, MCH-07). Il ne crée un lien que si une page ou un onglet existant sert réellement l'écran.
- **WP02 (06/12/2026) : tests d'écran cassés sur des classes de l'ancien style, à corriger par leur lot propriétaire**
  (attentes de structure seulement, aucun cas de comportement retiré) :
  - WP08 : `test/ui/anomalies/anomalies.test.tsx` lignes 163 et 175 (`.border-red-200`, ancien ton `danger` de `Banner`) ;
  - WP08 : `test/ui/devices/devices.test.tsx` lignes 53, 54 et 129 (`/amber/`, `/slate/` sur `Badge`) ;
  - WP07 : `test/ui/finance/finance.test.tsx` ligne 188 (`closest('span.rounded-md')`, `Badge` sans pastille).

  Nouveautés de WP02 :
  - `Banner` enveloppe ses enfants dans un `div` et affiche une icône : la mise en page flex va dans un `div` interne ;
  - `Banner` prend les tons `info`, `warn`, `danger`, `success` et `gold` ;
  - `CardFooter` est exporté ;
  - `cn()` ne fusionne pas les classes en conflit : ne surchargez ni la taille ni la couleur d'un `Button` ou d'une `Card`
    par `className`, utilisez les variantes.
