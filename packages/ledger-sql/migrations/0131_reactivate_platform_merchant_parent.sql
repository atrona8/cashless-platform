-- Migration 0131 : clôture de la mission E (personnel-droits ; lot WP14 ; décisions du porteur du
-- 15/12/2026). Deux changements, sans rôle de base nommé (droits conservés par CREATE OR
-- REPLACE ; post-roles.sql inchangé) :
--   1. Réactivation par un PLATFORM_ADMIN, BORNÉE : `user_reactivate` accepte un acteur de la
--      plateforme (personne ACTIVE sans prestataire, rôle PLATFORM_ADMIN actif) SEULEMENT pour
--      une personne dont il gère TOUS les rôles actifs, au moins un : aujourd'hui OPERATOR_ADMIN
--      seul (comme la désactivation, interfaces.md §2). Toute autre cible : CL001, même refus
--      neutre que pour une cible inconnue (sans oracle). Corps de 0128 repris à l'identique, un
--      seul terme ajouté. Élargissement accepté par le porteur (ADR-371, OP-N344).
--   2. CHECK `MERCHANT => parent_id` (interfaces.md E15, décision du porteur) : `party_merchant_
--      has_parent`. 0128 a rempli `parent_id` des commerçants existants ; un commerçant sans
--      organisateur parent n'est plus acceptable.
-- A faire relire par une personne : user_reactivate (droits).

-- 1. Réactivation (R-21)
CREATE OR REPLACE FUNCTION user_reactivate(p_user uuid, p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE t app_user%ROWTYPE; op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  -- Cible et acteur du prestataire de la session (ou acteur de la plateforme sans prestataire) ;
  -- même refus neutre pour tout le reste (inconnu, autre prestataire, active, soi-même).
  SELECT * INTO t FROM app_user WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR t.status <> 'DISABLED' OR p_actor IS NULL OR p_actor = p_user
     OR (op IS NOT NULL AND t.operator_id IS DISTINCT FROM op)
     OR NOT (user_scope_check(p_actor, p_user) = 'MANAGES'
             OR (op IS NOT NULL AND EXISTS (
                   SELECT 1 FROM app_user a JOIN role_assignment ra ON ra.user_id = a.id
                    WHERE a.id = p_actor AND a.status = 'ACTIVE' AND a.operator_id = op
                      AND ra.role = 'OPERATOR_ADMIN' AND ra.revoked_at IS NULL))
             -- PLATFORM_ADMIN : seulement qui n'a que des rôles OPERATOR_ADMIN actifs.
             OR (EXISTS (
                   SELECT 1 FROM app_user a JOIN role_assignment ra ON ra.user_id = a.id
                    WHERE a.id = p_actor AND a.status = 'ACTIVE' AND a.operator_id IS NULL
                      AND ra.role = 'PLATFORM_ADMIN' AND ra.revoked_at IS NULL)
                 AND EXISTS (SELECT 1 FROM role_assignment tr
                              WHERE tr.user_id = p_user AND tr.revoked_at IS NULL)
                 AND NOT EXISTS (SELECT 1 FROM role_assignment tr
                                  WHERE tr.user_id = p_user AND tr.revoked_at IS NULL
                                    AND tr.role <> 'OPERATOR_ADMIN'))) THEN
    RAISE EXCEPTION 'Réactivation refusée' USING ERRCODE = 'CL001';
  END IF;
  PERFORM set_config('app.reactivating', p_user::text, true);
  UPDATE app_user SET status = 'ACTIVE', disabled_at = NULL WHERE id = p_user;
  PERFORM set_config('app.reactivating', '', true);
END $$;
REVOKE ALL ON FUNCTION user_reactivate(uuid, uuid) FROM PUBLIC;

-- 2. Un commerçant a toujours un organisateur parent
ALTER TABLE party ADD CONSTRAINT party_merchant_has_parent
  CHECK (kind <> 'MERCHANT' OR parent_id IS NOT NULL);
