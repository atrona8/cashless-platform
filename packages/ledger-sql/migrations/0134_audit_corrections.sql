-- Migration 0134 : corrections de l'audit (mission AU, WP02 ; interfaces.md §2.1 ; ADR-371,
-- ADR-378, OP-N344, OP-N349 ; revue de la mission E : DRIFT-1 et RISK-2). Aucun nom de rôle
-- cashless_* ici : les droits sont à la fin de post-roles.sql.
--   1. user_reactivate resserrée (DRIFT-1, FR-022) : la borne d'ADR-371 tient en base même sans
--      app.operator_id. Un acteur de la plateforme (personne sans prestataire) ne réactive qu'une
--      personne dont TOUS les rôles actifs, au moins un, sont OPERATOR_ADMIN ; le terme
--      user_scope_check(...) = 'MANAGES' ne vaut plus que pour un acteur de prestataire.
--   2. app_user.kc_sync_pending (RISK-2, FR-024) et ses fonctions : pose, lecture, effacement ;
--      staff_mirror_missing pour le travailleur de rattrapage. Aucun UPDATE direct accordé.
-- A FAIRE RELIRE PAR UNE PERSONNE : user_reactivate et les quatre fonctions DEFINER (droits).

-- 1. Réactivation bornée (corps de 0131 repris ; un seul terme resserré)
CREATE OR REPLACE FUNCTION user_reactivate(p_user uuid, p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE t app_user%ROWTYPE; op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  SELECT * INTO t FROM app_user WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR t.status <> 'DISABLED' OR p_actor IS NULL OR p_actor = p_user
     OR (op IS NOT NULL AND t.operator_id IS DISTINCT FROM op)
     OR NOT (
       -- Acteur de prestataire : portée de user_scope_check (plus pour la plateforme).
       (EXISTS (SELECT 1 FROM app_user a WHERE a.id = p_actor AND a.operator_id IS NOT NULL)
        AND user_scope_check(p_actor, p_user) = 'MANAGES')
       OR (op IS NOT NULL AND EXISTS (
             SELECT 1 FROM app_user a JOIN role_assignment ra ON ra.user_id = a.id
              WHERE a.id = p_actor AND a.status = 'ACTIVE' AND a.operator_id = op
                AND ra.role = 'OPERATOR_ADMIN' AND ra.revoked_at IS NULL))
       -- PLATFORM_ADMIN : seulement qui n'a que des rôles OPERATOR_ADMIN actifs, avec ou sans op.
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

-- 2. Marque « à synchroniser avec Keycloak »
ALTER TABLE app_user ADD COLUMN kc_sync_pending boolean NOT NULL DEFAULT false;

-- Garde des personnes : corps de 0128 repris ; ajout : la désactivation remet la marque à false.
CREATE OR REPLACE FUNCTION app_user_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Personne : suppression interdite (désactiver)' USING ERRCODE = 'CL001';
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.operator_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM party WHERE id = NEW.operator_id AND kind = 'OPERATOR') THEN
      RAISE EXCEPTION 'Personne : le rattachement doit être un prestataire' USING ERRCODE = 'CL001';
    END IF;
    RETURN NEW;
  END IF;
  IF (NEW.id, NEW.operator_id, NEW.issuer, NEW.subject, NEW.created_by, NEW.created_at)
     IS DISTINCT FROM (OLD.id, OLD.operator_id, OLD.issuer, OLD.subject, OLD.created_by,
       OLD.created_at) THEN
    RAISE EXCEPTION 'Personne : identité immuable' USING ERRCODE = 'CL001';
  END IF;
  IF OLD.status = 'ACTIVE' AND NEW.status = 'DISABLED'
     AND EXISTS (SELECT 1 FROM role_assignment WHERE user_id = OLD.id AND role = 'PLATFORM_ADMIN'
       AND revoked_at IS NULL)
     AND active_platform_admins(NULL, OLD.id) = 0 THEN
    RAISE EXCEPTION 'Dernier administrateur de la plateforme : désactivation interdite' USING
      ERRCODE = 'CL001';
  END IF;
  IF OLD.status = 'ACTIVE' AND NEW.status = 'DISABLED' AND OLD.operator_id IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('operator-admins:' || OLD.operator_id::text, 0));
    IF EXISTS (SELECT 1 FROM role_assignment WHERE user_id = OLD.id AND role = 'OPERATOR_ADMIN'
                  AND revoked_at IS NULL)
       AND active_operator_admins(OLD.operator_id) <= 1 THEN
      RAISE EXCEPTION 'Dernier administrateur du prestataire : désactivation interdite' USING
        ERRCODE = 'CL086';
    END IF;
  END IF;
  IF NEW.status = 'DISABLED' THEN NEW.kc_sync_pending := false; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_user_guard() FROM PUBLIC;

-- roles.sql accorde INSERT et UPDATE de toute table à cashless_app : la marque ne se pose donc pas
-- par un droit de colonne mais par un déclencheur SECURITY INVOKER (modèle de
-- app_user_reactivation_guard, 0128) : current_user est le rôle qui exécute réellement l'écriture ;
-- sous les fonctions DEFINER ci-dessous c'est le propriétaire de la table, jamais cashless_*.
CREATE FUNCTION app_user_kc_sync_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user <> (SELECT pg_get_userbyid(relowner) FROM pg_class WHERE oid = TG_RELID) THEN
    RAISE EXCEPTION 'Marque de synchronisation : fonctions dédiées seulement'
      USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_user_kc_sync_guard() FROM PUBLIC;
CREATE TRIGGER app_user_kc_sync_guard_upd BEFORE UPDATE OF kc_sync_pending ON app_user
  FOR EACH ROW WHEN (OLD.kc_sync_pending IS DISTINCT FROM NEW.kc_sync_pending)
  EXECUTE FUNCTION app_user_kc_sync_guard();
CREATE TRIGGER app_user_kc_sync_guard_ins BEFORE INSERT ON app_user
  FOR EACH ROW WHEN (NEW.kc_sync_pending)
  EXECUTE FUNCTION app_user_kc_sync_guard();

-- Pose (réactivation non propagée à Keycloak), dans la transaction de la réactivation. Même borne
-- que user_reactivate, lue dans la session (la fonction ne reçoit pas l'acteur) : session de
-- prestataire -> personne de ce prestataire ; session sans prestataire -> personne dont tous les
-- rôles actifs, au moins un, sont OPERATOR_ADMIN. Exige ACTIVE. Même refus pour l'inexistant.
CREATE FUNCTION app_user_mark_kc_sync_pending(p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE op uuid := nullif(current_setting('app.operator_id', true), '')::uuid; t app_user%ROWTYPE;
BEGIN
  SELECT * INTO t FROM app_user WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR t.status <> 'ACTIVE'
     OR NOT (CASE WHEN op IS NOT NULL THEN t.operator_id = op
                  ELSE EXISTS (SELECT 1 FROM role_assignment tr
                                WHERE tr.user_id = p_user AND tr.revoked_at IS NULL)
                       AND NOT EXISTS (SELECT 1 FROM role_assignment tr
                                        WHERE tr.user_id = p_user AND tr.revoked_at IS NULL
                                          AND tr.role <> 'OPERATOR_ADMIN') END) THEN
    RAISE EXCEPTION 'Marque refusée' USING ERRCODE = 'CL001';
  END IF;
  UPDATE app_user SET kc_sync_pending = true WHERE id = p_user;
END $$;
REVOKE ALL ON FUNCTION app_user_mark_kc_sync_pending(uuid) FROM PUBLIC;

-- Effacement (travailleur, sans session de prestataire) : la marque seule ; sans effet sans marque.
-- Une marque effectivement effacée écrit sa ligne d'audit USER_KC_SYNC_RECOVERED (modèle :
-- edge_log_release_stuck, 0065 : acteur NULL, origine « maintenance »), sans droit sur audit_log.
CREATE FUNCTION app_user_clear_kc_sync(p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_op uuid; v_done boolean;
BEGIN
  UPDATE app_user SET kc_sync_pending = false WHERE id = p_user AND kc_sync_pending
  RETURNING operator_id, true INTO v_op, v_done;
  IF v_done THEN
    INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id,
                           after, origin)
    VALUES (v_op, NULL, session_user::text, 'USER_KC_SYNC_RECOVERED', 'app_user', p_user::text,
            jsonb_build_object('kc_sync_pending', false), 'maintenance');
  END IF;
END $$;
REVOKE ALL ON FUNCTION app_user_clear_kc_sync(uuid) FROM PUBLIC;

-- Lecture pour le travailleur : personnes ACTIVE à synchroniser (identité Keycloak, rien d'autre).
CREATE FUNCTION app_user_kc_sync_pending(p_limit int)
RETURNS TABLE (user_id uuid, issuer text, subject text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Limite invalide' USING ERRCODE = 'CL001';
  END IF;
  RETURN QUERY SELECT u.id, u.issuer, u.subject FROM app_user u
   WHERE u.kc_sync_pending AND u.status = 'ACTIVE' ORDER BY u.id LIMIT p_limit;
END $$;
REVOKE ALL ON FUNCTION app_user_kc_sync_pending(int) FROM PUBLIC;

-- Règle commune de « miroir manquant » : rend le prestataire de la personne si elle est ACTIVE,
-- a un rôle CASHIER ou SUPERVISOR actif et un code d'activation émis, et n'a aucune ligne
-- staff_mirror_account ; NULL sinon. Appui interne : à personne.
CREATE FUNCTION staff_mirror_missing_op(p_user uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.operator_id FROM app_user u
   WHERE u.id = p_user AND u.status = 'ACTIVE' AND u.operator_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM role_assignment ra
                  WHERE ra.user_id = u.id AND ra.revoked_at IS NULL
                    AND ra.role IN ('CASHIER', 'SUPERVISOR'))
     AND EXISTS (SELECT 1 FROM cashier_activation_code k WHERE k.user_id = u.id)
     AND NOT EXISTS (SELECT 1 FROM staff_mirror_account m WHERE m.user_id = u.id)
$$;
REVOKE ALL ON FUNCTION staff_mirror_missing_op(uuid) FROM PUBLIC;

-- Personnel au code d'activation émis mais sans compte miroir (rattrapage de staff-mirror).
CREATE FUNCTION staff_mirror_missing(p_limit int) RETURNS TABLE (user_id uuid, operator_id uuid)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
BEGIN
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Limite invalide' USING ERRCODE = 'CL001';
  END IF;
  RETURN QUERY SELECT u.id, staff_mirror_missing_op(u.id) FROM app_user u
   WHERE staff_mirror_missing_op(u.id) IS NOT NULL ORDER BY u.id LIMIT p_limit;
END $$;
REVOKE ALL ON FUNCTION staff_mirror_missing(int) FROM PUBLIC;

-- Enregistrement d'un compte miroir retrouvé chez Keycloak (rattrapage, cashless_maint seul).
-- Seule une personne que staff_mirror_missing rendrait est acceptée ; sinon CL001, même refus pour
-- l'inexistant, le miroir déjà présent et le hors-règle. La création passe par staff_mirror_upsert
-- (états initiaux de la création : activé, PIN non posé) ; app.operator_id n'est posé que le temps
-- de l'appel, puis rendu tel quel.
CREATE FUNCTION staff_mirror_register_missing(p_user uuid, p_subject text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_op uuid; v_prev text := coalesce(current_setting('app.operator_id', true), '');
BEGIN
  IF p_user IS NULL OR p_subject IS NULL OR length(p_subject) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Compte miroir refusé' USING ERRCODE = 'CL001';
  END IF;
  v_op := staff_mirror_missing_op(p_user);
  IF v_op IS NULL THEN
    RAISE EXCEPTION 'Compte miroir refusé' USING ERRCODE = 'CL001';
  END IF;
  PERFORM set_config('app.operator_id', v_op::text, true);
  PERFORM staff_mirror_upsert(p_user, p_subject, true, false);
  PERFORM set_config('app.operator_id', v_prev, true);
END $$;
REVOKE ALL ON FUNCTION staff_mirror_register_missing(uuid, text) FROM PUBLIC;
