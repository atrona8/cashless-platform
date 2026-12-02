---
affected_files: []
cycle_number: 1
mission_slug: retrait-remboursements-01M8VDPK
reproduction_command:
reviewed_at: '2026-12-02T19:25:06Z'
reviewer_agent: claude
wp_id: WP10
---

# WP10 : corrections demandées (relecture, 02/12/2026)

Deux états/décisions inventés (rejet) ; le reste est conforme.

1. OP-N225 : « bloque la production » n'a pas été décidé par le porteur (sa décision : « garder tel quel »).
   Remplacer par « Bloque la production : non décidé par le porteur, à lui soumettre » aux 4 endroits :
   - `docs/POINTS_OUVERTS.md` ligne tableau OP-N225 (colonne production : « **Oui** ») et en-tête de la section
     `### OP-N225` (« **Bloque la production : oui** ») ;
   - `PRD.md` (puce Mission B/D : « OP-N225 … **bloque la production** ») ;
   - `PROMPTS-A-ENVOYER.md` l. ~1123 (« OP-N225 — bloque la production »).
   (OP-N222 : « bloque la production » est repris du PRD/plan ; à laisser, mais vérifier qu'il vient d'une décision écrite.)
2. Mission B « Livrée » : faux, elle n'est ni acceptée ni fusionnée. Écrire « implémentée et relue (lots WP01 à WP10),
   non acceptée, non fusionnée » dans : `PRD.md` l. 663 (« Livrée le 02/12/2026 ») ; `PROMPTS-A-ENVOYER.md` l. 1062
   (« Livrée le 02/12/2026 ») ; `docs/DECISIONS_ADR.md` l. 316 (« mission B, livrée ») et l. 5276 (« **Livré** » ->
   « **Implémenté** »).
