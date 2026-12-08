# Fiche commune : implémentation et relecture des lots (back-office, lectures et droits, mission 14h)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`, noté `<R>`.
- **Mission** : `back-office-ajouts-contrat-01M99TK8`, notée `<M>` pour `<R>/kitty-specs/back-office-ajouts-contrat-01M99TK8`.
- **Branche** : planification et fusion sur `feat/back-office-ajouts-contrat` (PR vers `main`).
- **Nature** : contrat + API + back-office. **Quatre lectures nouvelles, un seul droit élargi** (`SUPERVISOR` sur
  `listDevices`/`getDevice`, lecture bornée à l'événement). **Aucune écriture nouvelle, aucune migration, aucun droit
  de la base modifié.** Les formes exactes sont dans `<M>/contracts/interfaces-lots.md` : c'est la référence commune.
- **Règle 1 de `CLAUDE.md`** : tout écart qui élargit un droit, retire ou reporte un contrôle, ou expose une valeur
  sensible n'est **pas codé** : il est décrit dans le rapport (risque, options) et l'orchestrateur le soumet au porteur.

Ne relis pas `CLAUDE.md`, le `README` ni la `SPECIFICATION` en entier : l'essentiel est ici, dans
`interfaces-lots.md` et dans le prompt du lot. **Toute commande `spec-kitty` se lance avec `LC_ALL=C LANG=C`.**

## Démarrer

1. `cd <R> && LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-ajouts-contrat-01M99TK8`
   (relecture : `review`). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane : `<R>/.worktrees/back-office-ajouts-contrat-01M99TK8-lane-x`.
   `cd <lane> || exit 1` avant toute commande. Aucun `git checkout`, `switch` ni `stash` dans le checkout principal.
3. Lane dépendante d'autres lanes : depuis `<R>`,
   `MISSION=back-office-ajouts-contrat-01M99TK8 FEAT=feat/back-office-ajouts-contrat bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>`.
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
  es/it/pt facultatifs (`test/ui/i18n-translations.test.ts`).
- Plafond : jamais plus de 10 pages de 50 pour un comptage, un graphique ou un export ; au-delà, l'écran le dit.
- Vérifie avant de rendre : `npx eslint <fichiers du lot>` depuis la racine de la lane ; `npm run typecheck -w <espace>`
  (`@cashless/api` ou `@cashless/back-office`) ; lis le **code de sortie**, jamais à travers `| tail`.
- Lot qui touche `openapi.yaml` : `node tools/contract-stability/check.mjs`, `check-baseline-decision.mjs`,
  `node --test tools/contract-stability/check.test.mjs tools/contract-stability/check-baseline-decision.test.mjs tools/contract-stability/x-roles/x-roles.test.mjs`.
- `align-lane.sh` (même préfixe `MISSION=… FEAT=…`) avant `move-task`, sans `--force`.
- Commit : messages en français, préfixe `feat(14h)`, `test(14h)`, `docs(14h)`, ligne
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Rapport (fin de lot)

Fichiers touchés, tests lancés avec leur résultat (commande exacte et code de sortie), écarts au prompt ou à
`interfaces-lots.md` (avec la raison), points à relire par une personne, et tout écart de sécurité **non codé**.

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Contrat (4 opérations, 2 `x-roles`), base de stabilité, types, relais, aide de retrait, ADR et points ouverts | — |
| WP02 | API : `listMerchantEvents` ; ventes et relevé du commerçant vérifiés bornés | WP01 |
| WP03 | API : portée `EVENT` du superviseur sur les terminaux ; `listEventBlockedVendors` | WP01 |
| WP04 | API : `listAuditEvents` ; `getPlatformIdentitySettings` | WP01 |
| WP05 | Back-office commerçant : Mes événements, MCH-01, MCH-02, MCH-07 | WP01 |
| WP06 | Back-office superviseur : SUP-01, SUP-03, SUP-04, SUP-07 | WP01 |
| WP07 | Back-office : journal d'audit COM-06 (filtres, pages, CSV) | WP01 |
| WP08 | Back-office : Mon compte COM-07, Identité et SMS PLT-09 | WP01 |
| WP09 | Carte des écrans, matrice `x-roles` et balayages, vérification d'ensemble | WP02 à WP08 |
