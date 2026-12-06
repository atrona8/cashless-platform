---
work_package_id: WP02
title: Composants communs restylés et nouveaux
dependencies: [WP01]
requirement_refs:
- FR-007
- FR-008
- FR-010
- FR-019
- NFR-005
planning_base_branch: feat/back-office-maquettes-v2
merge_target_branch: feat/back-office-maquettes-v2
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-maquettes-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-maquettes-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-maquettes-v2-01M95XY3
base_commit: 2042cb0bb08c50e8b654a86f3c28527d6133a220
created_at: '2026-12-06T16:10:23.743704+00:00'
subtasks: [T006, T007, T008, T009, T010, T011]
phase: Phase 2 - Composants
agent: claude
history:
- timestamp: '2026-12-06T16:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/components/
create_intent:
- apps/back-office/src/components/ui/key-figures.tsx
- apps/back-office/src/components/ui/tabs.tsx
- apps/back-office/src/components/ui/key-value.tsx
- apps/back-office/src/components/ui/list-row.tsx
- apps/back-office/test/ui/socle/components-v2.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/components/ui/button.tsx
- apps/back-office/src/components/ui/card.tsx
- apps/back-office/src/components/ui/table.tsx
- apps/back-office/src/components/ui/input.tsx
- apps/back-office/src/components/ui/label.tsx
- apps/back-office/src/components/ui/textarea.tsx
- apps/back-office/src/components/ui/banner.tsx
- apps/back-office/src/components/ui/badge.tsx
- apps/back-office/src/components/ui/spinner.tsx
- apps/back-office/src/components/ui/key-figures.tsx
- apps/back-office/src/components/ui/tabs.tsx
- apps/back-office/src/components/ui/key-value.tsx
- apps/back-office/src/components/ui/list-row.tsx
- apps/back-office/src/components/page-header.tsx
- apps/back-office/src/components/data-table.tsx
- apps/back-office/src/components/empty-state.tsx
- apps/back-office/src/components/error-banner.tsx
- apps/back-office/src/components/load-more.tsx
- apps/back-office/src/components/not-found.tsx
- apps/back-office/src/components/access-denied.tsx
- apps/back-office/src/components/reauth-prompt.tsx
- apps/back-office/src/components/download-link.tsx
- apps/back-office/src/components/write-dialog.tsx
- apps/back-office/src/components/require-operation.tsx
- apps/back-office/test/ui/socle/button.test.tsx
- apps/back-office/test/ui/socle/write-dialog.test.tsx
- apps/back-office/test/ui/socle/components-v2.test.tsx
- apps/back-office/test/ui/shell/components.test.tsx
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 — Composants communs

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite `docs/passation-bo14c/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0, §1, §2, §4 et §8 ; `<M>/spec.md` : FR-007, FR-008, FR-010, FR-019, NFR-004, NFR-005 ;
- `docs/maquettes-backoffice-v2/html/styles.css` lignes 66 à 200 (`.ph`, `.btn`, `.box`, `.figs`, `.tw`, `.lrow`,
  `.st-*`, `.tabs`, `.dl`, `.note`, `.modal`) ;
- PNG de référence : `docs/maquettes-backoffice-v2/png/ORG-03.png` (chiffres clés, cartes), `COM-04.png` (onglets,
  tableau), `ORG-16.png` (liste clé-valeur), `ORG-12.png` (fenêtre) ;
- le code des composants listés dans `owned_files` et leurs tests actuels.

## Objective

Restyler les composants partagés pour que les 22 pages prennent l'apparence des maquettes **sans être modifiées**, et
ajouter les quatre composants nouveaux dont les lots d'écrans ont besoin. L'API de chaque composant existant est
gardée (interfaces §0.5) : seules des propriétés facultatives s'ajoutent.

## Branch Strategy

- Planification et fusion : `feat/back-office-maquettes-v2`. Dépend de WP01 : fusionne d'abord sa lane avec le script
  de la fiche commune (`merge-deps.sh`), puis lance `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-maquettes-v2-01M95XY3`.

## Subtask T006 — `Button`, `Badge`, `Banner`

- `Button` : rendu du tableau d'interfaces §4. Ajoute la variante `ok` et `icon?: IconName` (l'icône se place avant
  le texte, en 16 px). Garde `forwardRef`, `type="button"` par défaut et les variantes existantes avec leurs noms.
  `disabled` donne une opacité de 45 % et le curseur `not-allowed`.
- **L'or n'est jamais une variante de bouton** (§0.3).
- `Badge` devient l'état en mot coloré : aucun fond, aucun bord, aucune pastille, texte coloré en `font-semibold`.
  Ajoute le ton `gold` et l'alias `export const StatusWord = Badge`. Garde l'export `BadgeTone` en y ajoutant
  `'gold'`.
- `Banner` : `.note`, icône à gauche (`info`, `triangle-alert`, `circle-x`, `circle-check`, `info`), tons selon
  interfaces §4. Garde `role` et `aria-live` tels qu'ils sont aujourd'hui.

## Subtask T007 — `Card`, `Table`, champs, `Spinner`

- `Card` (et ses sous-composants actuels) : `bg-surface border border-line rounded-r2`. En-tête avec `px-[18px]
  py-[14px] border-b border-line` et titre en 15 px `font-semibold`. Corps en `px-[18px] py-4`. Pied à droite, avec
  une bordure haute.
- `Table` : en-tête de 13 px en `text-ink2 font-medium`, fond `surface`, lignes de 44 px séparées par `border-line`,
  survol `bg-sunk`. Les montants alignés à droite gardent `tabular-nums`.
- `Input` et `Textarea` : hauteur 36 px, `border-line2`, `rounded-r`, focus `border-ink`. Les attributs `aria-*` sont
  inchangés. `Label` : 13 px, `text-ink2`, `font-medium`.
- `Spinner` : trait `ink3`, avec le texte d'accessibilité inchangé.

## Subtask T008 — En-tête de page et composants d'état

- `PageHeader` : `.ph`. Ajoute `back?: { href; label }`, qui affiche un lien retour `arrow-left` au-dessus du titre.
  `h1` en 24/30 `font-semibold`.
- `DataTable`, `EmptyState`, `ErrorBanner`, `LoadMore`, `NotFound`, `AccessDenied`, `DownloadLink`,
  `RequireOperation` : classes seulement. `ErrorBanner` s'appuie sur `Banner` ton `bad`. `EmptyState` : texte
  `ink2`, centré, dans la carte.
- Ne touche à **aucune** condition, aucun hook, aucun appel.

## Subtask T009 — `WriteDialog` et `ReauthPrompt`

- La fenêtre est `.modal` : `bg-surface rounded-r2`, largeur 520 px, en-tête et pied comme `Card`. Le fond assombri est
  `.scrim` : `bg-ink/40`.
- La structure ARIA (`role="dialog"`, `aria-modal`, titre lié, focus initial, Échap), la clé d'idempotence, l'état
  `pending`, les erreurs et la reprise après réauthentification sont **intouchables** : `git diff` ne doit montrer que
  des `className` et du balisage de présentation. En mode `destructive`, le bouton de confirmation utilise la variante
  `destructive`.
- Mets à jour `test/ui/socle/write-dialog.test.tsx` seulement si une attente porte sur une classe. Les tests de
  comportement restent identiques.

## Subtask T010 — Composants nouveaux

Signatures exactes : interfaces §4.

- `KeyFigures` : grille de 2 à 5 colonnes (classes `grid-cols-2` à `grid-cols-5` choisies selon `items.length`,
  **jamais** de variable CSS en ligne). Valeur en `font-figures` 24/32, libellé en 13 px `ink2`, aide en 12,5 px `ink3`.
  Rendu en `<dl>` : `dt` pour le libellé, `dd` pour la valeur.
- `Tabs` :
  - si `onSelect` est fourni : `role="tablist"`, des boutons `role="tab"`, `aria-selected`, flèches gauche et droite ;
  - sinon : `<nav aria-label>` avec des liens et `aria-current="page"` sur l'onglet courant.

  Souligné `ink` de 2 px sur l'onglet courant, compteur facultatif en `ink3`.
- `KeyValueList` : variante `dl` (grille de deux colonnes) ou `rows` (`.kv`, valeur à droite en `font-semibold`).
- `ListRow` : titre, sous-titre, partie droite, et chevron si `href` est fourni (lien `next/link`).

## Subtask T011 — Tests

- `test/ui/socle/components-v2.test.tsx` (nouveau) :
  - rendu et accessibilité des quatre composants nouveaux (rôles, `aria-selected`, flèches du `Tabs`, `dt`/`dd`) ;
  - `Badge` ton `gold` ;
  - `Button` `ok` avec une icône ;
  - `PageHeader` avec `back` ;
  - **aucun** attribut `style` dans les rendus.
- Mets à jour `test/ui/socle/button.test.tsx` et `test/ui/shell/components.test.tsx` seulement pour l'apparence. WP01
  a peut-être déjà retouché une attente de format : garde sa version.
- Lance `npx jest test/ui` complet dans la lane. Les tests des écrans (approvals, devices…) doivent rester verts
  **sans** modification. Si l'un casse sur une classe, signale-le au lot propriétaire par la note, sans le corriger.

## Points de sécurité

- `WriteDialog` et `RequireOperation` portent des comportements de sécurité : écriture unique, réauthentification
  récente, action masquée pour un rôle sans droit. Le diff ne doit toucher que la présentation (FR-019).

## Definition of Done

- `typecheck`, `jest` (tout `test/ui`) et `eslint` propres. Aucune couleur `slate`, `blue`, `amber`, `green-…` ou
  `red-…` de Tailwind ne reste dans les fichiers du lot (jetons seulement).
- Note du lot : propriétés ajoutées, tests d'écran qui dépendaient d'une classe.

## Ce que le relecteur doit casser

- Une propriété retirée ou renommée, qui casse la compilation d'un écran.
- Le diff de `write-dialog.tsx` ou `require-operation.tsx` qui touche autre chose que des classes.
- L'or utilisé sur un bouton ; un `Badge` avec un fond ou une pastille ronde.
- `Tabs` inutilisable au clavier ; `KeyFigures` qui pose `style` pour le nombre de colonnes.
