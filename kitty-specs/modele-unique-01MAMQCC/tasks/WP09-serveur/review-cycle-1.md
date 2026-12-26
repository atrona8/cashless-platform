---
affected_files: []
cycle_number: 1
mission_slug: modele-unique-01MAMQCC
reproduction_command:
reviewed_at: '2026-12-25T17:35:26Z'
reviewer_agent: claude
wp_id: WP09
---

# WP09 : à corriger (deux suites rouges causées par le lot ; aucun défaut de droit constaté)

1. **Bloquant.** `apps/api/test/scenario/closing-journey.spec.ts` (`uniquePayout`, vers l. 462-487) : 4 tests rouges.
   Depuis la lecture de la vue de détail (ADR-431), le justificatif du versement refait (transaction 40) rend le détail par
   compte, alors que le test attend les lignes de l'écriture 40 (`L-OPE-VERS` 99 608 seul). Avec la vue d'origine : 8/8 verts.
   Attendre pour le versement refait le même détail que pour le premier (lignes de la transaction 36) ; `expectPayoutLines(40)`
   (écritures) ne change pas. Les trois autres échecs sont en cascade. Ligne à ajouter à `protection/WP09.md`.
2. **Bloquant.** `apps/api/test/integration/invariants-cloture/payment-data-exposure.spec.ts:24-28` : la liste des demandes
   est lue par `organizerAdmin2`, qui n'y voit plus rien (OP-N391). Lire avec `OPERATOR_ADMIN` (sinon le masquage n'est plus
   prouvé) et ajouter que l'organisateur ne voit pas la demande. Ligne à ajouter à `protection/WP09.md`.

Les deux fichiers sont hors `owned_files` : retouches à justifier en une ligne. Rejouer ensuite `test/scenario`,
`test/integration/invariants-cloture` et `payouts`.

Mineur, facultatif : `payouts.service.ts`, `if (absent)` de `exportBatch` n'est plus atteignable (seul le `throw` de
`missingRole` refuse) ; `payout-action.ts`, commentaire de `resolve` cite encore la participation.
