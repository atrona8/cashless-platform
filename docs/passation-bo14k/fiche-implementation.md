# Fiche commune : implémentation et relecture des lots (back-office, finition, mission 14k)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform`, noté `<R>`.
- **Mission** : `back-office-finition-01M9DCFY`, notée `<M>` pour `<R>/kitty-specs/back-office-finition-01M9DCFY`.
- **Branche** : planification et fusion sur `feat/back-office-finition` (PR vers `main`).
- **Nature** : back-office surtout ; **quatre opérations ajoutées au contrat** (décision du porteur du 09/12/2026, ADR-330) :
  `listPlatformAdmins`, `revokePlatformAdmin` (réauthentification, refus sur soi et sur le dernier), `listKycVerifications`
  (`OPERATOR_ADMIN` de son prestataire, `ORGANIZER_ADMIN` d'un événement de son organisateur, 4 derniers caractères de
  la pièce seulement), `listCashDeposits`. **Aucun autre droit élargi.** Formes : `<M>/contracts/interfaces-lots.md`,
  `<M>/contracts/contract-additions.md`, `<M>/data-model.md`.
- **Règle 1 de `CLAUDE.md`** : tout écart qui élargit un droit, retire ou reporte un contrôle, ou expose une valeur
  sensible n'est **pas codé** : il est décrit dans le rapport (risque, options) et l'orchestrateur le soumet au porteur.

Ne relis pas `CLAUDE.md`, le `README` ni la `SPECIFICATION` en entier : l'essentiel est ici, dans
`interfaces-lots.md` et dans le prompt du lot. **Toute commande `spec-kitty` se lance avec `LC_ALL=C LANG=C`.** Un
hook local recopie le début de chaque commande shell entre guillemets doubles : évite les guillemets doubles dans les
100 premiers caractères d'une commande (sinon `unmatched "`), passe par un petit script si besoin.

## Démarrer

1. `cd <R> && LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission back-office-finition-01M9DCFY`
   (relecture : `review`). **Prends le lot (claim) avant ton premier commit.**
2. Travaille **uniquement** dans le worktree de la lane : `<R>/.worktrees/back-office-finition-01M9DCFY-lane-x`.
   `cd <lane> || exit 1` avant toute commande. Aucun `git checkout`, `switch` ni `stash` dans le checkout principal.
3. Lane dépendante d'autres lanes : depuis `<R>`,
   `MISSION=back-office-finition-01M9DCFY FEAT=feat/back-office-finition bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>`.
4. Dans la lane : `npm ci --prefer-offline --no-audit --no-fund` à la racine, une fois. **Aucune dépendance ajoutée**
   (seul WP19 ajoute `@axe-core/playwright`).

## Base de test (API)

- Base du lot : `PGDATABASE=cashless_wpXX` (XX = numéro du lot) ; `apps/api/test/support/db.ts` en déduit toutes les
  URL. Préparer : `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh`. Jamais `cashless_test`.
- Tests du lot seulement, en série (`--runInBand`). L'orchestrateur lance la matrice `x-roles` complète, les balayages
  d'isolement complets et la CI (GitHub).

## Précisions de l'analyse (rapport `<M>/analysis-report.md`)

- **WP09, SUP-04** : les numéros manquants d'un terminal se lisent au back-office par les anomalies `SEQ_GAP` du
  terminal (`listAnomalies`, filtre par type et terminal) ; pas de lecture dédiée.
- **WP12** : valeur héritée = versions des niveaux supérieurs déjà lues par l'écran de configuration ; au niveau
  événement, `getResolvedEventConfig`.
- **Dette de traduction** : `apps/back-office/scripts/i18n-dette.json` n'appartient qu'à WP01 ; les autres lots n'y
  écrivent jamais. Sa suppression finale est faite par l'orchestrateur à la consolidation.
- Noms des dossiers nouveaux (font foi sur `plan.md`) : `features/superadmins/` (PLT-10), `features/desk-debt/`,
  `features/operator-admins/`, `features/fee-rules/`, `features/identity-checks/` (OPE-15, ORG-21),
  `features/cash-deposits/`, `features/reconciliation/`, `features/customer-wallet/`, `features/psp-selection/`.

## Règles communes

- API : NestJS existant ; requêtes paramétrées ; `ProblemException('NOT_FOUND')` hors périmètre ; aucune colonne de
  chaîne d'audit lue ; aucun nom de rôle `cashless_*` dans une migration (droits dans `post-roles.sql`).
- Back-office : composants existants (`src/components/**`, `ui/**`) et ceux de WP01 (`Combobox`, `SidePanel`,
  `DateField`) ; **aucun attribut `style`** (CSP) ; classes Tailwind du projet ; lectures par `useQuery` + `bffGet` ou
  `useCursorList` ; droits par `useStaff().can(op)` ; refus de l'API affichés par `messageForFailure`. Pas de saisie
  libre d'une valeur connue (liste de choix) ; fragment d'inventaire `test/ui/field-inventory/wpXX.json` par lot d'écran.
- Langues : `interfaces-lots.md` § 4 (dossier nouveau : cinq langues ; lot noté `"*"` : fr et en) ; glossaire
  `docs/i18n/glossaire.md` (WP01).
- Vérifie avant de rendre : `npx eslint <fichiers du lot>` depuis la racine de la lane ; `npm run typecheck -w <espace>` ;
  lis le **code de sortie**, jamais à travers `| tail`.
- Lot qui touche `openapi.yaml` : `node tools/contract-stability/check.mjs`, `check-baseline-decision.mjs`,
  `(cd tools/contract-stability && node --test check.test.mjs check-baseline-decision.test.mjs x-roles/x-roles.test.mjs)`.
- `align-lane.sh` (même préfixe `MISSION=… FEAT=…`) avant `move-task`, sans `--force`.
- Commit : messages en français, préfixe `feat(14k)`, `test(14k)`, `docs(14k)`, ligne
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Rapport (fin de lot)

Fichiers touchés, tests lancés avec leur résultat (commande exacte et code de sortie), écarts au prompt ou à
`interfaces-lots.md` (avec la raison), points à relire par une personne, et tout écart de sécurité **non codé**.

## Lots

| Lot | Contenu | Dépend de |
|---|---|---|
| WP01 | Combobox, SidePanel, DateField ; dette `"*"` ; glossaire | — |
| WP02 | Contrat (4 opérations), stabilité, `x-roles`, types, relais BFF complet, tests figés, ADR-330, OP-N297 à N299 | — |
| WP03 | Base (0115, `post-roles.sql`, pgTAP) et API des administrateurs de la plateforme | WP02 |
| WP04 | API : identifications, dépôts ; isolement ; `x-roles` des 4 opérations | WP02, WP03 |
| WP05 | PLT-10, PLT-11 | WP01, WP02, WP03 |
| WP06 | OPE-13, OPE-17 | WP01, WP02 |
| WP07 | OPE-15, ORG-21, ORG-23 | WP01, WP02, WP04 |
| WP08 | OPE-16, ORG-22 | WP01, WP02 |
| WP09 | SUP-10, SUP-04 | WP01, WP02 |
| WP10 | Configurations de paiement (distinction, remplacement, choix par événement) | WP01, WP02 |
| WP11 | Journal d'audit (panneau, filtres, codes générés) | WP01 |
| WP12 | Configurations guidées (catalogue) | WP01 |
| WP13 | Menu, pages serveur, messages d'erreur (cinq langues) | WP05 à WP12 |
| WP14 | Inventaire (format, test) et listes : account à jurisdictions | WP01 |
| WP15 | Inventaire et listes : kyc à vendors | WP14 |
| WP16, WP17, WP18 | Traductions es, it, pt | WP13, WP14, WP15 |
| WP19 | Accessibilité (axe), mesures, couverture, contrôles de fin | WP16, WP17, WP18 |
