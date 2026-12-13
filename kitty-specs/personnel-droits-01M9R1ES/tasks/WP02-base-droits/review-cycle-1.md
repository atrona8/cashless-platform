---
affected_files: []
cycle_number: 1
mission_slug: personnel-droits-01M9R1ES
reproduction_command:
reviewed_at: '2026-12-13T21:17:59Z'
reviewer_agent: claude
wp_id: WP02
---

# Relecture WP02 : refusé (2 constats bloquants de sécurité, 1 mineur)

1. BLOQUANT : app_user_guard, réactivation contournable. cashless_app a UPDATE sur app_user.status.
   Le test `current_user <> propriétaire` est vide : le déclencheur est SECURITY DEFINER, donc
   current_user est toujours le propriétaire. Reste `app.reactivating`, que toute session pose par
   set_config. Preuve (rejouée, psql, SET ROLE cashless_app) : `SELECT set_config('app.reactivating',
   '<id>', true); UPDATE app_user SET status='ACTIVE' ...` réactive une personne désactivée. Avant 0128
   la réactivation était interdite sans condition : c'est un affaiblissement. Corriger : séparer un
   déclencheur INVOKER minimal (current_user = appelant réel, donc propriétaire seulement sous
   user_reactivate), ou retirer UPDATE(status) à cashless_app et passer la désactivation par une
   fonction. Ajouter au pgTAP un test sous SET ROLE cashless_app qui échoue si le contournement
   revient (le test actuel passe malgré lui).
2. BLOQUANT : user_reactivate et user_scope_check ne regardent pas app.operator_id. Une session
   cashless_app du prestataire A réactive un compte du prestataire B (rejoué : user_reactivate(cible
   de B, OPERATOR_ADMIN de B) réussit sous app.operator_id = A) et sonde les liens entre personnes de
   n'importe quel prestataire. Identité (p_actor, p_caller) prise du paramètre : exiger
   t.operator_id = app.operator_id (ou session plateforme) comme le fait create_vendor, et tester.
3. Mineur : lignes > 100 car. dans 0128 (3, 26, 29, 31, 71, 228, 290, 370, 371, 373...).
   Mineur à consigner : CL089 et CL092 sans verrou (course insertion / clôture ou deux rôles opposés
   simultanés).

Vérifié OK : course CL086 à deux sessions (deux désactivations, retrait + désactivation) ; search_path
posé partout ; EXECUTE §26 au plus juste, aucun GRANT sur table ; aucun rôle cashless_* dans 0128 ;
vendor_admin_allowed sans OPERATOR_ADMIN ; seedVendor retire bien l'attribution temporaire ; pgTAP des
10 suites vertes ; payments-refusals 19/19.
