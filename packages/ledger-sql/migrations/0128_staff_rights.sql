-- Migration 0128 : droits du personnel, réactivation et nettoyage (mission E, personnel-droits ;
-- lot WP02 ;
-- interfaces.md §3 ; data-model §2, §4, §5.1, §6 ; research R-17, R-18, R-21 ; ADR-358, OP-N331).
-- Contenu :
--   1. app_user_guard : DISABLED -> ACTIVE seulement par user_reactivate ; dernier OPERATOR_ADMIN
--      actif : CL086.
--   2. role_assignment_guard : retrait du dernier OPERATOR_ADMIN : CL086 ; CASHIER et SUPERVISOR du
--      même événement :
--      CL089 ; rôle d'événement sur un événement CLOSED : CL092. Le CHECK
--      role_assignment_role_scope est INCHANGÉ
--      (la portée EVENT de SUPERVISOR et CASHIER est tenue par l'API seule : ADR-358, OP-N331).
--   3. Fin des rôles SUPERVISOR et CASHIER d'un événement à son passage en CLOSED.
--   4. party.parent_id des commerçants rempli (l'organisateur parent) ; échec voulu si un
--      commerçant n'a aucun
--      organisateur ou en a plusieurs (P0001). Le CHECK « MERCHANT => parent_id » N'EST PAS posé
--      ici : point soumis
--      au porteur (les suites de test engendrées créent des commerçants sans parent_id).
--   5. vendor_admin_allowed : l'OPERATOR_ADMIN perd la gestion des vendeurs ; l'ORGANIZER_ADMIN de
--      l'organisateur
--      parent d'un commerçant interne la gagne.
--   6. user_scope_check, user_reactivate, active_operator_admins, retire_out_of_rule_roles.
-- La barrière de la règle « qui gère qui » est l'API (role-rules.ts). La base ne porte que
-- vendor_admin_allowed, le
-- dernier administrateur et les gardes ci-dessus.
-- Aucun nom de rôle cashless_* dans cette migration : les droits sont dans post-roles.sql (§ 26).
-- CL086 dernier OPERATOR_ADMIN actif ; CL089 CASHIER et SUPERVISOR du même événement ; CL092 rôle
-- d'événement sur un
-- événement CLOSED ; CL001 pour tout autre refus.
-- Les staff_session (WP03, 0129) n'existent pas encore : la révocation des sessions à la clôture de
-- l'événement et au
-- retrait des rôles sera branchée par WP03 sur le déclencheur event_closed_end_staff_roles et sur
-- retire_out_of_rule_roles (raison EVENT_CLOSED, ROLE_REVOKED).
-- A FAIRE RELIRE PAR UNE PERSONNE (fonctions SECURITY DEFINER sur les droits, gardes d'identité).

-- 1. Index d'appui à la descendance (NFR-004, 2 000 personnes)
-- ------------------------------------------------------
CREATE INDEX party_parent_idx ON party (parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX event_organizer_idx ON event (organizer_id);
CREATE INDEX role_assignment_scope_idx ON role_assignment (scope_type, scope_id) WHERE revoked_at
  IS NULL;

-- 2. Nombre d'OPERATOR_ADMIN actifs d'un prestataire
-- ----------------------------------------------------------------
-- VOLATILE à dessein : appelée sous le verrou des gardes, elle doit relire l'état validé par
-- l'autre transaction
-- (une fonction STABLE réutiliserait l'instantané de l'instruction appelante).
CREATE FUNCTION active_operator_admins(p_operator uuid) RETURNS int
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT count(DISTINCT ra.user_id)::int
    FROM role_assignment ra JOIN app_user u ON u.id = ra.user_id
   WHERE ra.role = 'OPERATOR_ADMIN' AND ra.revoked_at IS NULL AND ra.operator_id = p_operator
     AND u.status = 'ACTIVE' AND u.operator_id = p_operator
$$;
REVOKE ALL ON FUNCTION active_operator_admins(uuid) FROM PUBLIC;

-- 3. Garde des personnes
-- ---------------------------------------------------------------------------------------------
-- Corps de 0003 repris. Ajout : dernier OPERATOR_ADMIN actif (CL086). La réactivation est gardée
-- par un déclencheur INVOKER distinct (3 bis) : une variable de session n'est jamais une preuve.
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
    -- Verrou par prestataire : deux désactivations (ou retraits) concurrentes des deux derniers se
    -- suivent.
    PERFORM pg_advisory_xact_lock(hashtextextended('operator-admins:' || OLD.operator_id::text, 0));
    IF EXISTS (SELECT 1 FROM role_assignment WHERE user_id = OLD.id AND role = 'OPERATOR_ADMIN'
                  AND revoked_at IS NULL)
       AND active_operator_admins(OLD.operator_id) <= 1 THEN
      RAISE EXCEPTION 'Dernier administrateur du prestataire : désactivation interdite' USING
        ERRCODE = 'CL086';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_user_guard() FROM PUBLIC;

-- 3 bis. Réactivation : DISABLED -> ACTIVE seulement sous le propriétaire de la table
-- ---------------------------------------------------------------------------------------------
-- Déclencheur SECURITY INVOKER : current_user est le rôle qui exécute réellement l'UPDATE. Sous
-- cashless_app (UPDATE direct) ce n'est jamais le propriétaire ; sous user_reactivate (SECURITY
-- DEFINER) c'est lui : cette condition-là ne se falsifie pas. La variable app.reactivating, posée
-- par user_reactivate, s'y ajoute seulement pour refuser l'UPDATE direct du propriétaire.
CREATE FUNCTION app_user_reactivation_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user <> (SELECT pg_get_userbyid(relowner) FROM pg_class WHERE oid = TG_RELID)
     OR coalesce(current_setting('app.reactivating', true), '') <> NEW.id::text THEN
    RAISE EXCEPTION 'Personne désactivée : réactivation par user_reactivate seulement'
      USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_user_reactivation_guard() FROM PUBLIC;
CREATE TRIGGER app_user_reactivation_guard BEFORE UPDATE OF status ON app_user
  FOR EACH ROW WHEN (OLD.status = 'DISABLED' AND NEW.status = 'ACTIVE')
  EXECUTE FUNCTION app_user_reactivation_guard();

-- 4. Garde des attributions
-- ------------------------------------------------------------------------------------------
-- Corps de 0003 repris. Ajouts : CL092 et CL089 à l'insertion d'un SUPERVISOR ou CASHIER
-- d'événement, CL086 au
-- retrait du dernier OPERATOR_ADMIN actif (même verrou que la désactivation).
CREATE OR REPLACE FUNCTION role_assignment_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE u app_user%ROWTYPE; ok boolean; ev_status event_status;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Attribution : suppression interdite (retirer)' USING ERRCODE = 'CL001';
  END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO u FROM app_user WHERE id = NEW.user_id;
    IF u.status <> 'ACTIVE' THEN
      RAISE EXCEPTION 'Attribution : personne désactivée' USING ERRCODE = 'CL001';
    END IF;
    NEW.operator_id := u.operator_id;
    IF NEW.revoked_at IS NOT NULL THEN
      RAISE EXCEPTION 'Attribution : déjà retirée à la création' USING ERRCODE = 'CL001';
    END IF;
    -- Une personne de la plateforme n'a que la portée plateforme ; une personne d'un prestataire
    -- jamais celle-ci.
    IF (u.operator_id IS NULL) <> (NEW.scope_type = 'PLATFORM') THEN
      RAISE EXCEPTION 'Attribution : portée incompatible avec le rattachement de la personne' USING
        ERRCODE = 'CL001';
    END IF;
    -- Objet absent : laissé à la contrainte role_assignment_scope_id (23514).
    ok := CASE WHEN NEW.scope_id IS NULL THEN true ELSE CASE NEW.scope_type
      WHEN 'PLATFORM'  THEN true
      WHEN 'OPERATOR'  THEN NEW.scope_id = u.operator_id
      WHEN 'ORGANIZER' THEN EXISTS (SELECT 1 FROM party WHERE id = NEW.scope_id AND kind =
        'ORGANIZER' AND operator_id = u.operator_id)
      WHEN 'MERCHANT'  THEN EXISTS (SELECT 1 FROM party WHERE id = NEW.scope_id AND kind =
        'MERCHANT' AND operator_id = u.operator_id)
      WHEN 'EVENT'     THEN EXISTS (SELECT 1 FROM event WHERE id = NEW.scope_id AND operator_id =
        u.operator_id)
   END END;
    IF NOT coalesce(ok, false) THEN
      RAISE EXCEPTION 'Attribution : objet de portée inconnu ou d''un autre prestataire' USING
        ERRCODE = 'CL001';
    END IF;
    IF NEW.role IN ('SUPERVISOR', 'CASHIER') AND NEW.scope_type = 'EVENT' THEN
      -- Verrous : l'événement (FOR SHARE : attend une clôture en cours) et le couple
      -- (événement, personne) : deux rôles opposés simultanés se suivent.
      SELECT status INTO ev_status FROM event WHERE id = NEW.scope_id FOR SHARE;
      PERFORM pg_advisory_xact_lock(hashtextextended(
        'staff-role:' || NEW.scope_id::text || ':' || NEW.user_id::text, 0));
      IF ev_status = 'CLOSED' THEN
        RAISE EXCEPTION 'Attribution : événement clos' USING ERRCODE = 'CL092';
      END IF;
      IF EXISTS (SELECT 1 FROM role_assignment ra
                  WHERE ra.user_id = NEW.user_id AND ra.scope_type = 'EVENT' AND ra.scope_id =
                    NEW.scope_id
                    AND ra.revoked_at IS NULL
                    AND ra.role = CASE NEW.role WHEN 'CASHIER' THEN 'SUPERVISOR' ELSE 'CASHIER'
                      END) THEN
        RAISE EXCEPTION 'Attribution : CASHIER et SUPERVISOR du même événement' USING ERRCODE =
          'CL089';
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  -- UPDATE : seul le retrait est permis, une seule fois.
  IF (NEW.id, NEW.operator_id, NEW.user_id, NEW.role, NEW.scope_type, NEW.scope_id, NEW.granted_by,
    NEW.granted_at)
     IS DISTINCT FROM (OLD.id, OLD.operator_id, OLD.user_id, OLD.role, OLD.scope_type,
       OLD.scope_id, OLD.granted_by, OLD.granted_at)
     OR OLD.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'Attribution : seul un retrait unique est permis' USING ERRCODE = 'CL001';
  END IF;
  IF NEW.revoked_at IS NOT NULL AND OLD.role = 'PLATFORM_ADMIN' AND active_platform_admins(OLD.id,
    NULL) = 0 THEN
    RAISE EXCEPTION 'Dernier administrateur de la plateforme : retrait interdit' USING ERRCODE =
      'CL001';
  END IF;
  IF NEW.revoked_at IS NOT NULL AND OLD.role = 'OPERATOR_ADMIN' AND OLD.operator_id IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('operator-admins:' || OLD.operator_id::text, 0));
    IF EXISTS (SELECT 1 FROM app_user WHERE id = OLD.user_id AND status = 'ACTIVE')
       AND active_operator_admins(OLD.operator_id) <= 1 THEN
      RAISE EXCEPTION 'Dernier administrateur du prestataire : retrait interdit' USING ERRCODE =
        'CL086';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION role_assignment_guard() FROM PUBLIC;

-- 5. Fin des rôles d'événement à la clôture
-- --------------------------------------------------------------------------
-- SUPERVISOR et CASHIER de l'événement : retirés (revoked_by = la personne, R-17), une ligne
-- d'audit chacun
-- (ROLE_REVOKED, raison EVENT_CLOSED, sans donnée personnelle). Modèle :
-- sale_reversal_request_event_closed (0116).
CREATE FUNCTION event_closed_end_staff_roles() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r role_assignment%ROWTYPE;
BEGIN
  FOR r IN SELECT * FROM role_assignment
            WHERE scope_type = 'EVENT' AND scope_id = NEW.id AND role IN ('SUPERVISOR', 'CASHIER')
              AND revoked_at IS NULL ORDER BY id
              FOR UPDATE
  LOOP
    UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = r.user_id WHERE id =
      r.id;
    INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id,
      before, after, origin)
    VALUES (NEW.operator_id, NULL, NULL, 'ROLE_REVOKED', 'role_assignment', r.id::text,
            jsonb_build_object('user_id', r.user_id, 'role', r.role, 'scope_type', r.scope_type,
                               'scope_id', r.scope_id, 'revoked_at', NULL),
            jsonb_build_object('user_id', r.user_id, 'role', r.role, 'scope_type', r.scope_type,
                               'scope_id', r.scope_id, 'reason', 'EVENT_CLOSED'),
            'EVENT_CLOSED');
  END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION event_closed_end_staff_roles() FROM PUBLIC;
CREATE TRIGGER event_closed_end_staff_roles AFTER UPDATE OF status ON event
  FOR EACH ROW WHEN (NEW.status = 'CLOSED' AND OLD.status IS DISTINCT FROM 'CLOSED')
  EXECUTE FUNCTION event_closed_end_staff_roles();

-- 6. party.parent_id des commerçants (R-18)
-- --------------------------------------------------------------------------
-- L'organisateur parent = celui des événements où le commerçant a une participation. Un commerçant
-- sans organisateur
-- ou avec plusieurs ne se remplit pas : la migration s'arrête (échec voulu, liste nommée).
CREATE FUNCTION fill_merchant_parents() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE bad text; filled int;
BEGIN
  SELECT string_agg(m.id::text || ' (' || m.legal_name || ' : ' || coalesce(o.n, 0) ||
    ' organisateur(s))',
                    ', ' ORDER BY m.id)
    INTO bad
    FROM party m
    LEFT JOIN LATERAL (SELECT count(DISTINCT e.organizer_id) AS n
                         FROM merchant_participation mp JOIN event e ON e.id = mp.event_id
                        WHERE mp.merchant_id = m.id) o ON true
   WHERE m.kind = 'MERCHANT' AND m.parent_id IS NULL AND coalesce(o.n, 0) <> 1;
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Migration 0128 : commerçants sans organisateur parent unique : %', bad
      USING ERRCODE = 'P0001';
  END IF;
  UPDATE party m SET parent_id = (SELECT DISTINCT e.organizer_id
                                    FROM merchant_participation mp JOIN event e ON e.id =
                                      mp.event_id
                                   WHERE mp.merchant_id = m.id)
   WHERE m.kind = 'MERCHANT' AND m.parent_id IS NULL;
  GET DIAGNOSTICS filled = ROW_COUNT;
  RETURN filled;
END $$;
REVOKE ALL ON FUNCTION fill_merchant_parents() FROM PUBLIC;
SELECT fill_merchant_parents();

-- 7. Vendeurs : qui administre (data-model §2)
-- -----------------------------------------------------------------------
-- Sans OPERATOR_ADMIN (renforcement) ; avec l'ORGANIZER_ADMIN de l'organisateur parent d'un
-- commerçant INTERNE
-- (parent_id et aucune participation EXTERNAL) ; MERCHANT_ADMIN du commerçant inchangé. INTERNE :
-- jamais accordée.
CREATE OR REPLACE FUNCTION vendor_admin_allowed(p_operator uuid, p_merchant uuid, p_actor uuid)
  RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app_user u
      JOIN role_assignment a ON a.user_id = u.id AND a.revoked_at IS NULL
     WHERE u.id = p_actor AND u.operator_id = p_operator AND u.status = 'ACTIVE'
       AND a.operator_id = p_operator AND p_merchant IS NOT NULL
       AND ((a.role = 'MERCHANT_ADMIN' AND a.scope_type = 'MERCHANT' AND a.scope_id = p_merchant)
            OR (a.role = 'ORGANIZER_ADMIN' AND a.scope_type = 'ORGANIZER'
                AND EXISTS (SELECT 1 FROM party m
                             WHERE m.id = p_merchant AND m.kind = 'MERCHANT' AND m.operator_id =
                               p_operator
                               AND m.parent_id = a.scope_id)
                AND NOT EXISTS (SELECT 1 FROM merchant_participation mp
                                 WHERE mp.merchant_id = p_merchant AND mp.link_type = 'EXTERNAL'))))
$$;
REVOKE ALL ON FUNCTION vendor_admin_allowed(uuid, uuid, uuid) FROM PUBLIC;

-- 8. Portée d'une personne sur une autre (interfaces.md §2)
-- ----------------------------------------------------------
-- 'MANAGES' : l'appelant gère au moins un rôle actif de la cible ; 'READS' : il la voit
-- (descendance) sans la gérer ;
-- 'NONE' : hors périmètre OU inconnue (même résultat, même requête : pas d'oracle). Jamais
-- 'MANAGES' pour soi-même.
-- Une seule requête, sans branche selon l'existence de la cible. Les règles reprennent la table de
-- interfaces.md §2. Session du prestataire (app.operator_id) : appelant et cible doivent en être ;
-- session sans prestataire : appelant de la plateforme seulement. Sinon 'NONE' (sans oracle).
CREATE FUNCTION user_scope_check(p_caller uuid, p_target uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH s AS (SELECT nullif(current_setting('app.operator_id', true), '')::uuid AS op),
  cu AS (SELECT u.id, u.operator_id FROM app_user u, s
          WHERE u.id = p_caller AND u.status = 'ACTIVE'
            AND ((s.op IS NULL AND u.operator_id IS NULL) OR u.operator_id = s.op)),
  c AS (SELECT cu.operator_id, ra.role, ra.scope_id
          FROM cu JOIN role_assignment ra ON ra.user_id = cu.id AND ra.revoked_at IS NULL),
  t AS (SELECT u.id, u.operator_id, u.created_by FROM app_user u, s
         WHERE u.id = p_target AND (s.op IS NULL OR u.operator_id = s.op)),
  tr AS (SELECT ra.role, ra.scope_type, ra.scope_id, e.organizer_id AS event_org, m.parent_id AS
    merchant_org
           FROM role_assignment ra
           LEFT JOIN event e ON ra.scope_type = 'EVENT' AND e.id = ra.scope_id
           LEFT JOIN party m ON ra.scope_type = 'MERCHANT' AND m.id = ra.scope_id
          WHERE ra.user_id = p_target AND ra.revoked_at IS NULL),
  manages AS (
    SELECT EXISTS (
      SELECT 1 FROM c CROSS JOIN t CROSS JOIN tr
       WHERE p_caller <> p_target
         AND ((c.role = 'PLATFORM_ADMIN' AND tr.role = 'OPERATOR_ADMIN')
              OR (c.role = 'OPERATOR_ADMIN' AND c.operator_id = t.operator_id
                  AND tr.role IN ('OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'PERSONALIZER'))
              OR (c.role = 'ORGANIZER_ADMIN' AND c.operator_id = t.operator_id
                  AND ((tr.role IN ('SUPERVISOR', 'CASHIER') AND tr.scope_type = 'EVENT'
                        AND tr.event_org = c.scope_id)
                       OR (tr.role = 'MERCHANT_ADMIN' AND tr.merchant_org = c.scope_id)))
              OR (c.role = 'MERCHANT_ADMIN' AND c.operator_id = t.operator_id
                  AND tr.role = 'MERCHANT_ADMIN' AND tr.scope_type = 'MERCHANT'
                  AND tr.scope_id = c.scope_id))) AS yes),
  reads AS (
    SELECT (EXISTS (SELECT 1 FROM cu WHERE cu.id = p_target)
            OR EXISTS (
      SELECT 1 FROM c CROSS JOIN t
       WHERE (c.role = 'PLATFORM_ADMIN')
          OR (c.role = 'OPERATOR_ADMIN' AND c.operator_id = t.operator_id)
          OR (c.operator_id = t.operator_id AND t.created_by = p_caller)
          OR (c.role = 'ORGANIZER_ADMIN' AND c.operator_id = t.operator_id
              AND EXISTS (SELECT 1 FROM tr
                           WHERE (tr.role = 'ORGANIZER_ADMIN' AND tr.scope_id = c.scope_id)
                              OR (tr.scope_type = 'EVENT' AND tr.event_org = c.scope_id)
                              OR (tr.scope_type = 'ORGANIZER' AND tr.scope_id = c.scope_id)
                              OR (tr.scope_type = 'MERCHANT' AND tr.merchant_org = c.scope_id)))
          OR (c.role = 'MERCHANT_ADMIN' AND c.operator_id = t.operator_id
              AND EXISTS (SELECT 1 FROM tr WHERE tr.scope_type = 'MERCHANT' AND tr.scope_id =
                c.scope_id)))
           ) AS yes)
  SELECT CASE WHEN (SELECT yes FROM manages) THEN 'MANAGES'
              WHEN (SELECT yes FROM reads) THEN 'READS'
              ELSE 'NONE' END
$$;
REVOKE ALL ON FUNCTION user_scope_check(uuid, uuid) FROM PUBLIC;

-- 9. Réactivation (R-21)
-- ---------------------------------------------------------------------------------------------
-- Seul chemin DISABLED -> ACTIVE. L'acteur est REVÉRIFIÉ en base : ni soi-même, ni une personne
-- désactivée ; il gère
-- la cible (user_scope_check) ou est OPERATOR_ADMIN actif du prestataire de la cible. Aucune
-- attribution n'est
-- touchée : un rôle retiré le reste (on ne ressuscite rien). Toute autre situation : CL001.
CREATE FUNCTION user_reactivate(p_user uuid, p_actor uuid) RETURNS void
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
                      AND ra.role = 'OPERATOR_ADMIN' AND ra.revoked_at IS NULL))) THEN
    RAISE EXCEPTION 'Réactivation refusée' USING ERRCODE = 'CL001';
  END IF;
  PERFORM set_config('app.reactivating', p_user::text, true);
  UPDATE app_user SET status = 'ACTIVE', disabled_at = NULL WHERE id = p_user;
  PERFORM set_config('app.reactivating', '', true);
END $$;
REVOKE ALL ON FUNCTION user_reactivate(uuid, uuid) FROM PUBLIC;

-- 10. Retrait des rôles hors règle (FR-008, data-model §6)
-- -----------------------------------------------------------
-- Appelée UNE fois ci-dessous, par la migration (propriétaire, prestataire posé ligne à ligne comme
-- create_platform_admin) ; EXECUTE à personne d'autre. Retire (revoked_by = la personne elle-même,
-- R-17) :
--   - les SUPERVISOR, CASHIER et MERCHANT_ADMIN accordés par un OPERATOR_ADMIN du même prestataire
--     qui n'est pas
--     ORGANIZER_ADMIN de l'organisateur concerné ;
--   - les SUPERVISOR et CASHIER de portée ORGANIZER.
-- Conservés : granted_by NULL de portée EVENT, et ceux d'un ORGANIZER_ADMIN de l'organisateur
-- concerné.
-- Une ligne d'audit ROLE_REVOKED par retrait (actor_id NULL, origin MIGRATION_0128, raison
-- MIGRATION_0128_HORS_REGLE).
CREATE FUNCTION retire_out_of_rule_roles() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE op uuid; prev text; r record; removed int := 0; audited int := 0;
BEGIN
  prev := coalesce(current_setting('app.operator_id', true), '');
  FOR op IN SELECT id FROM party WHERE kind = 'OPERATOR' ORDER BY id LOOP
    PERFORM set_config('app.operator_id', op::text, true);
    FOR r IN
      SELECT ra.id, ra.user_id, ra.role, ra.scope_type, ra.scope_id
        FROM role_assignment ra
        LEFT JOIN event e ON ra.scope_type = 'EVENT' AND e.id = ra.scope_id
        LEFT JOIN party m ON ra.scope_type = 'MERCHANT' AND m.id = ra.scope_id
       WHERE ra.operator_id = op AND ra.revoked_at IS NULL
         AND ((ra.role IN ('SUPERVISOR', 'CASHIER') AND ra.scope_type = 'ORGANIZER')
              OR (ra.role IN ('SUPERVISOR', 'CASHIER', 'MERCHANT_ADMIN')
                  AND ra.granted_by IS NOT NULL
                  AND EXISTS (SELECT 1 FROM role_assignment g
                               WHERE g.user_id = ra.granted_by AND g.role = 'OPERATOR_ADMIN'
                                 AND g.operator_id = op AND g.revoked_at IS NULL)
                  AND NOT EXISTS (SELECT 1 FROM role_assignment g
                                   WHERE g.user_id = ra.granted_by AND g.role = 'ORGANIZER_ADMIN'
                                     AND g.revoked_at IS NULL
                                     AND g.scope_id = CASE ra.scope_type WHEN 'EVENT' THEN
                                       e.organizer_id
                                                        WHEN 'ORGANIZER' THEN ra.scope_id
                                                        WHEN 'MERCHANT' THEN m.parent_id END)))
       ORDER BY ra.id
    LOOP
      UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = r.user_id WHERE id =
        r.id;
      removed := removed + 1;
      INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id,
        before, after,
                             origin)
      VALUES (op, NULL, NULL, 'ROLE_REVOKED', 'role_assignment', r.id::text,
              jsonb_build_object('user_id', r.user_id, 'role', r.role, 'scope_type', r.scope_type,
                                 'scope_id', r.scope_id, 'revoked_at', NULL),
              jsonb_build_object('user_id', r.user_id, 'role', r.role, 'scope_type', r.scope_type,
                                 'scope_id', r.scope_id, 'reason', 'MIGRATION_0128_HORS_REGLE'),
              'MIGRATION_0128');
      audited := audited + 1;
    END LOOP;
  END LOOP;
  PERFORM set_config('app.operator_id', prev, true);
  IF removed <> audited THEN
    RAISE EXCEPTION 'Migration 0128 : % rôle(s) retiré(s), % ligne(s) d''audit', removed, audited
      USING ERRCODE = 'P0001';
  END IF;
  RETURN removed;
END $$;
REVOKE ALL ON FUNCTION retire_out_of_rule_roles() FROM PUBLIC;
SELECT retire_out_of_rule_roles();
