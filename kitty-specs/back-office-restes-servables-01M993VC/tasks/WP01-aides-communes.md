---
work_package_id: WP01
title: 'Aides communes : comptage borné, CSV, barres horaires'
dependencies: []
requirement_refs:
- NFR-001
- NFR-003
- NFR-005
planning_base_branch: feat/back-office-restes
merge_target_branch: feat/back-office-restes
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-restes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-restes unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-restes-servables-01M993VC
base_commit: 73b256d489dc0091b5d96dd77fc4694d2a35d16a
created_at: '2026-12-08T02:18:09.169423+00:00'
subtasks: [T001, T002, T003, T004, T005]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-08T02:09:29Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/lib/
create_intent:
- apps/back-office/src/lib/api/bounded-count.ts
- apps/back-office/src/lib/csv.ts
- apps/back-office/src/lib/hourly.ts
- apps/back-office/src/components/hourly-bars.tsx
- apps/back-office/test/ui/shared/bounded-count.test.tsx
- apps/back-office/test/ui/shared/csv.test.ts
- apps/back-office/test/ui/shared/hourly.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/lib/api/bounded-count.ts
- apps/back-office/src/lib/csv.ts
- apps/back-office/src/lib/hourly.ts
- apps/back-office/src/components/hourly-bars.tsx
- apps/back-office/src/i18n/common.*.json
- apps/back-office/test/ui/shared/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 — Aides communes : comptage borné, CSV, barres horaires

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite **`docs/passation-bo14g/fiche-implementation.md`** (règles communes, commandes), ce
prompt, puis seulement :

- `kitty-specs/back-office-restes-servables-01M993VC/research.md` (R1 à R3) et `data-model.md` ;
- `apps/back-office/src/lib/api/use-cursor-list.ts`, `bff-client.ts` (`bffGet`), `types.ts` (`CursorPage`) ;
- `apps/back-office/src/features/events/zoned.ts` (fuseaux) et `src/components/date-time.tsx` ;
- `apps/back-office/src/i18n/common.fr.json` et `src/lib/i18n/index.tsx` (`useCommonT`, `useT`).

## Branch Strategy

Planification et fusion : `feat/back-office-restes`. Worktree alloué par lane (`lanes.json`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-restes-servables-01M993VC`.

## Objective

Livrer trois aides pures et un composant, sans dépendance nouvelle, que WP02 (export), WP03 (graphique, comptages) et
WP04 (comptages) importent. Aucun écran n'est modifié ici.

## Subtask T001 — `boundedCount` (`src/lib/api/bounded-count.ts`)

**But** : compter les éléments d'une liste paginée par curseur sans opération de comptage au contrat (R3), plafonné.

```ts
export const PAGE = 50;
export const MAX_PAGES = 10; // plafond 500 (NFR-001)
export interface BoundedCount { count: number; capped: boolean }
export async function boundedCount(op: BffOperationId, params: Record<string, string | number | undefined>): Promise<BoundedCount>;
export async function boundedItems<T>(op: BffOperationId, params: …): Promise<{ items: T[]; capped: boolean }>;
export function useBoundedCount(op, params, { enabled }?): UseQueryResult<BoundedCount>;
export function useBoundedItems<T>(op, params, { enabled }?): UseQueryResult<{ items: T[]; capped: boolean }>;
```

- Boucle : `bffGet<CursorPage<T>>(op, { ...params, limit: PAGE, cursor })` ; s'arrête quand `has_more` est faux ou
  `next_cursor` absent ; au plus `MAX_PAGES` lectures. `capped = true` si la 10e page a encore `has_more`.
- `boundedCount` = `boundedItems(...).items.length` + `capped`. Les deux sont **séquentielles** (le curseur l'impose).
- Hooks : `useQuery` avec `queryKey: ['bounded', op, params]`, `staleTime` 30 s ; `enabled` transmis.
- Une erreur d'une page fait échouer l'ensemble (pas de chiffre partiel présenté comme juste).
- Aide d'affichage : `formatBounded({count, capped}, t)` → `"500 ou plus"` quand `capped` (clé commune
  `bounded.atLeast` : `"{count} ou plus"` / `"{count} or more"`).

## Subtask T002 — CSV (`src/lib/csv.ts`) [P]

**But** : sérialiser les lignes affichées (R2, NFR-003).

```ts
export interface CsvColumn<T> { header: string; value: (row: T) => string | number | null | undefined }
export function toCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[], { separator }: { separator: ';' | ',' }): string;
export function csvSeparatorFor(locale: string): ';' | ','; // fr, es, it, pt → ';' ; en → ','
export function downloadCsv(filename: string, content: string): void; // Blob text/csv;charset=utf-8, BOM ﻿
```

- RFC 4180 : fin de ligne `\r\n` ; une cellule contenant le séparateur, `"`, `\r` ou `\n` est entourée de `"` et ses
  `"` doublés.
- **Anti-injection de formules** (OWASP) : une cellule texte qui commence par `=`, `+`, `-`, `@`, tabulation ou `\r`
  est préfixée d'une apostrophe `'`. Les **nombres** (type `number`) ne sont pas préfixés (un montant négatif reste
  un nombre). `null`/`undefined` → cellule vide.
- `downloadCsv` : `URL.createObjectURL(new Blob(['﻿' + content], …))`, ancre temporaire `download`, puis
  `URL.revokeObjectURL`. Aucun envoi réseau.

## Subtask T003 — Regroupement horaire (`src/lib/hourly.ts`) [P]

```ts
export interface HourlyBucket { hourStart: string; amountMinor: number; count: number }
export function hourlyBuckets(sales: readonly { occurred_at: string; amount: number; status: string }[], timeZone?: string): HourlyBucket[];
```

- Ne garde que `status === 'VALID'` (les ventes annulées `REVERSED` sont exclues du montant — corrige `data-model.md`
  qui disait `COMPLETED` : le contrat dit `VALID`/`REVERSED`).
- Heure de début dans le fuseau de l'événement (`Intl.DateTimeFormat` avec `timeZone`, parties `year…hour`) ; fuseau
  absent ou invalide → UTC. `hourStart` au format `YYYY-MM-DDTHH:00` (heure locale de l'événement, sans décalage).
- Trie par heure ; **remplit les heures vides** entre la première et la dernière (montant 0) pour un axe continu, au
  plus 168 seaux (7 jours) — au-delà, regrouper ne change pas : couper aux 168 dernières heures.

## Subtask T004 — `HourlyBars` (`src/components/hourly-bars.tsx`)

**But** : histogramme SVG accessible (R1, NFR-005), sans bibliothèque, sans attribut `style`.

```tsx
export function HourlyBars(props: { buckets: HourlyBucket[]; capped: boolean; timeZoneKnown: boolean; title: string }): JSX.Element;
```

- `<figure>` avec `<svg role="img" aria-labelledby=…>` + `<title>` (résumé : nombre d'heures, heure du pic, total) ;
  barres `<rect>` dont la hauteur est proportionnelle au maximum ; classes Tailwind (`fill-ink`, `fill-line`) ; largeur
  par `viewBox` (100 % de la carte), aucune taille en pixels fixée par `style`.
- Repli lisible : `<details>` « Voir les chiffres » contenant un `<table>` (heure, nombre, montant via `<Uv>`).
- Mentions sous le graphique (textes communs) : `hourly.capped` (« Ventes les plus récentes seulement : plafond de
  500 ventes lues ») si `capped` ; `hourly.utc` (« Heures en UTC : fuseau de l'événement inconnu ») si
  `!timeZoneKnown` ; état vide `hourly.empty` (« Aucune vente sur la période ») si aucun seau.
- Textes dans `src/i18n/common.{fr,en}.json` (es, it, pt facultatifs). Clés : `bounded.atLeast`, `hourly.empty`,
  `hourly.capped`, `hourly.utc`, `hourly.table`, `hourly.col.hour`, `hourly.col.count`, `hourly.col.amount`,
  `hourly.summary` (`"{hours} heures, pic à {peak}, {count} ventes"`), `csv.export` (« Exporter en CSV »),
  `csv.capped` (« Export limité aux {count} lignes chargées »).

## Subtask T005 — Tests (`test/ui/shared/`)

- `bounded-count.test.tsx` : relais simulé (même technique que `test/ui/events/events.test.tsx`) ; 3 pages puis fin →
  `{count:120, capped:false}` ; 11 pages disponibles → 10 lectures exactement, `capped:true` ; erreur à la page 2 →
  rejet ; `formatBounded`.
- `csv.test.ts` : guillemets et séparateurs, `\r\n`, `=SUM(A1)` → `'=SUM(A1)`, `-5` (nombre) inchangé, `"-5"` (texte)
  préfixé, `null` vide, `csvSeparatorFor('fr'|'en'|'pt')`.
- `hourly.test.tsx` : fuseau `Africa/Dakar` vs `Europe/Paris` (heure différente), `REVERSED` exclu, heures vides
  remplies, fuseau invalide → UTC ; rendu de `HourlyBars` : `role="img"`, tableau de repli, mentions `capped`/`utc`,
  état vide ; **aucun attribut `style`** dans le HTML rendu (`container.innerHTML` ne contient pas `style=`).

Commande : `cd apps/back-office && npx jest test/ui/shared test/ui/i18n-translations.test.ts test/ui/i18n-keys.test.ts`.

## Definition of Done

- Les quatre fichiers et trois tests existent ; tests verts ; lint et typecheck du back-office à 0.
- Aucune dépendance ajoutée ; aucun écran modifié ; aucun `style=`.

## Risques et consignes au relecteur

- Vérifier le plafond (10 lectures au plus) et que `capped` n'est vrai que si des données restent.
- Vérifier l'anti-injection et que les nombres ne sont pas transformés en texte.
- Vérifier le repli UTC et sa mention.
