---
affected_files: []
cycle_number: 1
mission_slug: annulation-recharge-especes-01MB1AQJ
reproduction_command:
reviewed_at: '2026-12-29T17:07:47Z'
reviewer_agent: claude
wp_id: WP01
---

# WP01 : retour de relecture (rejet, corrections courtes dans docs/SPECIFICATION.md seul)

La règle est bien écrite dans l'ensemble. Deux exigences de spec.md manquent en partie dans la SPEC, qui prime sur l'ADR.

1. FR-005, puce « Solde » du §11.2 (ligne 1420) : « sans jamais donner le théorique de la caisse » est absent.
   Ajouter : « Ni le refus ni la réponse ne donnent le théorique de la caisse. »
   La ligne 1414 ne le dit que pour le comptage.
2. FR-011, puce « La base tient la règle par elle-même » (ligne 1425) : la SPEC exige une « preuve » sans dire ce que la base
   contrôle (FR-007 n'y est pas tenu par la base). Seuls l'ADR-475 (point 3) et OP-N456 le disent.
   Écrire que la base refuse hors session OPEN, du même caissier et du même terminal, sans bracelet actif du portefeuille,
   sans superviseur habilité, distinct, à jeton consommé dans la même transaction, si l'inverse n'est pas exact, ou une
   seconde fois.

À corriger dans le même passage (petits) :

3. Ligne 1425, « Limite acceptée » : dire la conséquence, comme spec.md (User Story 3) et l'ADR-475 : « une API entièrement
   compromise pourrait fabriquer une validation ».
4. Ligne 1423 : écrire « refus des deux gestes à partir de RECONCILING ». Aujourd'hui cela se déduit seulement de la matrice
   du §12.1, dont la ligne RECONCILING parle de « leurs REVERSAL » (ceux des synchronisations).
