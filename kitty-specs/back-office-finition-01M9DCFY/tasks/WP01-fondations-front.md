---
work_package_id: WP01
title: 'Fondations du front : composants de saisie et dette par langue'
dependencies: []
requirement_refs:
- FR-015
- FR-022
- NFR-003
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-finition-01M9DCFY
base_commit: 49b935027036f1c815b769dd7f2b211bba7b053c
created_at: '2026-12-09T14:21:24.674851+00:00'
subtasks: [T001, T002, T003, T004, T005]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/components/ui/
create_intent:
- apps/back-office/src/components/ui/combobox.tsx
- apps/back-office/src/components/ui/side-panel.tsx
- apps/back-office/src/components/ui/date-field.tsx
- apps/back-office/src/components/ui/use-options.ts
- docs/i18n/glossaire.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/components/ui/combobox.tsx
- apps/back-office/src/components/ui/side-panel.tsx
- apps/back-office/src/components/ui/date-field.tsx
- apps/back-office/src/components/ui/use-options.ts
- apps/back-office/test/ui/components/**
- apps/back-office/scripts/i18n-lib.cjs
- apps/back-office/scripts/i18n-status.mjs
- apps/back-office/scripts/i18n-dette.json
- apps/back-office/test/ui/i18n-translations.test.ts
- docs/i18n/glossaire.md
role: implementer
tags: []
---
# Work Package Prompt: WP01 — Fondations du front : composants de saisie et dette par langue

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/research.md` R-02, R-06 ; `<M>/contracts/interfaces-lots.md` § 3 et § 4
- `apps/back-office/src/components/write-dialog.tsx` (piège de focus, Échap : même comportement pour le panneau)
- `apps/back-office/src/components/ui/input.tsx`, `label.tsx`, `features/staff/grant-role-dialog.tsx` (listes actuelles)
- `apps/back-office/scripts/i18n-lib.cjs`, `i18n-status.mjs`, `i18n-dette.json`, `test/ui/i18n-translations.test.ts`

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Poser les trois composants de saisie dont tous les écrans de la mission ont besoin, la dette de traduction par langue qui permet aux lots suivants d'ajouter des textes, et le glossaire des traductions.

## Subtasks

### T001 — Combobox

`src/components/ui/combobox.tsx`, interface exacte du § 3 des interfaces. Motif ARIA 1.2 « combobox avec listbox » :
`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant` ; flèches haut/bas, Entrée choisit, Échap
ferme sans changer la valeur, Tab quitte ; recherche par sous-chaîne insensible aux accents (`normalize('NFD')`) quand
`searchable` (vrai par défaut au-delà de 8 options) ; `onSearch` (déclenché après 250 ms) pour les listes servies par
l'API. États : `loading` (texte « Chargement… » annoncé par `aria-live`), `error` (message affiché, choix impossible),
liste vide (`emptyText`). **Jamais** de saisie libre comme valeur : le texte tapé ne sert qu'à filtrer. Styles : ceux
de `input.tsx` (classes Tailwind du projet, jetons clairs et sombres).
Tests (`test/ui/components/combobox.test.tsx`) : clavier complet, choix à la souris, filtre accentué, vide, erreur,
chargement, `required`, aucune valeur hors options après une frappe.

### T002 — SidePanel

`side-panel.tsx` : `role="dialog"`, `aria-modal`, titre relié (`aria-labelledby`), panneau à droite (`md` 32rem, `lg`
48rem, plein écran sous 768 px), fond `bg-scrim`, focus piégé, Échap ferme, focus rendu à l'élément qui l'a ouvert,
défilement interne. Tests : ouverture, Échap, Tab circulaire, retour du focus.

### T003 — DateField et useOptionsFrom

`date-field.tsx` : `<input type="date">` ou `datetime-local` avec `Label`, erreur reliée (`aria-describedby`),
`min`/`max`. `use-options.ts` : `useOptionsFrom(items, toOption)` mémoïsé, tri par libellé selon la langue
(`Intl.Collator`). Tests unitaires.

### T004 — Dette au niveau du lot de textes (cliquet préservé)

Dans `scripts/i18n-dette.json` (seul fichier de dette, **possédé par ce lot seulement** : aucun autre lot n'y écrit), un
lot de textes **traduit à 0 % dans une langue** s'écrit `"features/x/messages": { "es": "*", ... }` : toute clé de ce
lot, ancienne ou nouvelle, peut manquer dans cette langue. Les lots partiellement traduits gardent la liste exacte (cliquet
par clé). Convertir le fichier actuel (script ponctuel dans le scratchpad) ; `npm run i18n:status` doit donner les mêmes
pourcentages. `i18n-lib.cjs` : `checkDebt` accepte `"*"` ; **une clé nouvelle non traduite dans un lot qui n'est pas
noté `"*"` fait toujours échouer le test** ; une entrée déjà traduite (liste ou `"*"`) n'échoue plus le test mais est
signalée par `i18n:status` (`soldée : npm run i18n:status -- --solder`), car les lots de traduction de fin de mission ne
possèdent pas ce fichier ; `settleDebt` (`--solder`) ne fait que retirer. Mettre à jour
`test/ui/i18n-translations.test.ts` et prouver : une clé ajoutée en français seul dans un lot traduit (ex.
`features/supervision`) fait échouer ; la même dans un lot `"*"` passe. Phrase à reporter dans `CLAUDE.md` : l'écrire dans
le rapport (fichier hors propriété).

### T005 — Glossaire

`docs/i18n/glossaire.md` : tableau des ~60 termes métier (prestataire, organisateur, commerçant, festivalier, bracelet,
portefeuille, recharge, guichet, grand livre, rapprochement, redevance, configuration de paiement, approbation à deux,
réauthentification, jours fermés…) en fr, en, es, it, pt, avec une note d'usage (registre administratif, vouvoiement
pt-PT ou pt-BR : **pt-PT**, es neutre, it standard). Source des termes : `docs/01-product-overview.md` et les
`messages.fr.json` existants.

## Owned files

- `apps/back-office/src/components/ui/combobox.tsx`
- `apps/back-office/src/components/ui/side-panel.tsx`
- `apps/back-office/src/components/ui/date-field.tsx`
- `apps/back-office/src/components/ui/use-options.ts`
- `apps/back-office/test/ui/components/**`
- `apps/back-office/scripts/i18n-lib.cjs`
- `apps/back-office/scripts/i18n-status.mjs`
- `apps/back-office/scripts/i18n-dette.json`
- `apps/back-office/test/ui/i18n-translations.test.ts`
- `docs/i18n/glossaire.md`

## Definition of Done

- Composants livrés et testés (clavier, ARIA, états) ; aucun usage hors de ce lot n'est modifié
- Dette notée `"*"` pour les lots à 0 %, mêmes pourcentages qu'avant, cliquet prouvé sur un lot traduit et toléré sur un lot `"*"`
- Glossaire complet dans les cinq langues
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
