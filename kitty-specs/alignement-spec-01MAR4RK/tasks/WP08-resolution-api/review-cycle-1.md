---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-27T18:26:09Z'
reviewer_agent: claude
wp_id: WP08
---

# Retour de relecture WP08 (27/12/2026)

Code relu conforme. Reprise demandée pour tenir T038 après la décision du porteur, et pour trois corrections.

1. ADR-444 : compensation à somme nulle quand une vente tardive se règle après le versement unique. Migration 0162, codes dès CL163.
   T038 se prouve jusqu'à CLOSED ; le test qui figeait le constat CL019 est remplacé par cette preuve.
2. CL001 intermittent : record_offline_operation_fact (0154) compare recorded_at (clock_timestamp()) à transaction_timestamp().
   Un recul d'horloge fait échouer. Le prouver par un test déterministe, puis corriger sans affaiblir : aucune opération ancienne ne
   reçoit un montant après coup.
3. Message du plafond : « 50 000 XOF par défaut » est faux si le réglage change ou manque pour la devise. Ne pas annoncer un montant
   non lu.
4. resolvable vaut true au-dessus du plafond, contre la description du contrat (« la résolution l'admet »). Rendre false, en gardant
   le refus clair de la demande.
