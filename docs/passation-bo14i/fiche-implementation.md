# Fiche commune : implémentation et relecture des lots (back-office, appels des stands, redevance, jours fermés, mission 14i)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`, noté `<R>`.
- **Mission** : `back-office-appels-redevance-01M9ATR7`, notée `<M>` pour `<R>/kitty-specs/back-office-appels-redevance-01M9ATR7`.
- **Branche** : planification et fusion sur `feat/back-office-appels-redevance` (PR vers `main`).
- **Nature** : contrat + base + API + back-office. **19 opérations, 3 migrations (0112-0114), `post-roles.sql` § 20.**
  Écarts acceptés par le porteur le 08/12/2026 (ADR-328) : première écriture du `SUPERVISOR` (prendre, clore un appel de
  son événement non `CLOSED`), nom du superviseur lu par le terminal, droit de la plateforme sur `royalty_contest_delay`,
  redevance sans écriture (créance laissée ouverte, rapprochement en mission F). **Aucun autre droit élargi.** Formes
  exactes : `<M>/contracts/interfaces-lots.md` et `<M>/data-model.md`.
- **Règle 1 de `CLAUDE.md`** : tout écart qui élargit un droit, retire ou reporte un contrôle, ou expose une valeur
  sensible n'est **pas codé** : il est décrit dans le rapport (risque, options) et l'orchestrateur le soumet au porteur.

Ne relis pas `CLAUDE.md`, le `README` ni la `SPECIFICATION` en entier : l'essentiel est ici, dans
`interfaces-lots.md` et dans le prompt du lot. **Toute commande `spec-kitty` se lance avec `LC_ALL=C LANG=C`.**

## Démarrer

1. `cd <R> && LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-appels-redevance-01M9ATR7`
   (relecture : `review`). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane : `<R>/.worktrees/back-office-appels-redevance-01M9ATR7-lane-x`.
   `cd <lane> || exit 1` avant toute commande. Aucun `git checkout`, `switch` ni `stash` dans le checkout principal.
3. Lane dépendante d'autres lanes : depuis `<R>`,
   `MISSION=back-office-appels-redevance-01M9ATR7 FEAT=feat/back-office-appels-redevance bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>`.
4. Dans la lane : `npm ci --prefer-offline --no-audit --no-fund` à la racine, une fois. **Aucune dépendance ajoutée.**

## Base de test (API)

- Base du lot : `PGDATABASE=cashless_wpXX` (XX = numéro du lot) ; `apps/api/test/support/db.ts` en déduit toutes les
  URL et refuse une `DATABASE_URL_*` vers une autre base. Préparer : `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh`
  Jamais `cashless_test` en silence.
- Lance seulement les tests de ton lot, en série (`--runInBand`). L'agent principal lance la matrice `x-roles`
  et les balayages d'isolement complets (longs, base partagée).

## Règles communes

- API : NestJS existant, `TenantAccess` / `PlatformAccess` (`interfaces-lots.md` §2) ; requêtes paramétrées ;
  `ProblemException('NOT_FOUND')` hors périmètre ; aucune colonne de chaîne d'audit ni donnée de PIN lue.
- Back-office : composants existants (`src/components/**`, `ui/**`) ; **aucun attribut `style`** (CSP) ; classes
  Tailwind du projet ; lectures par `useQuery` + `bffGet` ou `useCursorList` ; droits par `useStaff().can(op)` ;
  chaque carte garde son `ErrorBanner`. Textes : `messages.fr.json` et `messages.en.json` complets par dossier ;
  **es/it/pt obligatoires dès l'écriture** (mission 14l : cinq langues complètes).
- Plafond : jamais plus de 10 pages de 50 pour un comptage, un graphique ou un export ; au-delà, l'écran le dit.
- Vérifie avant de rendre : `npx eslint <fichiers du lot>` depuis la racine de la lane ; `npm run typecheck -w <espace>`
  (`@cashless/api` ou `@cashless/back-office`) ; lis le **code de sortie**, jamais à travers `| tail`.
- Lot qui touche `openapi.yaml` : `node tools/contract-stability/check.mjs`, `check-baseline-decision.mjs`,
  `node --test tools/contract-stability/check.test.mjs tools/contract-stability/check-baseline-decision.test.mjs tools/contract-stability/x-roles/x-roles.test.mjs`.
- `align-lane.sh` (même préfixe `MISSION=… FEAT=…`) avant `move-task`, sans `--force`.
- Commit : messages en français, préfixe `feat(14i)`, `test(14i)`, `docs(14i)`, ligne
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Rapport (fin de lot)

Fichiers touchés, tests lancés avec leur résultat (commande exacte et code de sortie), écarts au prompt ou à
`interfaces-lots.md` (avec la raison), points à relire par une personne, et tout écart de sécurité **non codé**.

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Contrat (19 opérations), base de stabilité, `roles.json`, types, relais, modules vides, `AuditAction`, listes d'exclusion, ADR-328 et points ouverts | — |
| WP02 | Base : `stand_call`, `royalty_line` + déclencheur, `royalty_contest_delay`, `closed_day`, fonctions, `post-roles.sql` § 20, pgTAP | — |
| WP03 | API : appels des stands (terminal et superviseur) | WP01, WP02 |
| WP04 | API : redevance (lignes, transitions, délai) | WP01, WP02 |
| WP05 | API : jours fermés | WP01, WP02 |
| WP06 | Back-office : SUP-01 (appels en tête), SUP-02 | WP01 |
| WP07 | Back-office : PLT-07 et vue du prestataire | WP01 |
| WP08 | Back-office : PLT-08 | WP01 |
| WP09 | Démonstration, carte des écrans, matrice `x-roles` et balayages, vérification d'ensemble | WP02 à WP08 |
