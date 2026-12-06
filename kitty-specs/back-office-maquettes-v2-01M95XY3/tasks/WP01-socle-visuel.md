---
work_package_id: WP01
title: Socle visuel, jetons, polices, icônes, formats
dependencies: []
requirement_refs:
- FR-001
- FR-009
- FR-013
- NFR-002
- NFR-004
- C-002
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-maquettes-v2-01M95XY3
base_commit: d046ad7ee0cc10dda1d277d4fa4f12110ddc796a
created_at: '2026-12-06T15:55:16.250814+00:00'
subtasks: [T001, T002, T003, T004, T005]
phase: Phase 1 - Socle
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/app/
create_intent:
- apps/back-office/src/app/fonts/OFL.txt
- apps/back-office/src/components/ui/icon.tsx
- apps/back-office/src/components/ui/icons/LICENSE-lucide.txt
- apps/back-office/test/ui/socle/icon.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/app/globals.css
- apps/back-office/src/app/layout.tsx
- apps/back-office/src/app/fonts/**
- apps/back-office/src/components/ui/icon.tsx
- apps/back-office/src/components/ui/icons/**
- apps/back-office/src/lib/format.ts
- apps/back-office/src/components/money.tsx
- apps/back-office/src/components/date-time.tsx
- apps/back-office/src/components/uv.tsx
- apps/back-office/test/ui/shell/format.test.ts
- apps/back-office/test/ui/socle/icon.test.tsx
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 — Socle visuel

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis
seulement :

- `<M>/interfaces.md` §0, §1, §2, §3 et §8 (ligne WP01, retouches permises) ;
- `<M>/research.md` R-01, R-02, R-03, R-07 ; `<M>/spec.md` : FR-001, FR-009, FR-010, FR-013, NFR-002, NFR-004, C-002 ;
- `docs/maquettes-backoffice-v2/tokens.json`, `docs/maquettes-backoffice-v2/html/styles.css` (lignes 1 à 30),
  `docs/maquettes-backoffice-v2/html/fonts/` ;
- code actuel : `<A>/src/app/{globals.css,layout.tsx}`, `<A>/src/lib/format.ts`, `<A>/src/components/{money,date-time,uv}.tsx`,
  `<A>/test/ui/shell/format.test.ts`, `<A>/src/server/security/csp.ts` (lecture seule).

## Objective

Poser une seule fois les valeurs des maquettes PC v2 : jetons de couleur, rayons, espacements, polices Public Sans et
Outfit, icônes Lucide, formats des montants et des dates. Les autres lots consomment ce socle. Aucun écran n'est
réorganisé ici, et aucune dépendance n'est ajoutée.

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Le worktree est alloué par lane (`lanes.json`). Aucune
  dépendance.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T001 — Jetons `@theme`

- **Fichier** : `<A>/src/app/globals.css`. Garde `@import 'tailwindcss';`, puis ajoute un bloc `@theme` avec les
  variables du tableau de `interfaces.md` §1 (couleurs `--color-*`, rayons `--radius-r` et `--radius-r2`, polices
  `--font-sans` et `--font-figures`). Tailwind v4 produit alors `bg-ink`, `text-ink2`, `border-line`, `rounded-r2`,
  `font-figures`, etc.
- Retire `:root { --background … --primary-foreground }` et la règle `body` actuelle. Écris
  `body { @apply bg-canvas text-ink font-sans; font-size: 14px; line-height: 20px; }`.
- Ajoute `@layer base { :focus-visible { outline: 2px solid var(--color-ink); outline-offset: 2px; } }`.
- N'ajoute **aucune** classe de composant ici : chaque lot porte ses classes, sauf les deux blocs balisés prévus pour
  WP05 et WP06 (interfaces §7). Laisse en fin de fichier un commentaire
  `/* Blocs réservés : stub (WP05), track (WP06) */`.
- **Contraste** : vérifie `ink3` (#6E6E76) sur `surface` et sur `canvas` (≥ 4,5:1 pour du texte de 14 px). Si le ratio
  est sous le seuil, garde la valeur, signale-le dans la note du lot et réserve `ink3` au texte de 18 px et plus. Ne
  change pas une valeur des maquettes sans le dire.

## Subtask T002 — Polices

- Copie les 7 woff2 de `docs/maquettes-backoffice-v2/html/fonts/` vers `<A>/src/app/fonts/` (mêmes noms). Ajoute
  `OFL.txt`, la licence SIL Open Font License 1.1 avec les copyrights « Public Sans » (USWDS) et « Outfit » (The
  Outfit Project Authors), et une ligne de provenance : paquet des maquettes du 04/12/2026.
- `<A>/src/app/layout.tsx` : `import localFont from 'next/font/local'`. Deux appels :
  - `publicSans` : poids 400, 500, 600 et 700 (`style: 'normal'`), variable `--font-public-sans` ;
  - `outfit` : poids 500, 600 et 700, variable `--font-outfit`.

  Pour les deux : `display: 'swap'` et `fallback: ['system-ui', 'sans-serif']`. Pose
  `className={`${publicSans.variable} ${outfit.variable}`}` sur `<html>`. Ne touche à rien d'autre dans `layout.tsx`
  (nonce, `lang`, métadonnées).
- **CSP** : les fichiers sont servis sous `/_next/static/media`. Vérifie que `next/font/local` n'ajoute aucun attribut
  `style` en ligne : il produit une feuille de style, ce qui est compatible. N'ajoute **aucune** origine à la CSP et
  ne modifie ni `csp.ts` ni `middleware.ts`. Le test `test/server/security/csp.test.ts` doit passer sans retouche.

## Subtask T003 — Icônes

- Crée `<A>/src/components/ui/icons/<nom>.tsx` pour chaque nom de `IconName` (interfaces §2). Recopie les éléments
  SVG (`path`, `circle`, `rect`, `line`, `polyline`) depuis Lucide : source lucide.dev, version courante, aucun paquet
  installé. Chaque fichier exporte une fonction qui renvoie les **enfants** du SVG (fragment), sans balise `<svg>`.
- En-tête de chaque fichier : `// Lucide (ISC) — https://lucide.dev — tracé recopié, voir LICENSE-lucide.txt`.
  `LICENSE-lucide.txt` contient le texte ISC de Lucide.
- `<A>/src/components/ui/icon.tsx` expose `Icon` avec la signature d'interfaces §2 :
  `<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2}
  strokeLinecap="round" strokeLinejoin="round">`. Par défaut `size` vaut 18. **Aucun** attribut `style`.
- Test `<A>/test/ui/socle/icon.test.tsx` :
  - chaque nom produit un `<svg>` avec au moins un enfant ;
  - `aria-hidden="true"` sans `label`, `role="img"` et `aria-label` avec `label` ;
  - aucun élément du rendu ne porte d'attribut `style`.

## Subtask T004 — Formats

- `<A>/src/lib/format.ts`, selon interfaces §3 :
  - `formatMoney`, XOF : nombre entier par `Intl` avec la locale actuelle (`fr-SN` ou `en-GB`). Pour un montant
    négatif, formate la valeur absolue et préfixe U+2212. Suffixe ` FCFA`. Autres devises : `Intl` comme
    aujourd'hui, mais remplace le tiret ASCII du signe par U+2212.
  - `formatUv` : signe U+2212 pour un négatif, le reste inchangé.
  - `formatDateTime(iso, tz, locale)` : jour sans zéro, mois court, heure sur 24 h. En français
    `4 déc., 10:12`, en anglais `4 Dec, 10:12` (construit avec `formatToParts` pour maîtriser la ponctuation). Année
    ajoutée si elle diffère de l'année courante dans le même fuseau. Sans `tz` : fuseau du navigateur et nom court du
    fuseau, comme aujourd'hui.
  - Nouvelle `formatDate(iso, tz, locale)` : `4 décembre 2026` ou `4 December 2026`.
- `Money` : propriété facultative `figures?: boolean`, qui ajoute `font-figures`. Garde `tabular-nums`.
- `DateTime` : propriété facultative `long?: boolean`, qui utilise `formatDate`. Le reste est inchangé.
- `Uv` : aucun changement de propriétés.

## Subtask T005 — Tests

- `<A>/test/ui/shell/format.test.ts` : réécris les attentes de format (fr et en), avec au moins :
  - `0`, `1184500`, `-2000` en XOF ;
  - un montant de 10 chiffres ;
  - une autre devise négative ;
  - une date de l'année courante et une de l'année précédente, dans le fuseau `Africa/Dakar` ;
  - `formatDate`.

  Compare des chaînes exactes contenant les caractères Unicode attendus. Pour les rendre visibles, écris-les avec
  ` `, ` ` et `−`.
- Lance ensuite `npx jest test/ui` dans la lane. Corrige **seulement** les attentes de format que ton changement
  casse dans `test/ui/finance/{finance,reconciliation-export,statement-writes}.test.tsx` (retouche permise,
  interfaces §8) et `test/ui/shell/components.test.tsx`. Pour ce dernier, ajuste seulement l'attente de format et
  préviens WP02 par la note du lot. Toute autre casse se signale sans être corrigée.

## Points de sécurité

- La CSP ne change pas. Un attribut `style` ajouté casserait l'affichage en production, puisque le style serait bloqué
  par le navigateur.
- Aucune ressource n'est chargée depuis une autre origine. Aucune dépendance n'est ajoutée : `package.json` reste
  inchangé.

## Definition of Done

- `typecheck`, `jest` et `eslint` propres dans la lane (interfaces §9). Le test de la CSP est vert sans modification.
- `package.json` et `package-lock.json` sont inchangés.
- Note du lot : ratio de contraste de `ink3`, tests retouchés hors répartition (fichier et ligne), icônes ajoutées
  ou manquantes.

## Ce que le relecteur doit casser

- Un attribut `style` dans une icône ou dans la mise en page racine. Une police servie depuis une autre origine.
- `-2000` rendu avec un tiret ASCII ; `FCFA` séparé par une espace ordinaire (retour à la ligne possible) ; date d'une
  autre année sans l'année ; fuseau ignoré.
- Contraste de `ink3` non vérifié ; anciennes variables `--primary` encore utilisées quelque part.
- Fichier hors répartition modifié sans être signalé.
