-- Comptes montrés en démonstration, posés après la génération (données fictives, développement seulement). Rejouable.
-- Les gardes de la base restent actives. Sans l'événement « Dakar en Fête » (calendrier partiel), seuls les noms changent.
BEGIN;
-- superviseur.demo : son rôle du premier festival est retiré à la clôture ; il supervise l'événement en cours.
INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
SELECT u.id, 'SUPERVISOR', 'EVENT', e.id
  FROM app_user u JOIN event e ON e.operator_id = u.operator_id AND e.name = 'Dakar en Fête' AND e.status = 'LIVE'
 WHERE u.subject = '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0003'
   AND NOT EXISTS (SELECT 1 FROM role_assignment r WHERE r.user_id = u.id AND r.scope_id = e.id AND r.revoked_at IS NULL);
-- commercant.demo : même identifiant que dans le royaume Keycloak de la démonstration.
INSERT INTO app_user (operator_id, issuer, subject, email, display_name, phone)
SELECT p.operator_id, s.issuer, '09f1dbc9-7e94-43b1-8936-b1fb89e37e06', 'fatou.sow@saveurs-de-ndar.example', 'Fatou Sow',
       '+999000000006'
  FROM party p JOIN app_user s ON s.subject = '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0003'
 WHERE p.kind = 'MERCHANT' AND p.legal_name = 'Saveurs de Ndar (Dakar en Fête)'
ON CONFLICT (issuer, subject) DO NOTHING;
INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
SELECT u.id, 'MERCHANT_ADMIN', 'MERCHANT', p.id
  FROM app_user u JOIN party p ON p.operator_id = u.operator_id AND p.kind = 'MERCHANT'
   AND p.legal_name = 'Saveurs de Ndar (Dakar en Fête)'
 WHERE u.subject = '09f1dbc9-7e94-43b1-8936-b1fb89e37e06'
   AND NOT EXISTS (SELECT 1 FROM role_assignment r WHERE r.user_id = u.id AND r.scope_id = p.id AND r.revoked_at IS NULL);
-- Noms lisibles à la place de « Personne de test » (même principe que la migration 0135, jouée avant ces données).
WITH n AS (
  SELECT id, (row_number() OVER (ORDER BY created_at, id) - 1)::int AS i FROM app_user WHERE display_name = 'Personne de test'
)
UPDATE app_user u
   SET display_name = (ARRAY['Awa', 'Moussa', 'Fatou', 'Ibrahima', 'Khady', 'Ousmane', 'Mariama', 'Abdoulaye', 'Ndeye',
         'Lamine', 'Aïssatou', 'Babacar', 'Coumba', 'Pape', 'Rokhaya', 'Modou', 'Binta', 'Souleymane', 'Astou',
         'Alioune'])[1 + n.i % 20]
       || ' ' || (ARRAY['Ndiaye', 'Sow', 'Fall', 'Diop', 'Ba', 'Sarr', 'Faye', 'Cissé', 'Thiam', 'Kane', 'Ndour', 'Seck',
         'Touré', 'Diouf', 'Niang'])[1 + n.i % 15]
       || CASE WHEN n.i >= 60 THEN ' ' || (n.i / 60 + 1)::text ELSE '' END
  FROM n WHERE u.id = n.id;
COMMIT;
