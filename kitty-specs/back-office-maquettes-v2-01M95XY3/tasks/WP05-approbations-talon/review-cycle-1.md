---
affected_files: []
cycle_number: 1
mission_slug: back-office-maquettes-v2-01M95XY3
reproduction_command:
reviewed_at: '2026-12-06T16:27:05Z'
reviewer_agent: claude
wp_id: WP05
---

# Retour de relecture WP05 : rejet (un seul point)

Le reste est conforme (talon, onglets, un seul bloc CSS stub, aucun style en ligne, jetons seuls, use-decision.ts intact, aucun test existant touché, tests verts, tsc et eslint à 0).

## Constat bloquant : règle « jamais à l'auteur » écrite deux fois
`features/approvals/can-decide.ts` reprend ligne à ligne les conditions de `decision-panel.tsx` (lignes 49-53 : expired, decidable, mine, canApprove/canReject, puis `decidable && !mine && (canApprove || canReject)`). Logique identique aujourd'hui, mais deux sources d'une règle de sécurité d'affichage : une divergence future afficherait « À valider » à l'auteur ou le panneau à tort. Le prompt demandait de réutiliser/extraire sans changer la logique.

## À faire
1. `decision-panel.tsx` utilise `canDecide(...)` à la place de l'expression dupliquée (diff limité au remplacement de l'expression par l'appel ; `expired`, `decidable`, `mine`, `canApprove`, `canReject` restent calculés comme avant si le JSX les utilise, ou la fonction est étendue pour les exposer sans changer la logique). Aucune autre modification du panneau.
2. Les tests de décision existants restent inchangés et verts.
3. Ajouter un test de `canDecide` : auteur => false ; PENDING échue => false ; sans droit approve/reject => false ; autre personne avec droit => true.
