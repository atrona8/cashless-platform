-- Mission AL (alignement sur la SPEC), lot WP21 : une référence de clé de bracelets appartient à
-- un seul prestataire (SPEC §7.7, ADR-442). Le contrôle avant destruction (0159) ne voit que les
-- bracelets du prestataire du travail : une référence partagée ferait détruire une clé encore
-- utile. Fichier à faire relire par une personne (clés de bracelets).
-- Seule `tag_key.kms_key_ref` est gardée : `tag_data_key.wrapping_kms_key_ref` est commune par
-- conception. Aucun GRANT, aucun rôle nommé ; aucune ligne de clé modifiée.
--
-- Forme : une table de propriété (une référence, un prestataire), alimentée par déclencheur, et une
-- clé étrangère depuis tag_key. Les deux garanties sont des contraintes : la clé primaire tient
-- entre transactions simultanées (la seconde attend la première), et la clé étrangère refuse un
-- autre prestataire sans être filtrée par la RLS. Une référence prise n'est jamais rendue : la clé
-- existe encore dans le service de clés quand sa ligne disparaît ou change.

SET CONSTRAINTS ALL IMMEDIATE;

CREATE TABLE tag_key_ref_owner (
  kms_key_ref text PRIMARY KEY,
  operator_id uuid NOT NULL,
  UNIQUE (kms_key_ref, operator_id)
);
-- Sans politique ni RLS forcée : seul le propriétaire (le déclencheur) lit et écrit, même si un
-- droit était accordé par erreur (roles.sql en rend à chaque rejeu, post-roles.sql les retire).
ALTER TABLE tag_key_ref_owner ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON tag_key_ref_owner FROM PUBLIC;

-- SECURITY DEFINER : le rôle qui crée les clés n'a aucun droit sur la table de propriété.
CREATE FUNCTION tag_key_reserve_ref() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO tag_key_ref_owner (kms_key_ref, operator_id)
  VALUES (NEW.kms_key_ref, NEW.operator_id)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION tag_key_reserve_ref() FROM PUBLIC;

-- Arrêt sur une base qui partage déjà une référence. La RLS forcée cacherait les lignes à un
-- propriétaire sans BYPASSRLS : elle est levée le temps de la lecture et de la reprise, sous le
-- verrou exclusif de la transaction, puis rétablie (modèle 0146). Un refus annule tout.
DO $$
DECLARE v_shared bigint;
BEGIN
  ALTER TABLE tag_key NO FORCE ROW LEVEL SECURITY;

  SELECT count(*) INTO v_shared FROM (
    SELECT 1 FROM tag_key GROUP BY kms_key_ref HAVING count(DISTINCT operator_id) > 1) s;
  IF v_shared > 0 THEN
    RAISE EXCEPTION 'Clés de bracelets : % référence(s) portée(s) par plusieurs prestataires. '
      'Les départager à la main avant de migrer (tag_key groupée par kms_key_ref) ; rien n''a été '
      'modifié.', v_shared USING ERRCODE = 'CL001';
  END IF;

  INSERT INTO tag_key_ref_owner (kms_key_ref, operator_id)
  SELECT DISTINCT kms_key_ref, operator_id FROM tag_key;
  ALTER TABLE tag_key ADD CONSTRAINT tag_key_ref_owner_fkey
    FOREIGN KEY (kms_key_ref, operator_id)
    REFERENCES tag_key_ref_owner (kms_key_ref, operator_id);

  ALTER TABLE tag_key FORCE ROW LEVEL SECURITY;
END $$;

CREATE TRIGGER tag_key_reserve_ref
  BEFORE INSERT OR UPDATE OF kms_key_ref, operator_id ON tag_key
  FOR EACH ROW EXECUTE FUNCTION tag_key_reserve_ref();

-- Une même clé AWS s'écrit de plusieurs façons (ARN, identifiant court, alias), que la base ne sait
-- pas rapprocher. La commande d'administration n'écrit que l'ARN complet : les formes abrégées
-- sont refusées, et tout blanc avec elles (la même clé passerait pour une autre).
ALTER TABLE tag_key ADD CONSTRAINT tag_key_kms_key_ref_full_form CHECK (
  kms_key_ref !~* ('^(alias/|arn:[^:]*:kms:[^:]*:[^:]*:alias/|mrk-[0-9a-f]{32}$'
                   '|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$)')
  AND kms_key_ref !~ '[[:space:]]');
