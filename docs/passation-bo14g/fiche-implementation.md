# Fiche commune : implémentation et relecture des lots (back-office, restes servables, mission 14g)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`, noté `<R>`.
- **Mission** : `back-office-restes-servables-01M993VC`, notée `<M>` pour `<R>/kitty-specs/back-office-restes-servables-01M993VC`.
  `<A>` désigne `apps/back-office`.
- **Branche** : planification et fusion sur `feat/back-office-restes` (partie de `feat/back-office-mise-en-place`,
  PR #46, qui contient la #45).
- **Nature** : back-office seul. **Contrat, `x-roles`, relais (119 opérations), API et base inchangés.** Aucune
  écriture nouvelle. Toute lecture appelée est déjà dans `<A>/src/server/bff/operations.ts` et déjà permise au rôle
  (`<A>/src/generated/operation-roles.ts`). Si un lot croit avoir besoin d'une opération absente du relais ou d'un droit
  de plus : **ne pas la coder**, l'écrire dans le rapport (règle 1 de `CLAUDE.md`).

Ne relis pas `CLAUDE.md`, le `README` ni la `SPECIFICATION` en entier : l'essentiel est ici et dans le prompt du lot.
**Toute commande `spec-kitty` se lance avec `LC_ALL=C LANG=C`.**

## Démarrer

1. `cd <R> && LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-restes-servables-01M993VC`
   (relecture : `review`). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane :
   `<R>/.worktrees/back-office-restes-servables-01M993VC-lane-x`. `cd <lane> || exit 1` avant toute commande. Aucun
   `git checkout`, `switch` ni `stash` dans le checkout principal.
3. Lane dépendante d'autres lanes : depuis `<R>`,
   `MISSION=back-office-restes-servables-01M993VC FEAT=feat/back-office-restes bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>`.
4. Dans la lane : `npm ci --prefer-offline --no-audit --no-fund` à la racine, une fois. **Aucune dépendance ajoutée.**

## Règles communes

- Composants existants (`<A>/src/components/**`, `ui/**`) ; **aucun attribut `style`** (CSP), aucune origine externe ;
  classes Tailwind du projet (`text-ink`, `text-ink2`, `text-ink3`, `border-line`, `bg-surface`, `rounded-r2`…).
- Lectures : `useQuery` + `bffGet` ou `useCursorList` (`<A>/src/lib/api/`) ; droits : `useStaff().can(op)`.
  Une carte qui échoue montre son `ErrorBanner` sans masquer les autres.
- Textes : chaque fichier `messages.fr.json` a son `messages.en.json` complet ; es, it, pt peuvent rester partiels
  (repli fr) mais sans clé inconnue ni variable différente (`<A>/test/ui/i18n-translations.test.ts`).
- Plafond (NFR-001) : jamais plus de 10 pages de 50 pour un comptage, un graphique ou un export ; au-delà, l'écran le dit.
- Aucune donnée de festivalier (identité, téléphone, portefeuille, bracelet) ni de paiement dans un export (NFR-003).
- Tests : Jest + Testing Library dans `<A>/test/ui/**`, relais simulé comme les tests voisins. Lance seulement les
  tests de ton lot ; l'agent principal lance la suite complète.
- Vérifie avant de rendre : `npx eslint <fichiers du lot>` depuis la racine de la lane (le back-office n'a pas de script lint) et `npm run typecheck -w @cashless/back-office` ;
  lis le **code de sortie**, jamais à travers `| tail`.
- `align-lane.sh` (même préfixe `MISSION=… FEAT=…`) avant `move-task`, sans `--force`.

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Aides : `boundedCount`, CSV, regroupement horaire, `HourlyBars` | — |
| WP02 | Ventes : filtres point de vente et vendeur, export CSV, vendeur nommé (MCH-02, MCH-03) | WP01 |
| WP03 | Événement : graphique horaire, « À traiter », chiffres par statut, étape suivante (ORG-03, ORG-01) | WP01 |
| WP04 | Anomalies (chiffres clés) et demandes à deux (contexte) (ORG-15, COM-05) | WP01 |
| WP05 | Carte des écrans et vérification d'ensemble | WP02, WP03, WP04 |
