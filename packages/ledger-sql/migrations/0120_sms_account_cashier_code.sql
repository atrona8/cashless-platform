-- Migration 0120 : compte SMS du prestataire et code d'activation du caissier (mission 14m, lot WP02 ; PLT-09, ORG-12 ;
-- data-model « operator_sms_account », « cashier_activation_code » ; research R4, R6 ; ADR-335, ADR-336).
-- operator_sms_account : écrite par la plateforme seule (politiques nominatives du rôle de la plateforme dans
-- post-roles.sql § 22) ; le secret n'existe que SCELLÉ (`enc:v1:...`, anneau applicatif, AAD propre au SMS) et n'est
-- jamais relu par une lecture de l'API. CHECK : actif => secret posé et dernier essai réussi SUR LA VERSION COURANTE ;
-- un trigger tient la limite de 5 essais sur 10 minutes en base (les essais récents de la fenêtre ne peuvent pas être effacés).
-- cashier_activation_code : empreinte HMAC seule (jamais le code), un seul code ouvert par caissier ; émission par
-- la fonction cashier_activation_code_issue (le rôle applicatif n'a aucun droit de table sur cette table).
-- Erreurs : CL001 (paramètre invalide), CL041 (appelant non autorisé), CL077 (NOUVEAU : limite d'essais SMS tenue en
-- base), no_data_found (personne inconnue ou d'un autre prestataire).
-- A FAIRE RELIRE PAR UNE PERSONNE (secret scellé, RLS forcée, empreinte du code).

CREATE TABLE operator_sms_account (
  operator_id             uuid PRIMARY KEY REFERENCES party(id),
  provider                text NOT NULL CHECK (provider IN ('FAKE_A', 'FAKE_B')),
  sender_id               text NOT NULL CHECK (sender_id ~ '^[A-Za-z0-9]{1,11}$' OR sender_id ~ '^\+[1-9][0-9]{6,14}$'),
  secret_sealed           text CHECK (secret_sealed LIKE 'enc:v1:%'),
  secret_set_at           timestamptz,
  active                  boolean NOT NULL DEFAULT false,
  config_version          int NOT NULL DEFAULT 1 CHECK (config_version >= 1),
  last_test_at            timestamptz,
  last_test_ok            boolean,
  last_test_failure_code  text CHECK (last_test_failure_code ~ '^[A-Z][A-Z0-9_]{0,39}$'),
  last_test_config_version int,
  recent_test_at          timestamptz[] NOT NULL DEFAULT '{}' CHECK (cardinality(recent_test_at) <= 5),
  updated_at              timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_by              uuid,
  CONSTRAINT operator_sms_secret_pair CHECK ((secret_sealed IS NULL) = (secret_set_at IS NULL)),
  CONSTRAINT operator_sms_test_shape CHECK ((last_test_at IS NULL) = (last_test_ok IS NULL)
    AND (last_test_at IS NULL) = (last_test_config_version IS NULL)
    AND (last_test_failure_code IS NULL OR last_test_ok IS NOT TRUE)),
  CONSTRAINT operator_sms_active_needs_test CHECK (NOT active OR (secret_sealed IS NOT NULL
    AND last_test_ok IS TRUE AND last_test_config_version = config_version))
);
ALTER TABLE operator_sms_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE operator_sms_account FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON operator_sms_account
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON operator_sms_account FROM PUBLIC;

-- Limite 5 essais / 10 minutes : les essais de la fenêtre déjà enregistrés ne peuvent pas disparaître d'une mise à jour.
CREATE FUNCTION operator_sms_account_rate_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_floor timestamptz := clock_timestamp() - interval '10 minutes'; t timestamptz;
BEGIN
  FOREACH t IN ARRAY OLD.recent_test_at LOOP
    IF t > v_floor AND NOT (t = ANY (NEW.recent_test_at)) THEN
      RAISE EXCEPTION 'Compte SMS : essai récent effacé (limite de 5 essais en 10 minutes)' USING ERRCODE = 'CL077';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION operator_sms_account_rate_guard() FROM PUBLIC;
CREATE TRIGGER operator_sms_account_rate_guard BEFORE UPDATE ON operator_sms_account
  FOR EACH ROW EXECUTE FUNCTION operator_sms_account_rate_guard();

CREATE TABLE cashier_activation_code (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id uuid NOT NULL REFERENCES party(id),
  user_id     uuid NOT NULL REFERENCES app_user(id),
  code_hmac   text NOT NULL CHECK (code_hmac ~ '^[0-9a-f]{64}$'),
  expires_at  timestamptz NOT NULL,
  attempts    int NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  used_at     timestamptz,
  cancelled_at timestamptz,
  created_by  uuid NOT NULL REFERENCES app_user(id),
  created_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT cashier_code_closed_once CHECK (used_at IS NULL OR cancelled_at IS NULL)
);
-- Un seul code ouvert (ni utilisé ni annulé) par caissier.
CREATE UNIQUE INDEX cashier_activation_code_one_open ON cashier_activation_code (user_id)
  WHERE used_at IS NULL AND cancelled_at IS NULL;
ALTER TABLE cashier_activation_code ENABLE ROW LEVEL SECURITY;
ALTER TABLE cashier_activation_code FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON cashier_activation_code
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON cashier_activation_code FROM PUBLIC;

-- Émission : le code ouvert du caissier est annulé, un nouveau (empreinte seule, 72 h) le remplace. Le caissier est une
-- personne ACTIVE du prestataire ayant un rôle CASHIER non retiré ; l'auteur, une personne ACTIVE ORGANIZER_ADMIN de
-- l'organisateur de la portée de ce rôle (événement ou organisateur). Rend l'échéance.
CREATE FUNCTION cashier_activation_code_issue(p_user uuid, p_code_hmac text, p_actor uuid) RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE u app_user%ROWTYPE; v_exp timestamptz := clock_timestamp() + interval '72 hours';
BEGIN
  SELECT * INTO u FROM app_user WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR u.operator_id IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(u.operator_id);
  IF p_actor IS NULL OR p_code_hmac IS NULL OR p_code_hmac !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Code caissier : paramètres invalides' USING ERRCODE = 'CL001';
  END IF;
  IF u.status <> 'ACTIVE' OR NOT EXISTS (
       SELECT 1 FROM role_assignment c WHERE c.user_id = u.id AND c.operator_id = u.operator_id
          AND c.role = 'CASHIER' AND c.revoked_at IS NULL
          AND EXISTS (SELECT 1 FROM role_assignment o JOIN app_user au ON au.id = o.user_id
                       WHERE o.user_id = p_actor AND o.operator_id = u.operator_id AND o.role = 'ORGANIZER_ADMIN'
                         AND o.revoked_at IS NULL AND au.status = 'ACTIVE' AND au.operator_id = u.operator_id
                         AND o.scope_type = 'ORGANIZER'
                         AND o.scope_id = CASE c.scope_type WHEN 'ORGANIZER' THEN c.scope_id
                               ELSE (SELECT e.organizer_id FROM event e WHERE e.id = c.scope_id) END)) THEN
    RAISE EXCEPTION 'Code caissier : personne ou auteur non autorisé' USING ERRCODE = 'CL041';
  END IF;
  UPDATE cashier_activation_code SET cancelled_at = clock_timestamp()
   WHERE user_id = p_user AND used_at IS NULL AND cancelled_at IS NULL;
  INSERT INTO cashier_activation_code (operator_id, user_id, code_hmac, expires_at, created_by)
  VALUES (u.operator_id, p_user, p_code_hmac, v_exp, p_actor);
  RETURN v_exp;
END $$;
REVOKE ALL ON FUNCTION cashier_activation_code_issue(uuid, text, uuid) FROM PUBLIC;
