---
work_package_id: WP07
title: 'Base : résolution d’une anomalie bornée'
dependencies:
- WP04
- WP06
requirement_refs:
- FR-003
- FR-004
- FR-005
- C-001
- C-003
planning_base_branch: feat/alignement-spec
merge_target_branch: feat/alignement-spec
branch_strategy: Planning artifacts for this mission were generated on feat/alignement-spec. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/alignement-spec unless the human explicitly redirects the landing branch.
subtasks:
- T030
- T031
- T032
- T033
- T034
phase: Phase 3 - Résolution et vendeurs
history:
- at: '2026-12-26T04:30:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0154_anomaly_resolution.sql
create_intent:
- apps/api/test/integration/offline/anomaly-resolution.spec.ts
- packages/ledger-sql/migrations/0154_anomaly_resolution.sql
- packages/ledger-sql/tests/tests_al_anomaly_resolution.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0154_anomaly_resolution.sql
- packages/ledger-sql/tests/tests_al_anomaly_resolution.sql
- apps/api/src/offline/anomalies/**
- apps/api/src/offline/processing/offline-operation.processor.ts
- apps/api/test/integration/offline/anomaly-resolution.spec.ts
role: implementer
tags: []
tracker_refs: []
---
# WP07 : Base : résolution d’une anomalie bornée

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-AL/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/interfaces.md` §3 ; `<M>/plan.md` P1 à P5
- `0148_psp_settlement.sql` : modèle ; `0138`, `0145` : perte « Autre » à ne pas casser ; `open_offline_anomaly`

`<M>` = `kitty-specs/alignement-spec-01MAR4RK`. Chemins et numéros du 26/12/2026 : vérifie-les avant de t’y fier.

## Objectif

La base n’admet une écriture manuelle que dans les trois formes, au montant réel, une fois, et après deux personnes.

## Branch Strategy

Planification et fusion finale : `feat/alignement-spec`. Le worktree de la lane est attribué d’après `lanes.json`.
Dépend de WP04, WP06 : `bash <R>/docs/passation-AL/scripts/merge-deps.sh <lettre>` d’abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission alignement-spec-01MAR4RK
```

## Sous-tâche T030 : Tests qui échouent d’abord

- Transfert entre portefeuilles, crédit d’un portefeuille, débit hors vente tardive ou au-delà du solde, montant différent, seconde résolution, auteur = valideur, compte d’une autre partie, grand livre `LOCKED`.

## Sous-tâche T031 : Anomalie qui dit à qui revient l’argent

- Au refus hors ligne : `merchant_id`, `pos_id`, `wallet_id`, `occurred_at`, lus en base, jamais repris du terminal. Absents : aucune résolution possible.

## Sous-tâche T032 : Table et fonction

- `anomaly_resolution` immuable, RLS forcée ; `record_anomaly_resolution` relit tout et ferme l’anomalie dans la même transaction.

## Sous-tâche T033 : Garde d’`ADJUSTMENT`

- Toute écriture `ADJUSTMENT` ou `ANOMALY_RESOLUTION` sans sa ligne de résolution (ou de perte « Autre ») est refusée à la validation de la transaction.

## Sous-tâche T034 : Annulation entre-temps

- `reduce_shortfall` ou une annulation ferme ou réduit l’anomalie : la résolution suit le reste dû, jamais le montant d’origine.

## Décisions du porteur du 27/12/2026 (second passage)

- **Vente tardive, bracelet bloqué avant la vente, portefeuille bloqué ou clos** : résolue, portefeuille débité de 0, tout au porteur de
  la perte. Tableau de la SPEC §9.6 et `sync_protocol.md` §7.3, tolérance de 120 s, historique du blocage lu en base (un bracelet
  débloqué depuis compte comme bloqué à l'heure de la vente). La commission reste celle d'une vente.
- **Vente annulée après la résolution de son manque** : la base contre-passe la vente et sa résolution, inverse exact, même transaction,
  compte d'attente à zéro. Toutes les voies d'annulation. Jamais la résolution seule, jamais deux fois. Statuts et droits inchangés.
- **Montant figé** : posé au registre des opérations à la réception, écriture unique ; seule l'anomalie désignée par le résultat de
  l'opération se résout, pour ce montant exact. Une opération reçue avant 0154, sans montant figé, n'est pas résolvable.
- **Plafond** : 50 000 XOF par règlement (vente tardive, indemnisation), clé d'`edge_platform_setting` ou modèle équivalent, écrite par le
  seul outil d'administration (`tools/edge-admin`), audit compris. Jamais par `cashless_app`. Devise sans plafond : refus. Manque : non plafonné.
- Tests et mutations pour chaque cas, concurrence comprise (résolution et annulation au même instant : un seul résultat juste).

## Definition of Done

- Suites perte « Autre », hors ligne, clôture vertes
- Mutation par borne
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : c’est le nouveau droit d’écriture manuelle (ADR-433, OP-N407).
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d’être codé.

## À tenter de casser (relecteur)

- `post_transaction` appelé directement sous `cashless_app` avec un `ADJUSTMENT`
- Deux résolutions simultanées ; une annulation au même instant
