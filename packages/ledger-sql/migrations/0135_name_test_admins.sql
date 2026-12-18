-- Migration 0135 : noms lisibles pour les administrateurs de test (demande du porteur du 17/12/2026).
-- Les personnes créées par le faux serveur d'identité des tests (apps/api/test/support/fake-idp.ts)
-- s'appellent toutes « Personne de test » : dans le back-office de démonstration, les listes de
-- personnel deviennent illisibles. Cette migration donne un nom distinct à chaque personne nommée
-- « Personne de test » qui a un rôle d'administration actif (OPERATOR_ADMIN, ORGANIZER_ADMIN,
-- PLATFORM_ADMIN). Seul display_name change : identité, rôles, statut et contacts restent intacts
-- (app_user_guard n'autorise d'ailleurs pas plus). Sans effet sur une base sans données de test.
-- Ordre déterministe (created_at, id) : même base, mêmes noms.

DO $$
DECLARE
  prenoms text[] := ARRAY['Awa', 'Moussa', 'Fatou', 'Ibrahima', 'Khady', 'Ousmane', 'Mariama',
    'Abdoulaye', 'Ndeye', 'Lamine', 'Aïssatou', 'Babacar', 'Coumba', 'Pape', 'Rokhaya', 'Modou',
    'Binta', 'Souleymane', 'Astou', 'Alioune'];
  noms text[] := ARRAY['Ndiaye', 'Sow', 'Fall', 'Diop', 'Ba', 'Sarr', 'Faye', 'Cissé', 'Thiam',
    'Kane', 'Ndour', 'Seck', 'Touré', 'Diouf', 'Niang'];
  r record;
BEGIN
  FOR r IN
    SELECT u.id, row_number() OVER (ORDER BY u.created_at, u.id) - 1 AS i
      FROM app_user u
     WHERE u.display_name = 'Personne de test'
       AND EXISTS (SELECT 1 FROM role_assignment ra
                    WHERE ra.user_id = u.id AND ra.revoked_at IS NULL
                      AND ra.role IN ('OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'PLATFORM_ADMIN'))
  LOOP
    -- 20 prénoms × 15 noms : paires distinctes jusqu'à 60 personnes, numérotées au-delà.
    UPDATE app_user
       SET display_name = prenoms[1 + r.i % 20] || ' ' || noms[1 + r.i % 15]
                          || CASE WHEN r.i >= 60 THEN ' ' || (r.i / 60 + 1)::text ELSE '' END
     WHERE id = r.id;
  END LOOP;
END $$;
