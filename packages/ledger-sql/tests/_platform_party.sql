-- Partie plateforme d'une suite qui monte son grand livre à la main (identifiants fixes).
-- Modèle unique (ADR-407, migration 0146) : l'émetteur et le titulaire d'un grand livre
-- d'événement ou d'organisateur, sa banque et ses comptes PSP sont tenus par la plateforme.
INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
CREATE FUNCTION pg_temp.plt() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT id FROM party WHERE kind = 'PLATFORM' ORDER BY created_at, id LIMIT 1 $$;
