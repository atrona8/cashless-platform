---
work_package_id: WP16
title: 'Back-office : versements, jours fermés, redevance (F)'
dependencies:
- WP06
- WP15
- WP11
requirement_refs:
- FR-303
- FR-305
- NFR-007
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T085
- T086
- T087
- T088
phase: Phase 4 - Back-office
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/payouts/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/payouts/**
- apps/back-office/src/features/closed-days/**
- apps/back-office/src/features/royalty/**
- apps/back-office/src/features/contracts/**
- apps/back-office/src/features/jurisdictions/**
- apps/back-office/test/ui/payouts/**
- apps/back-office/test/ui/closed-days/**
- apps/back-office/test/ui/royalty/**
- apps/back-office/test/ui/contracts/**
- apps/back-office/test/ui/jurisdictions/**
role: implementer
---
# Work Package Prompt: WP16 : Back-office : versements, jours fermés, redevance (F)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : WP06, WP15, WP11.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP16 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

Écrans de F : la plateforme voit les versements préparés, les valide, les bloque ou débloque avec un motif, saisit et
valide le résultat (deux personnes) ; le prestataire voit son versement, sa date, son état et le motif de blocage, sans
bouton d'écriture ; jours fermés du prestataire ; lien redevance-versement ; délai de versement dans le contrat de
l'organisateur et le profil. Cinq langues, WCAG 2.1 AA.

## Lire
- `<M>/interfaces.md` §2, §4, §5 ; opérations régénérées (`generated/operation-roles.ts`, `server/bff/operations.ts`,
  WP06) ; écrans existants `features/payouts/*` (`payout-roles.ts`, `confirm-payout-dialog.tsx`,
  `batch-request-dialog.tsx`), `features/finance/payouts-tab.tsx`, `features/closed-days/*`, `features/royalty/*`.
- Règle des langues : `test/ui/i18n-translations.test.ts`, `npm run i18n:status -w @cashless/back-office`.

## Subtasks

### T085 — Versements (plateforme et prestataire)
- Liste : colonnes état (`PREPARED`, `BLOCKED`, `INITIATED`, `CONFIRMED`, `FAILED`), date due, montant, motif ;
  actions selon `can()` : Valider, Bloquer (motif obligatoire), Débloquer, Saisir le résultat, Valider le résultat
  (désactivé pour la personne qui a saisi, avec explication).
- `features/finance/payouts-tab.tsx` appartient à WP11 (dont ce lot dépend) : retouche annoncée si l'onglet doit
  suivre les nouveaux états.
- Prestataire : lecture seule ; retirer `batch-request-dialog` pour le versement unique `PLATFORM` (garder `LEGACY` si
  l'écran le sert encore).

### T086 — Jours fermés et délai
- `closed-days` : onglet « Mes jours fermés » pour `OPERATOR_ADMIN` ; retrait refusé affiché clairement (`409`).
- Contrat de l'organisateur et profil : champs délai et type de jours, bornes affichées.

### T087 — Redevance
- `royalty-dialogs.tsx` : choix du versement `PLATFORM` confirmé à lier ; erreur `ROYALTY_PAYOUT_MISMATCH` lisible.

### T088 — Tests et langues
- Tests d'écran par rôle (`PLATFORM_ADMIN`, `OPERATOR_ADMIN`, deux personnes pour le résultat) ; textes en fr, en,
  es, it, pt ; `npx jest test/ui/payouts test/ui/closed-days test/ui/royalty` verts ; `i18n:status` sans clé manquante.

## Definition of Done
- Aucun bouton d'écriture du versement unique visible pour le prestataire ; aucune clé de langue manquante ; Jest du
  back-office ciblé vert ; `tsc` du back-office vert (code de sortie).

## Pour le relecteur
- Se connecter (tests) en prestataire et chercher une écriture possible ; vérifier le libellé du motif de blocage côté
  prestataire ; vérifier les textes es, it, pt (pas de français oublié).
