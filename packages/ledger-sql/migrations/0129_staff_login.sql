-- Migration 0129 : connexion du personnel (mission E, personnel-droits ; lot WP03 ;
-- interfaces.md §3, E9, E11 ; data-model §1, §2, §4, §5 ; ADR-360 à ADR-362, OP-N333 à OP-N336).
-- Contenu :
--   1. cashier_activation_code : plafond de 5 essais tenu en base ; cashier_code_attempt et
--      cashier_code_consume (comptage AVANT la comparaison, faite côté API en temps constant).
--   2. vendor_activation_code et vendor_code_issue / _attempt, vendor_activate, vendor_change_pin,
--      vendor_unlock ; vendor.pin_hash nullable (SELF_CHOSEN) ; vendor_public.pin_set.
--   3. staff_pin_lock, begin_staff_pin_check, staff_pin_check_ok, staff_unlock : essais de PIN du
--      caissier et du valideur comptés d'abord, par personne, 5 puis 15 minutes.
--   4. staff_mirror_account et ses fonctions (aucune empreinte de PIN en base).
--   5. staff_session (session liée au terminal) et sa révocation (clôture de l'événement,
--      retrait du rôle CASHIER).
--   6. approval_token_grant : liaison du jeton d'approbation à l'action, en ajout seul.
--   7. approval_token_use : appelant terminal sans session pour unlockVendor et unlockCashier
--      seulement (ADR-367, OP-N341).
-- Règle (refus 1 de WP02) : une variable de session (set_config) n'est JAMAIS une preuve ; chaque
-- fonction qui reçoit une identité (personne, auteur, vendeur, terminal, valideur) vérifie que
-- l'objet appartient au prestataire de la session (app.operator_id) et ne rend pas de réponse
-- différente selon que l'objet existe ou non hors de ce périmètre.
-- Aucun nom de rôle cashless_* dans cette migration : les droits sont dans post-roles.sql (§ 27).
-- Erreurs : CL087 code du caissier ; CL088 PIN du personnel verrouillé ; CL090 code du vendeur ;
-- CL091 liaison du jeton d'approbation ; CL001 paramètre ou auteur refusé ; no_data_found objet
-- introuvable ou d'un autre prestataire. Jamais CL065 à CL085.
-- A FAIRE RELIRE PAR UNE PERSONNE (compteurs de PIN, sessions, liaison d'approbation).

-- 1. Codes d'activation du caissier (et du superviseur, E9)
-- --------------------------------------------------------------------------------------------
-- Le plafond de 5 essais est posé en base (0120 ne bornait que par le bas).
UPDATE cashier_activation_code SET attempts = 5 WHERE attempts > 5;
ALTER TABLE cashier_activation_code
  ADD CONSTRAINT cashier_code_attempts_max CHECK (attempts <= 5);

-- E9 (décision du porteur, DM-01M9RHY1R4K37NDP6RW866BXBG) : le code d'activation s'émet aussi
-- pour un SUPERVISOR ; 0120 n'acceptait que CASHIER. Seul changement : le rôle de la cible. Auteur
-- inchangé : ORGANIZER_ADMIN actif de l'organisateur de l'événement de la cible.
CREATE OR REPLACE FUNCTION cashier_activation_code_issue(p_user uuid, p_code_hmac text,
                                                         p_actor uuid) RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE u app_user%ROWTYPE; v_exp timestamptz := clock_timestamp() + interval '72 hours';
BEGIN
  SELECT * INTO u FROM app_user WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR u.operator_id IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  PERFORM assert_tenant(u.operator_id);
  IF p_actor IS NULL OR p_code_hmac IS NULL OR p_code_hmac !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Code caissier : paramètres invalides' USING ERRCODE = 'CL001';
  END IF;
  IF u.status <> 'ACTIVE' OR NOT EXISTS (
       SELECT 1 FROM role_assignment c WHERE c.user_id = u.id AND c.operator_id = u.operator_id
          AND c.role IN ('CASHIER', 'SUPERVISOR') AND c.revoked_at IS NULL
          AND EXISTS (SELECT 1 FROM role_assignment o JOIN app_user au ON au.id = o.user_id
                       WHERE o.user_id = p_actor AND o.operator_id = u.operator_id
                         AND o.role = 'ORGANIZER_ADMIN' AND o.revoked_at IS NULL
                         AND au.status = 'ACTIVE' AND au.operator_id = u.operator_id
                         AND o.scope_type = 'ORGANIZER'
                         AND o.scope_id = CASE c.scope_type WHEN 'ORGANIZER' THEN c.scope_id
                               ELSE (SELECT e.organizer_id FROM event e
                                      WHERE e.id = c.scope_id) END)) THEN
    RAISE EXCEPTION 'Code caissier : personne ou auteur non autorisé' USING ERRCODE = 'CL041';
  END IF;
  UPDATE cashier_activation_code SET cancelled_at = clock_timestamp()
   WHERE user_id = p_user AND used_at IS NULL AND cancelled_at IS NULL;
  INSERT INTO cashier_activation_code (operator_id, user_id, code_hmac, expires_at, created_by)
  VALUES (u.operator_id, p_user, p_code_hmac, v_exp, p_actor);
  RETURN v_exp;
END $$;
REVOKE ALL ON FUNCTION cashier_activation_code_issue(uuid, text, uuid) FROM PUBLIC;

-- Une personne du prestataire de la session, ACTIVE, avec un rôle CASHIER ou SUPERVISOR actif.
CREATE FUNCTION staff_code_person_ok(p_op uuid, p_user uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app_user u JOIN role_assignment ra ON ra.user_id = u.id
     WHERE u.id = p_user AND u.operator_id = p_op AND u.status = 'ACTIVE'
       AND ra.operator_id = p_op AND ra.revoked_at IS NULL
       AND ra.role IN ('CASHIER', 'SUPERVISOR'))
$$;
REVOKE ALL ON FUNCTION staff_code_person_ok(uuid, uuid) FROM PUBLIC;

-- Compte l'essai AVANT toute comparaison (verrou de ligne : deux essais simultanés se suivent) et
-- rend l'empreinte du code ouvert. Personne inconnue, hors du prestataire, sans rôle, sans code
-- ouvert ou code expiré : la même ligne (NULL, NULL), sans écriture. 6e essai : CL087.
CREATE FUNCTION cashier_code_attempt(p_user uuid) RETURNS TABLE (code_id uuid, code_hmac text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  c cashier_activation_code%ROWTYPE;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_user IS NULL OR NOT staff_code_person_ok(v_op, p_user) THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text;
    RETURN;
  END IF;
  SELECT * INTO c FROM cashier_activation_code k
   WHERE k.user_id = p_user AND k.operator_id = v_op AND k.used_at IS NULL
     AND k.cancelled_at IS NULL AND k.expires_at > clock_timestamp()
     FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text;
    RETURN;
  END IF;
  IF c.attempts >= 5 THEN
    RAISE EXCEPTION 'Code d''activation épuisé' USING ERRCODE = 'CL087';
  END IF;
  UPDATE cashier_activation_code k SET attempts = k.attempts + 1 WHERE k.id = c.id;
  RETURN QUERY SELECT c.id, c.code_hmac;
END $$;
REVOKE ALL ON FUNCTION cashier_code_attempt(uuid) FROM PUBLIC;

-- Consomme le code (usage unique) APRÈS que l'API l'a comparé : le code doit avoir été essayé
-- (attempts >= 1), être ouvert, non expiré, de cette personne ; la personne est toujours éligible ;
-- l'auteur est une personne du prestataire de la session. Tout refus : CL087, même message.
CREATE FUNCTION cashier_code_consume(p_user uuid, p_code_id uuid, p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_user IS NULL OR p_code_id IS NULL OR p_actor IS NULL
     OR NOT staff_code_person_ok(v_op, p_user)
     OR NOT EXISTS (SELECT 1 FROM app_user a
                     WHERE a.id = p_actor AND a.operator_id = v_op AND a.status = 'ACTIVE') THEN
    RAISE EXCEPTION 'Code d''activation invalide' USING ERRCODE = 'CL087';
  END IF;
  UPDATE cashier_activation_code k SET used_at = clock_timestamp()
   WHERE k.id = p_code_id AND k.user_id = p_user AND k.operator_id = v_op
     AND k.used_at IS NULL AND k.cancelled_at IS NULL AND k.expires_at > clock_timestamp()
     AND k.attempts BETWEEN 1 AND 5;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Code d''activation invalide' USING ERRCODE = 'CL087';
  END IF;
END $$;
REVOKE ALL ON FUNCTION cashier_code_consume(uuid, uuid, uuid) FROM PUBLIC;

-- 2. Vendeurs : code d'activation, PIN facultatif à la création
-- --------------------------------------------------------------------------------------------
CREATE TABLE vendor_activation_code (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id  uuid NOT NULL REFERENCES party(id),
  vendor_id    uuid NOT NULL REFERENCES vendor(id),
  code_hmac    text NOT NULL CHECK (code_hmac ~ '^[0-9a-f]{64}$'),
  expires_at   timestamptz NOT NULL,
  attempts     int NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  used_at      timestamptz,
  cancelled_at timestamptz,
  created_by   uuid NOT NULL REFERENCES app_user(id),
  created_at   timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT vendor_code_closed_once CHECK (used_at IS NULL OR cancelled_at IS NULL)
);
CREATE UNIQUE INDEX vendor_activation_code_one_open ON vendor_activation_code (vendor_id)
  WHERE used_at IS NULL AND cancelled_at IS NULL;
ALTER TABLE vendor_activation_code ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendor_activation_code FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON vendor_activation_code
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON vendor_activation_code FROM PUBLIC;

-- Vendeur sans PIN (SELF_CHOSEN) : pin_hash nullable ; le CHECK vendor_pin_hash reste valable pour
-- une valeur non NULL. pin_set : la vue ne rend jamais l'empreinte.
ALTER TABLE vendor ALTER COLUMN pin_hash DROP NOT NULL;
CREATE OR REPLACE VIEW vendor_public WITH (security_barrier = true) AS
  SELECT v.id, v.operator_id, v.merchant_id, v.display_name, v.status,
         (v.locked_at IS NOT NULL) AS locked,
         (v.pin_hash IS NOT NULL) AS pin_set
    FROM vendor v
   WHERE v.operator_id = nullif(current_setting('app.operator_id', true), '')::uuid;

-- create_vendor : p_pin_hash facultatif (NULL en SELF_CHOSEN) ; non NULL, il reste un PHC argon2id.
CREATE OR REPLACE FUNCTION create_vendor(p_merchant uuid, p_display_name text, p_pin_hash text,
                                         p_actor uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v_name text := btrim(p_display_name);
  v_id uuid;
BEGIN
  IF v_operator IS NULL OR p_merchant IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_name IS NULL OR length(v_name) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'Vendeur : nom de 1 à 80 caractères' USING ERRCODE = 'CL001';
  END IF;
  -- Message sans la valeur : l'empreinte n'apparaît jamais dans une erreur.
  IF p_pin_hash IS NOT NULL
     AND (p_pin_hash NOT LIKE '$argon2id$v=19$%' OR length(p_pin_hash) > 200) THEN
    RAISE EXCEPTION 'Vendeur : empreinte du PIN invalide' USING ERRCODE = 'CL001';
  END IF;
  PERFORM 1 FROM party WHERE id = p_merchant AND kind = 'MERCHANT' AND operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_actor IS NULL OR NOT vendor_admin_allowed(v_operator, p_merchant, p_actor) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  INSERT INTO vendor (operator_id, merchant_id, display_name, pin_hash, status, failed_attempts,
                      created_by, created_at, updated_at)
  VALUES (v_operator, p_merchant, v_name, p_pin_hash, 'ACTIVE', 0, p_actor, now(), now())
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION create_vendor(uuid, text, text, uuid) FROM PUBLIC;

-- begin_vendor_pin_check : corps de 0031 repris ; un vendeur sans PIN reçoit une empreinte
-- factice (jamais vérifiable) : même réponse, même essai compté qu'un PIN faux.
CREATE OR REPLACE FUNCTION begin_vendor_pin_check(p_vendor uuid, p_device uuid)
RETURNS TABLE (check_id uuid, pin_hash text, locked boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  d device%ROWTYPE;
  v vendor%ROWTYPE;
  v_merchant uuid;
  v_attempts int;
  v_check uuid;
BEGIN
  IF v_operator IS NULL OR p_device IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO d FROM device WHERE id = p_device AND operator_id = v_operator FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF d.status = 'REVOKED' THEN
    RAISE EXCEPTION 'Terminal révoqué' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF d.status = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Terminal suspendu' USING ERRCODE = 'CL030';
  END IF;
  IF p_vendor IS NULL OR d.pos_id IS NULL OR d.app_mode NOT IN ('CATALOG_POS','KEYPAD_TPE') THEN
    RETURN;
  END IF;
  SELECT mp.merchant_id INTO v_merchant
    FROM point_of_sale p JOIN merchant_participation mp ON mp.id = p.participation_id
   WHERE p.id = d.pos_id AND p.operator_id = v_operator AND mp.operator_id = v_operator;
  IF v_merchant IS NULL THEN
    RETURN;
  END IF;
  SELECT * INTO v FROM vendor
   WHERE id = p_vendor AND operator_id = v_operator AND merchant_id = v_merchant FOR UPDATE;
  IF NOT FOUND OR v.status <> 'ACTIVE' OR v.locked_at IS NOT NULL THEN
    RETURN;
  END IF;
  v_attempts := v.failed_attempts + 1;
  IF v_attempts >= 5 THEN
    UPDATE vendor SET failed_attempts = 5, locked_at = now()
     WHERE id = v.id AND operator_id = v_operator;
    DELETE FROM vendor_pin_check
     WHERE vendor_id = v.id AND operator_id = v_operator AND used_at IS NULL;
    UPDATE vendor_session SET closed_at = now(), closed_reason = 'VENDOR_LOCKED'
     WHERE vendor_id = v.id AND operator_id = v_operator AND closed_at IS NULL;
  ELSE
    UPDATE vendor SET failed_attempts = v_attempts WHERE id = v.id AND operator_id = v_operator;
  END IF;
  INSERT INTO vendor_pin_check (operator_id, vendor_id, device_id, created_at, expires_at)
  VALUES (v_operator, v.id, d.id, now(), now() + interval '30 seconds')
  RETURNING id INTO v_check;
  RETURN QUERY SELECT v_check,
    -- Empreinte factice : sel de 16 octets (argon2 refuse un sel court, ce qui rendait un 500).
    coalesce(v.pin_hash, '$argon2id$v=19$m=19456,t=2,p=1$ZmFjdGljZTAxMjlzZWwwMQ$'
                         || repeat('A', 43)),
    v_attempts >= 5;
END $$;
REVOKE ALL ON FUNCTION begin_vendor_pin_check(uuid, uuid) FROM PUBLIC;

-- open_vendor_session : corps de 0031 repris ; un vendeur sans PIN n'ouvre jamais de session.
CREATE OR REPLACE FUNCTION open_vendor_session(p_check uuid, p_device uuid)
RETURNS TABLE (vendor_session_id uuid, vendor_id uuid, vendor_display_name text,
               expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  d device%ROWTYPE;
  v vendor%ROWTYPE;
  c vendor_pin_check%ROWTYPE;
  v_vendor uuid;
  v_merchant uuid;
  v_session uuid;
  v_expires timestamptz;
BEGIN
  IF v_operator IS NULL OR p_device IS NULL OR p_check IS NULL THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  SELECT * INTO d FROM device WHERE id = p_device AND operator_id = v_operator FOR SHARE;
  IF NOT FOUND OR d.status <> 'ACTIVE' OR d.pos_id IS NULL
     OR d.app_mode NOT IN ('CATALOG_POS','KEYPAD_TPE') THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  SELECT mp.merchant_id INTO v_merchant
    FROM point_of_sale p JOIN merchant_participation mp ON mp.id = p.participation_id
   WHERE p.id = d.pos_id AND p.operator_id = v_operator AND mp.operator_id = v_operator;
  SELECT k.vendor_id INTO v_vendor FROM vendor_pin_check k
   WHERE k.id = p_check AND k.operator_id = v_operator AND k.device_id = d.id;
  IF v_vendor IS NULL OR v_merchant IS NULL THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  SELECT * INTO v FROM vendor x WHERE x.id = v_vendor AND x.operator_id = v_operator FOR UPDATE;
  IF NOT FOUND OR v.status <> 'ACTIVE' OR v.locked_at IS NOT NULL
     OR v.merchant_id <> v_merchant OR v.pin_hash IS NULL THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  SELECT * INTO c FROM vendor_pin_check k
   WHERE k.id = p_check AND k.operator_id = v_operator FOR UPDATE;
  IF NOT FOUND OR c.vendor_id <> v.id OR c.device_id <> d.id OR c.used_at IS NOT NULL
     OR c.expires_at <= now() THEN
    RAISE EXCEPTION 'Ouverture de session refusée' USING ERRCODE = 'CL033';
  END IF;
  UPDATE vendor_pin_check k SET used_at = now() WHERE k.id = c.id AND k.operator_id = v_operator;
  UPDATE vendor x SET failed_attempts = 0 WHERE x.id = v.id AND x.operator_id = v_operator;
  UPDATE vendor_session s SET closed_at = now(), closed_reason = 'REPLACED'
   WHERE s.device_id = d.id AND s.operator_id = v_operator AND s.closed_at IS NULL;
  INSERT INTO vendor_session (operator_id, vendor_id, device_id, opened_at, expires_at)
  VALUES (v_operator, v.id, d.id, now(), now() + interval '12 hours')
  RETURNING id, vendor_session.expires_at INTO v_session, v_expires;
  RETURN QUERY SELECT v_session, v.id, v.display_name, v_expires;
END $$;
REVOKE ALL ON FUNCTION open_vendor_session(uuid, uuid) FROM PUBLIC;

-- Émission du code : auteur revérifié par vendor_admin_allowed (WP02) ; l'ancien code ouvert est
-- annulé ; 72 h ; rend l'échéance. Vendeur inconnu ou hors du prestataire : même refus.
CREATE FUNCTION vendor_code_issue(p_vendor uuid, p_hmac text, p_actor uuid) RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v vendor%ROWTYPE;
  v_exp timestamptz := clock_timestamp() + interval '72 hours';
BEGIN
  IF v_op IS NULL OR p_vendor IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_hmac IS NULL OR p_hmac !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Code vendeur : paramètres invalides' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO v FROM vendor x WHERE x.id = p_vendor AND x.operator_id = v_op FOR UPDATE;
  IF NOT FOUND OR p_actor IS NULL
     OR NOT vendor_admin_allowed(v_op, v.merchant_id, p_actor) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  UPDATE vendor_activation_code k SET cancelled_at = clock_timestamp()
   WHERE k.vendor_id = v.id AND k.used_at IS NULL AND k.cancelled_at IS NULL;
  INSERT INTO vendor_activation_code (operator_id, vendor_id, code_hmac, expires_at, created_by)
  VALUES (v_op, v.id, p_hmac, v_exp, p_actor);
  RETURN v_exp;
END $$;
REVOKE ALL ON FUNCTION vendor_code_issue(uuid, text, uuid) FROM PUBLIC;

-- Essai compté AVANT la comparaison, comme le caissier ; 6e essai : CL090. Vendeur inconnu, hors
-- du prestataire, désactivé, sans code ouvert ou code expiré : (NULL, NULL), sans écriture.
CREATE FUNCTION vendor_code_attempt(p_vendor uuid) RETURNS TABLE (code_id uuid, code_hmac text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v vendor%ROWTYPE;
  c vendor_activation_code%ROWTYPE;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_vendor IS NOT NULL THEN
    SELECT * INTO v FROM vendor x WHERE x.id = p_vendor AND x.operator_id = v_op;
  END IF;
  IF p_vendor IS NULL OR v.id IS NULL OR v.status <> 'ACTIVE' THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text;
    RETURN;
  END IF;
  SELECT * INTO c FROM vendor_activation_code k
   WHERE k.vendor_id = v.id AND k.operator_id = v_op AND k.used_at IS NULL
     AND k.cancelled_at IS NULL AND k.expires_at > clock_timestamp()
     FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::uuid, NULL::text;
    RETURN;
  END IF;
  IF c.attempts >= 5 THEN
    RAISE EXCEPTION 'Code d''activation épuisé' USING ERRCODE = 'CL090';
  END IF;
  UPDATE vendor_activation_code k SET attempts = k.attempts + 1 WHERE k.id = c.id;
  RETURN QUERY SELECT c.id, c.code_hmac;
END $$;
REVOKE ALL ON FUNCTION vendor_code_attempt(uuid) FROM PUBLIC;

-- Activation (processus du PIN) : pose pin_hash seulement s'il est NULL et consomme le code
-- (essayé, ouvert, non expiré, de ce vendeur) dans la même transaction. Tout refus : CL090.
CREATE FUNCTION vendor_activate(p_vendor uuid, p_code_id uuid, p_pin_hash text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v vendor%ROWTYPE;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_vendor IS NULL OR p_code_id IS NULL OR p_pin_hash IS NULL
     OR p_pin_hash NOT LIKE '$argon2id$v=19$%' OR length(p_pin_hash) > 200 THEN
    RAISE EXCEPTION 'Code d''activation invalide' USING ERRCODE = 'CL090';
  END IF;
  SELECT * INTO v FROM vendor x WHERE x.id = p_vendor AND x.operator_id = v_op FOR UPDATE;
  IF NOT FOUND OR v.status <> 'ACTIVE' OR v.pin_hash IS NOT NULL THEN
    RAISE EXCEPTION 'Code d''activation invalide' USING ERRCODE = 'CL090';
  END IF;
  UPDATE vendor_activation_code k SET used_at = clock_timestamp()
   WHERE k.id = p_code_id AND k.vendor_id = v.id AND k.operator_id = v_op
     AND k.used_at IS NULL AND k.cancelled_at IS NULL AND k.expires_at > clock_timestamp()
     AND k.attempts BETWEEN 1 AND 5;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Code d''activation invalide' USING ERRCODE = 'CL090';
  END IF;
  UPDATE vendor x SET pin_hash = p_pin_hash, failed_attempts = 0, locked_at = NULL,
         updated_at = now()
   WHERE x.id = v.id AND x.operator_id = v_op;
END $$;
REVOKE ALL ON FUNCTION vendor_activate(uuid, uuid, text) FROM PUBLIC;

-- Changement de PIN par le vendeur (l'ancien PIN a été vérifié par begin_vendor_pin_check) :
-- remplace l'empreinte, retire les essais non utilisés, ferme les sessions (PIN_CHANGED).
CREATE FUNCTION vendor_change_pin(p_vendor uuid, p_new_hash text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v vendor%ROWTYPE;
BEGIN
  IF v_op IS NULL OR p_vendor IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_new_hash IS NULL OR p_new_hash NOT LIKE '$argon2id$v=19$%' OR length(p_new_hash) > 200 THEN
    RAISE EXCEPTION 'Vendeur : empreinte du PIN invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO v FROM vendor x WHERE x.id = p_vendor AND x.operator_id = v_op FOR UPDATE;
  IF NOT FOUND OR v.status <> 'ACTIVE' OR v.pin_hash IS NULL OR v.locked_at IS NOT NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  UPDATE vendor x SET pin_hash = p_new_hash, failed_attempts = 0, locked_at = NULL,
         updated_at = now()
   WHERE x.id = v.id AND x.operator_id = v_op;
  DELETE FROM vendor_pin_check k
   WHERE k.vendor_id = v.id AND k.operator_id = v_op AND k.used_at IS NULL;
  UPDATE vendor_session s SET closed_at = now(), closed_reason = 'PIN_CHANGED'
   WHERE s.vendor_id = v.id AND s.operator_id = v_op AND s.closed_at IS NULL;
END $$;
REVOKE ALL ON FUNCTION vendor_change_pin(uuid, text) FROM PUBLIC;

-- set_vendor_pin est une REINITIALISATION (setVendorPin) : un hash NULL remet le vendeur « à
-- activer » (SELF_CHOSEN : pin_hash NULL, vendor_activate possible ensuite) ; un hash non NULL
-- garde exactement le comportement de 0031. Dans les deux cas : blocage levé, compteur à 0,
-- essais non utilisés retirés, sessions ouvertes fermées (PIN_CHANGED).
-- Contrôles d'auteur et de prestataire inchangés (hors périmètre : no_data_found
-- sans oracle). Droits inchangés (REPLACE les garde).
CREATE OR REPLACE FUNCTION set_vendor_pin(p_vendor uuid, p_pin_hash text, p_actor uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v vendor%ROWTYPE;
BEGIN
  IF v_operator IS NULL OR p_vendor IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_pin_hash IS NOT NULL
     AND (p_pin_hash NOT LIKE '$argon2id$v=19$%' OR length(p_pin_hash) > 200) THEN
    RAISE EXCEPTION 'Vendeur : empreinte du PIN invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO v FROM vendor WHERE id = p_vendor AND operator_id = v_operator FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_actor IS NULL OR NOT vendor_admin_allowed(v_operator, v.merchant_id, p_actor) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  UPDATE vendor SET pin_hash = p_pin_hash, failed_attempts = 0, locked_at = NULL, updated_at = now()
   WHERE id = v.id AND operator_id = v_operator;
  DELETE FROM vendor_pin_check
   WHERE vendor_id = v.id AND operator_id = v_operator AND used_at IS NULL;
  UPDATE vendor_session SET closed_at = now(), closed_reason = 'PIN_CHANGED'
   WHERE vendor_id = v.id AND operator_id = v_operator AND closed_at IS NULL;
END $$;

-- Déblocage : compteur et blocage à zéro, pin_hash INTACT. L'auteur est revérifié en base :
-- administrateur du commerçant (vendor_admin_allowed) OU SUPERVISOR actif (portée EVENT) d'un
-- événement non clos de l'organisateur parent du commerçant du vendeur (ADR-363, décision du
-- porteur). Un vendeur n'est pas une personne (aucun lien vendor -> app_user) : il ne peut pas se
-- débloquer lui-même.
CREATE FUNCTION vendor_unlock(p_vendor uuid, p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v vendor%ROWTYPE;
BEGIN
  IF v_op IS NULL OR p_vendor IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO v FROM vendor x WHERE x.id = p_vendor AND x.operator_id = v_op FOR UPDATE;
  IF NOT FOUND OR p_actor IS NULL
     OR (NOT vendor_admin_allowed(v_op, v.merchant_id, p_actor)
         AND NOT EXISTS (
           SELECT 1 FROM app_user a
             JOIN role_assignment sr ON sr.user_id = a.id AND sr.operator_id = v_op
             JOIN event ev ON ev.id = sr.scope_id AND ev.operator_id = v_op
             JOIN party m ON m.id = v.merchant_id AND m.operator_id = v_op
            WHERE a.id = p_actor AND a.operator_id = v_op AND a.status = 'ACTIVE'
              AND sr.role = 'SUPERVISOR' AND sr.scope_type = 'EVENT' AND sr.revoked_at IS NULL
              AND ev.status <> 'CLOSED' AND ev.organizer_id = m.parent_id)) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  UPDATE vendor x SET failed_attempts = 0, locked_at = NULL, updated_at = now()
   WHERE x.id = v.id AND x.operator_id = v_op;
END $$;
REVOKE ALL ON FUNCTION vendor_unlock(uuid, uuid) FROM PUBLIC;

-- 3. Essais de PIN du caissier et du valideur (comptés d'abord, par personne)
-- --------------------------------------------------------------------------------------------
CREATE TABLE staff_pin_lock (
  user_id         uuid PRIMARY KEY REFERENCES app_user(id),
  operator_id     uuid NOT NULL REFERENCES party(id),
  failed_attempts int NOT NULL DEFAULT 0 CHECK (failed_attempts BETWEEN 0 AND 5),
  locked_until    timestamptz,
  last_attempt_at timestamptz,
  CONSTRAINT staff_pin_lock_shape CHECK ((failed_attempts = 5) = (locked_until IS NOT NULL))
);
ALTER TABLE staff_pin_lock ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_pin_lock FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON staff_pin_lock
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON staff_pin_lock FROM PUBLIC;

-- Personne ACTIVE du prestataire avec un des rôles donnés, sur l'événement d'un terminal ACTIVE du
-- prestataire. Appui interne (aucun droit d'exécution).
CREATE FUNCTION staff_role_on_device(p_op uuid, p_user uuid, p_device uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM device d
      JOIN app_user u ON u.operator_id = d.operator_id
      JOIN role_assignment ra ON ra.user_id = u.id AND ra.operator_id = d.operator_id
     WHERE d.id = p_device AND d.operator_id = p_op AND d.status = 'ACTIVE'
       AND d.event_id IS NOT NULL AND u.id = p_user AND u.status = 'ACTIVE'
       AND ra.revoked_at IS NULL AND ra.role = ANY (p_roles)
       AND ra.scope_type = 'EVENT' AND ra.scope_id = d.event_id)
$$;
REVOKE ALL ON FUNCTION staff_role_on_device(uuid, uuid, uuid, text[]) FROM PUBLIC;

-- Compte l'essai AVANT que l'API appelle Keycloak. 'OK' : l'essai est compté, l'API peut vérifier
-- le PIN. 'REFUSED' : personne inconnue, d'un autre prestataire, désactivée, sans rôle CASHIER ou
-- SUPERVISOR sur l'événement du terminal, ou terminal inconnu ou inactif (même réponse, rien
-- n'est compté, Keycloak n'est pas appelé). Verrouillé (échéance future) : CL088. Le 5e essai pose
-- locked_until = maintenant + 15 minutes d'avance ; un essai après l'échéance repart de zéro.
CREATE FUNCTION begin_staff_pin_check(p_user uuid, p_device uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  l staff_pin_lock%ROWTYPE;
  v_n int;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_user IS NULL OR p_device IS NULL
     OR NOT staff_role_on_device(v_op, p_user, p_device, ARRAY['CASHIER', 'SUPERVISOR']) THEN
    RETURN 'REFUSED';
  END IF;
  INSERT INTO staff_pin_lock (user_id, operator_id) VALUES (p_user, v_op)
  ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO l FROM staff_pin_lock k WHERE k.user_id = p_user AND k.operator_id = v_op
    FOR UPDATE;
  IF NOT FOUND THEN RETURN 'REFUSED'; END IF;
  IF l.locked_until IS NOT NULL AND l.locked_until > clock_timestamp() THEN
    RAISE EXCEPTION 'PIN verrouillé' USING ERRCODE = 'CL088';
  END IF;
  v_n := CASE WHEN l.locked_until IS NOT NULL THEN 0 ELSE l.failed_attempts END;
  v_n := v_n + 1;
  UPDATE staff_pin_lock k SET failed_attempts = v_n, last_attempt_at = clock_timestamp(),
         locked_until = CASE WHEN v_n >= 5 THEN clock_timestamp() + interval '15 minutes' END
   WHERE k.user_id = p_user;
  RETURN 'OK';
END $$;
REVOKE ALL ON FUNCTION begin_staff_pin_check(uuid, uuid) FROM PUBLIC;

-- PIN bon : compteur à zéro (verrou levé, 5e essai bon compris). Sans effet pour une personne
-- d'un autre prestataire ou sans ligne.
CREATE FUNCTION staff_pin_check_ok(p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  UPDATE staff_pin_lock k SET failed_attempts = 0, locked_until = NULL
   WHERE k.user_id = p_user AND k.operator_id = v_op;
END $$;
REVOKE ALL ON FUNCTION staff_pin_check_ok(uuid) FROM PUBLIC;

-- Déblocage par un tiers : jamais soi-même ; l'auteur gère la personne (user_scope_check de WP02,
-- qui relit tout en base) OU est un SUPERVISOR actif (portée EVENT) de l'événement d'un rôle
-- CASHIER actif de la cible (interfaces.md 1.1, ADR-363). Même prestataire, revérifié en base.
-- Remet à zéro sans toucher au PIN (chez Keycloak).
CREATE FUNCTION staff_unlock(p_user uuid, p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_user IS NULL OR p_actor IS NULL OR p_actor = p_user
     OR NOT EXISTS (SELECT 1 FROM app_user u WHERE u.id = p_user AND u.operator_id = v_op)
     OR (user_scope_check(p_actor, p_user) <> 'MANAGES'
         AND NOT EXISTS (
           SELECT 1 FROM app_user a
             JOIN role_assignment sr ON sr.user_id = a.id AND sr.operator_id = v_op
             JOIN role_assignment cr ON cr.user_id = p_user AND cr.operator_id = v_op
            WHERE a.id = p_actor AND a.operator_id = v_op AND a.status = 'ACTIVE'
              AND sr.role = 'SUPERVISOR' AND sr.scope_type = 'EVENT' AND sr.revoked_at IS NULL
              AND cr.role = 'CASHIER' AND cr.scope_type = 'EVENT' AND cr.revoked_at IS NULL
              AND cr.scope_id = sr.scope_id)) THEN
    RAISE EXCEPTION 'Déblocage refusé' USING ERRCODE = 'CL001';
  END IF;
  UPDATE staff_pin_lock k SET failed_attempts = 0, locked_until = NULL
   WHERE k.user_id = p_user AND k.operator_id = v_op;
END $$;
REVOKE ALL ON FUNCTION staff_unlock(uuid, uuid) FROM PUBLIC;

-- 4. Comptes miroirs du royaume cashless-terminal
-- --------------------------------------------------------------------------------------------
-- Aucune empreinte de PIN : le PIN n'existe que chez Keycloak. Jamais d'ORGANIZER_ADMIN (OP-N336).
CREATE TABLE staff_mirror_account (
  user_id         uuid PRIMARY KEY REFERENCES app_user(id),
  operator_id     uuid NOT NULL REFERENCES party(id),
  realm           text NOT NULL CHECK (realm = 'cashless-terminal'),
  kc_subject      text NOT NULL CHECK (length(kc_subject) BETWEEN 1 AND 200),
  desired_enabled boolean NOT NULL,
  synced_enabled  boolean,
  pin_set         boolean NOT NULL DEFAULT false,
  synced_at       timestamptz,
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT staff_mirror_subject_uniq UNIQUE (realm, kc_subject)
);
ALTER TABLE staff_mirror_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_mirror_account FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON staff_mirror_account
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON staff_mirror_account FROM PUBLIC;

-- Crée ou met à jour le miroir d'une personne du prestataire de la session qui a un rôle CASHIER
-- ou SUPERVISOR actif. L'état VOULU est calculé par la base, jamais fourni par l'appelant :
-- p_enabled est l'état que Keycloak vient de confirmer (synced_enabled).
CREATE FUNCTION staff_mirror_upsert(p_user uuid, p_kc_subject text, p_enabled boolean,
                                    p_pin_set boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_user IS NULL OR p_kc_subject IS NULL OR length(p_kc_subject) NOT BETWEEN 1 AND 200
     OR p_enabled IS NULL OR p_pin_set IS NULL OR NOT staff_code_person_ok(v_op, p_user) THEN
    RAISE EXCEPTION 'Compte miroir refusé' USING ERRCODE = 'CL001';
  END IF;
  INSERT INTO staff_mirror_account (user_id, operator_id, realm, kc_subject, desired_enabled,
                                    synced_enabled, pin_set, synced_at)
  VALUES (p_user, v_op, 'cashless-terminal', p_kc_subject, true, p_enabled, p_pin_set,
          clock_timestamp())
  ON CONFLICT (user_id) DO UPDATE
    SET kc_subject = EXCLUDED.kc_subject, synced_enabled = EXCLUDED.synced_enabled,
        pin_set = EXCLUDED.pin_set, synced_at = EXCLUDED.synced_at
   WHERE staff_mirror_account.operator_id = v_op;
END $$;
REVOKE ALL ON FUNCTION staff_mirror_upsert(uuid, text, boolean, boolean) FROM PUBLIC;

-- Ajout hors liste (ADR-365, décision du porteur du 14/12/2026) : sujet Keycloak du miroir d'une
-- personne, seulement pour le prestataire de la session ; NULL sinon (aucun oracle). Identifiant
-- interne du royaume, aucun secret. Qui peut agir sur la personne reste décidé par l'API.
CREATE FUNCTION staff_mirror_subject(p_user uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT m.kc_subject FROM staff_mirror_account m
   WHERE m.user_id = p_user
     AND m.operator_id = nullif(current_setting('app.operator_id', true), '')::uuid;
$$;
REVOKE ALL ON FUNCTION staff_mirror_subject(uuid) FROM PUBLIC;

-- Rapprochement (processus de maintenance, sans session) : recalcule l'état voulu de chaque miroir
-- (personne ACTIVE avec un rôle actif CASHIER ou SUPERVISOR, jamais ORGANIZER_ADMIN), puis rend
-- les lignes dont l'état confirmé par Keycloak diffère.
CREATE FUNCTION staff_mirror_reconcile()
RETURNS TABLE (user_id uuid, kc_subject text, desired_enabled boolean, pin_set boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
BEGIN
  UPDATE staff_mirror_account m SET desired_enabled = staff_code_person_ok(m.operator_id, m.user_id)
   WHERE m.desired_enabled IS DISTINCT FROM staff_code_person_ok(m.operator_id, m.user_id);
  RETURN QUERY SELECT m.user_id, m.kc_subject, m.desired_enabled, m.pin_set
    FROM staff_mirror_account m
   WHERE m.synced_enabled IS DISTINCT FROM m.desired_enabled ORDER BY m.user_id;
END $$;
REVOKE ALL ON FUNCTION staff_mirror_reconcile() FROM PUBLIC;

-- Ajout hors liste (E12 : à signaler) : le processus de maintenance confirme l'état appliqué chez
-- Keycloak ; sans elle une ligne rendue par staff_mirror_reconcile le serait indéfiniment.
CREATE FUNCTION staff_mirror_mark_synced(p_user uuid, p_enabled boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF p_user IS NULL OR p_enabled IS NULL THEN
    RAISE EXCEPTION 'Compte miroir refusé' USING ERRCODE = 'CL001';
  END IF;
  UPDATE staff_mirror_account m SET synced_enabled = p_enabled, synced_at = clock_timestamp()
   WHERE m.user_id = p_user;
END $$;
REVOKE ALL ON FUNCTION staff_mirror_mark_synced(uuid, boolean) FROM PUBLIC;

-- Identification d'un sujet du royaume des terminaux (modèle identify_person : appelée AVANT toute
-- session de prestataire, donc non filtrée par app.operator_id). Rend la personne seulement si son
-- miroir existe ; p_issuer doit se terminer par /realms/cashless-terminal. Le filtre sur
-- desired_enabled n'est pas fait ici : l'API vérifie le statut de la personne (status rendu).
CREATE FUNCTION identify_staff_mirror(p_issuer text, p_subject text)
RETURNS TABLE (user_id uuid, operator_id uuid, status text, assignments jsonb)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.id, u.operator_id, u.status,
         coalesce((SELECT jsonb_agg(jsonb_build_object('role', ra.role, 'scope_type',
                                      ra.scope_type, 'scope_id', ra.scope_id)
                                    ORDER BY ra.granted_at, ra.id)
                     FROM role_assignment ra WHERE ra.user_id = u.id AND ra.revoked_at IS NULL),
                  '[]'::jsonb)
    FROM staff_mirror_account m JOIN app_user u ON u.id = m.user_id
   WHERE m.realm = 'cashless-terminal' AND m.kc_subject = p_subject
     AND p_issuer LIKE '%/realms/cashless-terminal'
$$;
REVOKE ALL ON FUNCTION identify_staff_mirror(text, text) FROM PUBLIC;

-- 5. Session du caissier liée au terminal (ADR-361, OP-N334)
-- --------------------------------------------------------------------------------------------
CREATE TABLE staff_session (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jti            text NOT NULL UNIQUE CHECK (length(jti) BETWEEN 1 AND 200),
  operator_id    uuid NOT NULL REFERENCES party(id),
  user_id        uuid NOT NULL REFERENCES app_user(id),
  device_id      uuid NOT NULL REFERENCES device(id),
  issued_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at     timestamptz NOT NULL,
  revoked_at     timestamptz,
  revoked_reason text CHECK (revoked_reason IN ('USER_DISABLED', 'ROLE_REVOKED', 'EVENT_CLOSED',
                                                'ACCESS_RESENT', 'REPLACED')),
  CONSTRAINT staff_session_max_12h CHECK (expires_at > issued_at
                                          AND expires_at - issued_at <= interval '12 hours'),
  CONSTRAINT staff_session_revoked_pair CHECK ((revoked_at IS NULL) = (revoked_reason IS NULL))
);
CREATE UNIQUE INDEX staff_session_one_open ON staff_session (user_id, device_id)
  WHERE revoked_at IS NULL;
CREATE INDEX staff_session_device_idx ON staff_session (device_id) WHERE revoked_at IS NULL;
ALTER TABLE staff_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_session FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON staff_session
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON staff_session FROM PUBLIC;

-- Ouvre la session : réservée au rôle CASHIER sur l'événement du terminal (le superviseur n'en a
-- pas, E9) ; une ouverte par couple (personne, terminal) : l'ancienne passe à REPLACED ; 12 h au
-- plus. Rend l'identifiant de la session.
CREATE FUNCTION staff_session_open(p_jti text, p_user uuid, p_device uuid, p_expires timestamptz)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v_id uuid;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_jti IS NULL OR p_user IS NULL OR p_device IS NULL OR p_expires IS NULL
     OR p_expires <= clock_timestamp() OR p_expires > clock_timestamp() + interval '12 hours'
     OR NOT staff_role_on_device(v_op, p_user, p_device, ARRAY['CASHIER']) THEN
    RAISE EXCEPTION 'Session du caissier refusée' USING ERRCODE = 'CL001';
  END IF;
  PERFORM 1 FROM app_user u WHERE u.id = p_user AND u.operator_id = v_op FOR UPDATE;
  UPDATE staff_session s SET revoked_at = clock_timestamp(), revoked_reason = 'REPLACED'
   WHERE s.user_id = p_user AND s.device_id = p_device AND s.revoked_at IS NULL;
  INSERT INTO staff_session (jti, operator_id, user_id, device_id, expires_at)
  VALUES (p_jti, v_op, p_user, p_device, p_expires) RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION staff_session_open(text, uuid, uuid, timestamptz) FROM PUBLIC;

-- Le caissier d'une session ouverte, non révoquée, non expirée, de CE terminal et du prestataire de
-- la session ; sinon NULL (jeton inconnu, d'un autre terminal, révoqué, expiré : même réponse).
CREATE FUNCTION staff_session_check(p_jti text, p_device uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v_user uuid;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_jti IS NULL OR p_device IS NULL THEN RETURN NULL; END IF;
  SELECT s.user_id INTO v_user FROM staff_session s JOIN app_user u ON u.id = s.user_id
   WHERE s.jti = p_jti AND s.device_id = p_device AND s.operator_id = v_op
     AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp()
     AND u.status = 'ACTIVE' AND u.operator_id = v_op;
  RETURN v_user;
END $$;
REVOKE ALL ON FUNCTION staff_session_check(text, uuid) FROM PUBLIC;

-- Révoque les sessions ouvertes d'une personne du prestataire de la session ; rend le nombre.
CREATE FUNCTION staff_session_revoke_user(p_user uuid, p_reason text) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  v_n int;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_user IS NULL OR p_reason IS NULL
     OR p_reason NOT IN ('USER_DISABLED', 'ROLE_REVOKED', 'EVENT_CLOSED', 'ACCESS_RESENT') THEN
    RAISE EXCEPTION 'Révocation de session : paramètres invalides' USING ERRCODE = 'CL001';
  END IF;
  UPDATE staff_session s SET revoked_at = clock_timestamp(), revoked_reason = p_reason
   WHERE s.user_id = p_user AND s.operator_id = v_op AND s.revoked_at IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION staff_session_revoke_user(uuid, text) FROM PUBLIC;

-- Branchements sur les gardes de WP02. Clôture : déclencheur AVANT (celui de WP02 est APRÈS et
-- retire les rôles, ce qui ferait révoquer les sessions pour ROLE_REVOKED) : les sessions des
-- terminaux de l'événement sont révoquées pour EVENT_CLOSED.
CREATE FUNCTION event_closed_revoke_staff_sessions() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE staff_session s SET revoked_at = clock_timestamp(), revoked_reason = 'EVENT_CLOSED'
   WHERE s.revoked_at IS NULL
     AND s.device_id IN (SELECT d.id FROM device d WHERE d.event_id = NEW.id);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION event_closed_revoke_staff_sessions() FROM PUBLIC;
CREATE TRIGGER event_closed_revoke_staff_sessions BEFORE UPDATE OF status ON event
  FOR EACH ROW WHEN (NEW.status = 'CLOSED' AND OLD.status IS DISTINCT FROM 'CLOSED')
  EXECUTE FUNCTION event_closed_revoke_staff_sessions();

-- Retrait d'un rôle CASHIER : les sessions de la personne sur les terminaux de l'événement du rôle
-- (ou des événements de l'organisateur, portée ORGANIZER) sont révoquées (ROLE_REVOKED).
CREATE FUNCTION role_revoked_revoke_staff_sessions() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE staff_session s SET revoked_at = clock_timestamp(), revoked_reason = 'ROLE_REVOKED'
   WHERE s.user_id = NEW.user_id AND s.revoked_at IS NULL
     AND s.device_id IN (
       SELECT d.id FROM device d LEFT JOIN event e ON e.id = d.event_id
        WHERE (NEW.scope_type = 'EVENT' AND d.event_id = NEW.scope_id)
           OR (NEW.scope_type = 'ORGANIZER' AND e.organizer_id = NEW.scope_id))
     AND NOT EXISTS (SELECT 1 FROM role_assignment o JOIN device d2 ON d2.id = s.device_id
                      WHERE o.user_id = NEW.user_id AND o.role = 'CASHIER'
                        AND o.revoked_at IS NULL AND o.id <> NEW.id
                        AND ((o.scope_type = 'EVENT' AND o.scope_id = d2.event_id)
                             OR (o.scope_type = 'ORGANIZER' AND o.scope_id =
                                 (SELECT e2.organizer_id FROM event e2
                                   WHERE e2.id = d2.event_id))));
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION role_revoked_revoke_staff_sessions() FROM PUBLIC;
CREATE TRIGGER role_revoked_revoke_staff_sessions AFTER UPDATE OF revoked_at ON role_assignment
  FOR EACH ROW WHEN (NEW.role = 'CASHIER' AND OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL)
  EXECUTE FUNCTION role_revoked_revoke_staff_sessions();

-- 6. Liaison du jeton d'approbation à l'action (ADR-362, OP-N335)
-- --------------------------------------------------------------------------------------------
CREATE TABLE approval_token_grant (
  jti            text PRIMARY KEY CHECK (length(jti) BETWEEN 1 AND 200),
  operator_id    uuid NOT NULL REFERENCES party(id),
  approver_id    uuid NOT NULL REFERENCES app_user(id),
  device_id      uuid NOT NULL REFERENCES device(id),
  caller_user_id uuid REFERENCES app_user(id),
  act            text NOT NULL CHECK (length(act) BETWEEN 1 AND 80),
  act_hash       text NOT NULL CHECK (act_hash ~ '^[0-9a-f]{64}$'),
  issued_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at     timestamptz NOT NULL,
  CONSTRAINT approval_grant_ttl CHECK (expires_at > issued_at
                                       AND expires_at - issued_at <= interval '5 minutes'),
  CONSTRAINT approval_grant_distinct CHECK (approver_id IS DISTINCT FROM caller_user_id)
);
CREATE INDEX approval_token_grant_expires_idx ON approval_token_grant (expires_at);
-- Ajout seul, pour tout rôle (propriétaire compris), comme approval_token_use.
CREATE FUNCTION approval_token_grant_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Liaisons de jetons d''approbation en ajout seul' USING ERRCODE = 'CL001';
END $$;
REVOKE ALL ON FUNCTION approval_token_grant_append_only() FROM PUBLIC;
CREATE TRIGGER approval_token_grant_append_only BEFORE UPDATE OR DELETE ON approval_token_grant
  FOR EACH ROW EXECUTE FUNCTION approval_token_grant_append_only();
ALTER TABLE approval_token_grant ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_token_grant FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON approval_token_grant
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON approval_token_grant FROM PUBLIC;

-- Écrit la liaison : le valideur est un SUPERVISOR actif de l'événement du terminal (E8 : jamais
-- un ORGANIZER_ADMIN), distinct de la personne connectée ; 5 minutes au plus. Tout refus : CL091.
CREATE FUNCTION approval_token_grant_create(p_jti text, p_approver uuid, p_device uuid,
  p_caller uuid, p_act text, p_act_hash text, p_expires timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_jti IS NULL OR p_approver IS NULL OR p_device IS NULL OR p_act IS NULL
     OR p_act_hash IS NULL OR p_expires IS NULL
     OR p_approver IS NOT DISTINCT FROM p_caller
     OR p_expires <= clock_timestamp() OR p_expires > clock_timestamp() + interval '5 minutes'
     OR NOT staff_role_on_device(v_op, p_approver, p_device, ARRAY['SUPERVISOR'])
     OR (p_caller IS NOT NULL AND NOT EXISTS (
           SELECT 1 FROM app_user c WHERE c.id = p_caller AND c.operator_id = v_op)) THEN
    RAISE EXCEPTION 'Liaison du jeton d''approbation refusée' USING ERRCODE = 'CL091';
  END IF;
  BEGIN
    INSERT INTO approval_token_grant (jti, operator_id, approver_id, device_id, caller_user_id,
                                      act, act_hash, expires_at)
    VALUES (p_jti, v_op, p_approver, p_device, p_caller, p_act, p_act_hash, p_expires);
  EXCEPTION WHEN unique_violation OR check_violation THEN
    RAISE EXCEPTION 'Liaison du jeton d''approbation refusée' USING ERRCODE = 'CL091';
  END;
END $$;
REVOKE ALL ON FUNCTION approval_token_grant_create(text, uuid, uuid, uuid, text, text,
  timestamptz) FROM PUBLIC;

-- Vérifie la liaison APRÈS l'INSERT de approval_token_use (l'usage unique) : la ligne existe, n'est
-- pas expirée, act et act_hash sont ceux de la requête, la ligne d'usage porte la même opération et
-- le même valideur, et le rôle SUPERVISOR du valideur est encore actif sur l'événement du terminal.
-- Tout écart : CL091, même message. Rend le valideur.
-- p_device (ADR-362, borne ajoutée le 14/12/2026) : terminal appelant ; s'il est fourni, il doit
-- être celui de la liaison. NULL : appelant personne (aucun terminal), sans borne de terminal.
CREATE FUNCTION approval_token_grant_check(p_jti text, p_act text, p_act_hash text,
                                           p_device uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_op uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  g approval_token_grant%ROWTYPE;
BEGIN
  IF v_op IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  SELECT * INTO g FROM approval_token_grant a WHERE a.jti = p_jti AND a.operator_id = v_op;
  IF p_jti IS NULL OR p_act IS NULL OR p_act_hash IS NULL OR NOT FOUND
     OR g.expires_at <= clock_timestamp() OR g.act <> p_act OR g.act_hash <> p_act_hash
     OR (p_device IS NOT NULL AND g.device_id <> p_device)
     OR NOT EXISTS (SELECT 1 FROM approval_token_use t
                     WHERE t.jti = g.jti AND t.operator_id = v_op AND t.operation_id = g.act
                       AND t.approver_id = g.approver_id
                       AND (t.caller_device_id IS NULL OR t.caller_device_id = g.device_id))
     OR NOT staff_role_on_device(v_op, g.approver_id, g.device_id, ARRAY['SUPERVISOR']) THEN
    RAISE EXCEPTION 'Liaison du jeton d''approbation invalide' USING ERRCODE = 'CL091';
  END IF;
  RETURN g.approver_id;
END $$;
REVOKE ALL ON FUNCTION approval_token_grant_check(text, text, text, uuid) FROM PUBLIC;

-- 7. approval_token_use : appelant terminal sans session (ADR-367, OP-N341)
-- --------------------------------------------------------------------------------------------
-- 0033 § 4 exige, pour un appelant terminal, le terminal ET la session de vendeur ouverte sur lui.
-- Un vendeur bloqué n'a pas de session et un SUPERVISOR n'en ouvre pas : pour `unlockVendor` et
-- `unlockCashier` SEULEMENT, le terminal seul est accepté. Toute autre opération garde la session
-- (test de borne en pgTAP). La preuve de liaison reste approval_token_grant_check : jeton lié à
-- l'action, au corps et au terminal (ADR-362), usage unique ; ci-dessus, la ligne d'usage d'un
-- terminal doit aussi être celle du terminal de la liaison, quel que soit le 4e argument.
-- Sans session, le terminal appartient au même prestataire : clé composite (id, operator_id) sur
-- device (clé candidate triviale : id est déjà la clé primaire ; aucune ligne réécrite).
ALTER TABLE device ADD CONSTRAINT device_id_operator_key UNIQUE (id, operator_id);
ALTER TABLE approval_token_use ADD CONSTRAINT approval_token_use_caller_device_fk
  FOREIGN KEY (caller_device_id, operator_id) REFERENCES device (id, operator_id);
ALTER TABLE approval_token_use DROP CONSTRAINT approval_token_use_one_caller;
ALTER TABLE approval_token_use ADD CONSTRAINT approval_token_use_one_caller
  CHECK ((caller_id IS NOT NULL AND caller_device_id IS NULL AND caller_vendor_session_id IS NULL)
         OR (caller_id IS NULL AND caller_device_id IS NOT NULL
             AND caller_vendor_session_id IS NOT NULL)
         OR (caller_id IS NULL AND caller_device_id IS NOT NULL
             AND caller_vendor_session_id IS NULL
             AND operation_id IN ('unlockVendor', 'unlockCashier')));

-- 8. staff_login_state (ADR-369, OP-N343)
-- --------------------------------------------------------------------------------------------
-- État de connexion de personnes du prestataire de la session, pour `DeviceConfig.cashiers` et pour
-- l'audit du blocage. Lecture seule, une ligne par personne demandée (PIN posé au miroir, fin de
-- blocage non échue) ; aucun compteur, aucun secret. Aucune ligne pour une personne d'un autre
-- prestataire ni sans `app.operator_id`.
CREATE FUNCTION staff_login_state(p_users uuid[])
RETURNS TABLE (user_id uuid, pin_set boolean, locked_until timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.id, coalesce(m.pin_set, false),
         CASE WHEN k.locked_until > clock_timestamp() THEN k.locked_until END
    FROM app_user u
    LEFT JOIN staff_mirror_account m ON m.user_id = u.id AND m.operator_id = u.operator_id
    LEFT JOIN staff_pin_lock k ON k.user_id = u.id AND k.operator_id = u.operator_id
   WHERE u.id = ANY (p_users)
     AND u.operator_id = nullif(current_setting('app.operator_id', true), '')::uuid;
$$;
REVOKE ALL ON FUNCTION staff_login_state(uuid[]) FROM PUBLIC;
