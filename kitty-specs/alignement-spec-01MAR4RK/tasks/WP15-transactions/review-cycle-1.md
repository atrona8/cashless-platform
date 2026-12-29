---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-28T11:25:40Z'
reviewer_agent: claude
wp_id: WP15
---

# WP15 : relecture de f5be1f866 (rejet)

## Constat 1, bloquant : le réglage demandé casse un propriétaire soumis à la RLS
`0158_terminate_long_transactions.sql:7-11` demande de rendre le propriétaire des fonctions (le propriétaire du schéma)
membre des 14 rôles en `INHERIT TRUE`. Les politiques RLS visant ces rôles s'appliquent alors à lui (15 tables,
46 permissives, 47 restrictives) et toutes les tables sont en RLS forcée. Essai, `NOBYPASSRLS`, avec puis sans appartenance :
- `decide_approval_request` appelée par `cashless_app` : « Objet introuvable » (APPROVED sans appartenance) ;
- écriture de `audit_log`, `config_version`, `contract`, `closed_day` avec prestataire courant : refus `platform_insert_bound` ;
- `operator_sms_account` : refus `app_sms_choice_insert` ;
- lecture : `approval_request` et `audit_log` du prestataire invisibles, `party` réduit à OPERATOR, `app_user` masqués.
La production vise RDS (SPEC §2) et le dépôt traite ce propriétaire comme pris en charge (0152, 0156, 0157).
Avec `BYPASSRLS`, seul `platform_session()` change (vrai pour une session ouverte par le propriétaire).

Les tests ne le voient pas : `tests_al_terminate.sql:57-61` et `controls-terminate.spec.ts:97,120` ne donnent au rôle
`al15_owner` / `al15t_owner` que les quatre fonctions, pas le schéma.

## Correction proposée (dans la décision du porteur ; renforcement, à signaler)
Un propriétaire **dédié** (NOLOGIN, sans BYPASSRLS, ne possédant que `ops_terminate_long_transactions`,
`long_transaction_candidates`, `cut_long_transaction`), membre des 14 rôles ; c'est déjà ce que les deux tests montent.
Points à traiter :
- le propriétaire du schéma ne doit pas en être membre avec `INHERIT TRUE` (il hériterait à nouveau des 14 rôles) :
  `SET` seul, le temps de l'`ALTER FUNCTION ... OWNER TO`, puis retrait ;
- `long_transaction_cut_roles` reste au propriétaire du schéma (post-roles.sql §37 la remplace) : le rôle dédié doit
  pouvoir l'exécuter ;
- la fonction doit refuser (CONFIG, aucune coupure) un propriétaire qui possède les tables, au lieu de couper ;
- réécrire l'en-tête de 0158 et le commentaire de post-roles.sql §37 (consigne de déploiement) ;
- test : propriétaire du schéma `NOSUPERUSER NOBYPASSRLS`, réglage posé, puis une écriture d'audit par prestataire et une
  décision à deux fonctionnent encore.
Si la correction retenue est autre, la soumettre au porteur : la précision de l'ADR-436 (« alors qu'il possède déjà les
tables ») lui présente un droit en plus, pas des refus.

## Le reste est conforme
Liste = les 14 rôles à `transaction_timeout=60s` ; Jest 6/6 ; pgTAP du lot verts ; trois mutations détectées.
