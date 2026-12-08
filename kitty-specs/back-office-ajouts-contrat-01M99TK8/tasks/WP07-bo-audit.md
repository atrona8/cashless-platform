---
work_package_id: WP07
title: "Back-office : journal d'audit (COM-06)"
dependencies: [WP01]
requirement_refs:
- FR-007
- FR-008
- NFR-004
- NFR-005
planning_base_branch: feat/back-office-ajouts-contrat
merge_target_branch: feat/back-office-ajouts-contrat
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ajouts-contrat. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ajouts-contrat unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ajouts-contrat-01M99TK8
base_commit: 14d3690f53503a329cf6a7ff29cbca9f622e01ad
created_at: '2026-12-08T10:35:16.285379+00:00'
subtasks: [T029, T030, T031, T032]
phase: Phase 3 - Back-office
agent: claude
history:
- timestamp: '2026-12-08T09:41:31Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/audit/
create_intent:
- apps/back-office/src/features/audit/audit-screen.tsx
- apps/back-office/src/features/audit/messages.fr.json
- apps/back-office/src/features/audit/messages.en.json
- apps/back-office/src/features/audit/messages.ts
- apps/back-office/src/app/[locale]/(staff)/audit/page.tsx
- apps/back-office/test/ui/audit/audit.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/audit/**
- apps/back-office/src/app/[locale]/(staff)/audit/**
- apps/back-office/test/ui/audit/**
role: implementer
tags: []
---

# Work Package Prompt: WP07 — Back-office : journal d'audit (COM-06)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14h/fiche-implementation.md`**,
**`contracts/interfaces-lots.md`** §1 (`listAuditEvents`, `AuditEvent`) et §4, ce prompt, puis seulement :

- `spec.md` US3, FR-007, FR-008, cas limites (volume, ligne sans acteur) ; ADR-327 (plateforme : ses lignes seulement) ;
- `src/lib/api/use-cursor-list.ts`, `src/lib/csv.ts`, `src/lib/api/bounded-count.ts` ;
- `src/features/sales/sales-list.tsx` et `use-sale-filters.ts` (modèle de filtres dans l'adresse et d'export CSV, 14g)
  et `test/ui/sales/` (relais simulé).

## Branch Strategy

Planification et fusion : `feat/back-office-ajouts-contrat`. Dépend de WP01 (`merge-deps.sh`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission back-office-ajouts-contrat-01M99TK8`.

## Objective

Lire le journal d'audit de son périmètre : liste par pages, filtres appliqués par l'API, détail d'une ligne, export
CSV des lignes chargées. L'écran ne juge d'aucun droit : l'API borne.

## Subtask T029 — Liste et filtres (`/[locale]/audit`)

- `useCursorList('listAuditEvents', filtres)` ; colonnes : date (`DateTime`), acteur (identifiant court ;
  « exploitation » si `actor_id` null), rôle (libellé commun `roles.*` si connu), action, type d'objet, identifiant
  d'objet, origine.
- Filtres dans l'adresse (comme les ventes) : période (`from`, `to` en UTC ISO depuis des champs date locaux), acteur
  (uuid validé côté client avant envoi), action, type d'objet, identifiant d'objet ; « Effacer les filtres ».
  Une valeur refusée par l'API (422) → message lisible sous les filtres.
- Mention en tête pour `PLATFORM_ADMIN` : « Journal de la plateforme : les actions des prestataires sont dans leur
  propre journal » (ADR-327).

## Subtask T030 — Détail d'une ligne

- Panneau ou `<details>` par ligne : avant et après (JSON indenté dans `<pre>`, tel quel, échappé par React), valideur,
  identifiant de requête, identifiant de ligne. Rien n'est caché ni réinterprété (décision de la spec).

## Subtask T031 — Export CSV

- Bouton « Exporter en CSV » : `toCsv` des **lignes chargées** avec les colonnes de l'écran (sans avant/après pour
  garder un fichier lisible — dis-le dans l'info-bulle — ou avec, en JSON compact : choisis, justifie dans le
  rapport) ; `csvSeparatorFor(locale)` ; anti-injection (déjà dans `toCsv`).
- Mention `csv.capped` si `has_more` : « Export limité aux N lignes chargées ». Jamais plus de 10 pages chargées
  automatiquement.

## Subtask T032 — Textes et tests

- `messages.{fr,en}.json` complets.
- `test/ui/audit/audit.test.tsx` : filtres transmis au relais (paramètres exacts) ; « exploitation » sans acteur ;
  détail avant/après affiché ; 422 → message ; export (contenu du CSV : en-têtes, une cellule `=1+1` préfixée,
  mention du plafond) ; mention de la plateforme ; aucun `style=`.
- Commande : `cd apps/back-office && npx jest test/ui/audit test/ui/i18n-translations.test.ts test/ui/i18n-keys.test.ts`.

## Definition of Done

- Tests verts ; typecheck du back-office à 0 ; eslint du lot à 0.

## Risques et consignes au relecteur

- Les filtres sont envoyés à l'API (aucun filtrage local d'une liste partielle présenté comme complet).
- Les valeurs avant/après sont rendues comme texte (aucun `dangerouslySetInnerHTML`).
