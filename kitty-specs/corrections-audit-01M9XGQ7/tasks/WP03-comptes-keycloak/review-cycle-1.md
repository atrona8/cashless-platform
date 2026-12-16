---
affected_files: []
cycle_number: 1
mission_slug: corrections-audit-01M9XGQ7
reproduction_command:
reviewed_at: '2026-12-16T09:49:22Z'
reviewer_agent: user
wp_id: WP03
---

# WP03 — reprise (orchestrateur, 16/12/2026)

Les deux points bloqués de ta note sont levés par une décision du porteur (ADR-379, OP-N350) :
retouche de `0134` dans la lane a (`2b36b2262`, `697b6072b`).

1. `bash docs/passation-AU/scripts/merge-deps.sh b a` (depuis la racine du dépôt), puis remise à zéro de ta base.
2. T012a : le travailleur enregistre le miroir retrouvé par `SELECT staff_mirror_register_missing($1, $2)`
   (`CL001` = personne plus éligible : compter `database`/refus, ne jamais réessayer en boucle). Rattrapage en
   au plus deux passes (test d'intégration de T014).
3. Audit `USER_KC_SYNC_RECOVERED` : écrit par `app_user_clear_kc_sync` elle-même ; aucune écriture d'audit côté API
   pour ce code ; le test de `user-lifecycle.spec.ts` vérifie la ligne d'audit après la passe du travailleur.
4. Marque posée dans la transaction de chaque réactivation : gardée (renforcement validé par le porteur).
5. Mutations : enregistrement du miroir retiré (test rouge) ; et celles de la DoD déjà faites restent vraies.
