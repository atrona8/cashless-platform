-- Profil de l'utilisateur (mission K, profil-utilisateur-01M9MNK0 ; ADR-353, ADR-354) : date de
-- naissance, sexe, ville, quartier, photo chiffrée facultative, pour un compte festivalier
-- (`customer_identity`) et pour une personne du personnel (`app_user`, personne de la plateforme
-- comprise). Numéro 0126 : la mission C prend 0123 à 0125.
--
-- Ce que fait la migration : tables du profil, de la photo chiffrée (octets déjà chiffrés par le
-- serveur, clé hors base : OP-N326) et des défis de vérification du numéro du personnel ; gardes
-- (date future CL083, prestataire incohérent CL085) ; `app_user.phone_verified_at` ; usage
-- `PHONE_CHANGE` d'`otp_challenge`. Ce qu'elle ne fait pas : aucun droit (post-roles.sql,
-- mission K WP03) ni fonction d'accès (0127). Toute table porte `operator_id`, RLS ENABLE +
-- FORCE, politique `tenant_isolation` (modèle 0080) : une ligne `operator_id IS NULL` (personne
-- de la plateforme) est invisible sous RLS, voulu (interfaces.md E4). Aucune colonne de média,
-- de bracelet ni de portefeuille (FR-014).

-- 1. Profil festivalier ---------------------------------------------------------------------------
CREATE TABLE customer_profile (
  customer_id      uuid PRIMARY KEY REFERENCES customer_identity(customer_id),
  operator_id      uuid NOT NULL REFERENCES party(id),
  birth_date       date,
  sex              text,
  city             text,
  district         text,
  updated_at       timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_activity_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  anonymized_at    timestamptz,
  CONSTRAINT customer_profile_sex CHECK (sex IS NULL OR sex IN ('FEMALE', 'MALE', 'UNDISCLOSED')),
  CONSTRAINT customer_profile_city CHECK (city IS NULL OR length(city) BETWEEN 1 AND 80),
  CONSTRAINT customer_profile_district CHECK (
    district IS NULL OR length(district) BETWEEN 1 AND 80),
  CONSTRAINT customer_profile_birth_date CHECK (
    birth_date IS NULL OR birth_date >= DATE '1900-01-01'),
  CONSTRAINT customer_profile_anonymized CHECK (anonymized_at IS NULL OR
    (birth_date IS NULL AND sex IS NULL AND city IS NULL AND district IS NULL))
);
ALTER TABLE customer_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_profile FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON customer_profile
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

-- 2. Profil du personnel (operator_id NULL = personne de la plateforme) ---------------------------
CREATE TABLE staff_profile (
  user_id          uuid PRIMARY KEY REFERENCES app_user(id),
  operator_id      uuid REFERENCES party(id),
  birth_date       date,
  sex              text,
  city             text,
  district         text,
  updated_at       timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_activity_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  anonymized_at    timestamptz,
  CONSTRAINT staff_profile_sex CHECK (sex IS NULL OR sex IN ('FEMALE', 'MALE', 'UNDISCLOSED')),
  CONSTRAINT staff_profile_city CHECK (city IS NULL OR length(city) BETWEEN 1 AND 80),
  CONSTRAINT staff_profile_district CHECK (district IS NULL OR length(district) BETWEEN 1 AND 80),
  CONSTRAINT staff_profile_birth_date CHECK (birth_date IS NULL OR birth_date >= DATE '1900-01-01'),
  CONSTRAINT staff_profile_anonymized CHECK (anonymized_at IS NULL OR
    (birth_date IS NULL AND sex IS NULL AND city IS NULL AND district IS NULL))
);
ALTER TABLE staff_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_profile FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON staff_profile
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

-- 3. Photo chiffrée (une par compte ; propriétaire polymorphe : garde, pas de clé) ----------------
CREATE TABLE profile_photo (
  owner_type  text NOT NULL CHECK (owner_type IN ('CUSTOMER', 'APP_USER')),
  owner_id    uuid NOT NULL,
  operator_id uuid REFERENCES party(id),
  media_type  text NOT NULL CHECK (media_type IN ('image/jpeg', 'image/png')),
  ciphertext  bytea NOT NULL CHECK (octet_length(ciphertext) <= 2097152 + 64),
  kid         text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (owner_type, owner_id),
  CONSTRAINT profile_photo_operator CHECK (operator_id IS NOT NULL OR owner_type = 'APP_USER')
);
ALTER TABLE profile_photo ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_photo FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON profile_photo
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

-- 4. Défi de vérification du numéro du personnel (code en empreinte HMAC, jamais en clair) --------
CREATE TABLE staff_phone_challenge (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id    uuid REFERENCES party(id),
  user_id        uuid NOT NULL REFERENCES app_user(id),
  phone          text NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{6,14}$'),
  channel        text NOT NULL CHECK (channel IN ('AUTO', 'SMS', 'WHATSAPP')),
  code_hash      bytea NOT NULL CHECK (octet_length(code_hash) = 32),
  created_at     timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at     timestamptz NOT NULL,
  attempts       integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  consumed_at    timestamptz,
  invalidated_at timestamptz,
  CONSTRAINT staff_phone_challenge_ttl CHECK (expires_at > created_at),
  CONSTRAINT staff_phone_challenge_state CHECK (consumed_at IS NULL OR invalidated_at IS NULL)
);
CREATE INDEX staff_phone_challenge_user_idx ON staff_phone_challenge (user_id, created_at);
ALTER TABLE staff_phone_challenge ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_phone_challenge FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON staff_phone_challenge
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

-- 5. Gardes ---------------------------------------------------------------------------------------
-- SECURITY DEFINER : lisent le compte (customer_identity, app_user), invisible sous la RLS d'un
-- autre prestataire ou pour une personne de la plateforme. Messages sans valeur du profil.
-- search_path figé.
CREATE FUNCTION customer_profile_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.birth_date > current_date THEN
    RAISE EXCEPTION 'Profil : date de naissance dans le futur' USING ERRCODE = 'CL083';
  END IF;
  IF NEW.operator_id IS DISTINCT FROM
     (SELECT ci.operator_id FROM customer_identity ci WHERE ci.customer_id = NEW.customer_id) THEN
    RAISE EXCEPTION 'Profil : prestataire différent de celui du compte' USING ERRCODE = 'CL085';
  END IF;
  -- E12 : `updated_at` ne bouge que si un champ du profil change, pas pour `last_activity_at` seul.
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.birth_date, NEW.sex, NEW.city, NEW.district, NEW.anonymized_at)
       IS DISTINCT FROM (OLD.birth_date, OLD.sex, OLD.city, OLD.district, OLD.anonymized_at) THEN
      NEW.updated_at := clock_timestamp();
    ELSE
      NEW.updated_at := OLD.updated_at;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION customer_profile_guard() FROM PUBLIC;
CREATE TRIGGER customer_profile_guard BEFORE INSERT OR UPDATE ON customer_profile
  FOR EACH ROW EXECUTE FUNCTION customer_profile_guard();

CREATE FUNCTION staff_profile_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.birth_date > current_date THEN
    RAISE EXCEPTION 'Profil : date de naissance dans le futur' USING ERRCODE = 'CL083';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM app_user u WHERE u.id = NEW.user_id
                    AND u.operator_id IS NOT DISTINCT FROM NEW.operator_id) THEN
    RAISE EXCEPTION 'Profil : prestataire différent de celui de la personne'
      USING ERRCODE = 'CL085';
  END IF;
  -- E12 : `updated_at` ne bouge que si un champ du profil change, pas pour `last_activity_at` seul.
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.birth_date, NEW.sex, NEW.city, NEW.district, NEW.anonymized_at)
       IS DISTINCT FROM (OLD.birth_date, OLD.sex, OLD.city, OLD.district, OLD.anonymized_at) THEN
      NEW.updated_at := clock_timestamp();
    ELSE
      NEW.updated_at := OLD.updated_at;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION staff_profile_guard() FROM PUBLIC;
CREATE TRIGGER staff_profile_guard BEFORE INSERT OR UPDATE ON staff_profile
  FOR EACH ROW EXECUTE FUNCTION staff_profile_guard();

CREATE FUNCTION profile_photo_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.owner_type = 'CUSTOMER' THEN
    IF NOT EXISTS (SELECT 1 FROM customer_identity ci WHERE ci.customer_id = NEW.owner_id
                      AND ci.operator_id IS NOT DISTINCT FROM NEW.operator_id) THEN
      RAISE EXCEPTION 'Photo : propriétaire inconnu ou d''un autre prestataire'
        USING ERRCODE = 'CL085';
    END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM app_user u WHERE u.id = NEW.owner_id
                       AND u.operator_id IS NOT DISTINCT FROM NEW.operator_id) THEN
    RAISE EXCEPTION 'Photo : propriétaire inconnu ou d''un autre prestataire'
      USING ERRCODE = 'CL085';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION profile_photo_guard() FROM PUBLIC;
CREATE TRIGGER profile_photo_guard BEFORE INSERT OR UPDATE ON profile_photo
  FOR EACH ROW EXECUTE FUNCTION profile_photo_guard();

-- 6. Numéro du personnel : modifié sans vérification posée = non vérifié --------------------------
ALTER TABLE app_user ADD COLUMN phone_verified_at timestamptz;
CREATE FUNCTION app_user_phone_reset() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.phone IS DISTINCT FROM OLD.phone
     AND NEW.phone_verified_at IS NOT DISTINCT FROM OLD.phone_verified_at THEN
    NEW.phone_verified_at := NULL;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_user_phone_reset() FROM PUBLIC;
CREATE TRIGGER app_user_phone_reset BEFORE UPDATE OF phone ON app_user
  FOR EACH ROW EXECUTE FUNCTION app_user_phone_reset();

-- 7. Usage PHONE_CHANGE d'`otp_challenge` (subject_id = customer_id) ------------------------------
-- Dernières définitions : 0104:252-253 (purpose_check) et 0081 (purpose_subject). NOT VALID
-- comme 0104 : les lignes anciennes ne sont pas réexaminées.
ALTER TABLE otp_challenge DROP CONSTRAINT otp_challenge_purpose_check;
ALTER TABLE otp_challenge ADD CONSTRAINT otp_challenge_purpose_check
  CHECK (purpose IN ('LOGIN', 'PHONE_CHANGE')) NOT VALID;
ALTER TABLE otp_challenge DROP CONSTRAINT otp_challenge_purpose_subject;
ALTER TABLE otp_challenge ADD CONSTRAINT otp_challenge_purpose_subject CHECK (
  (purpose = 'LOGIN' AND subject_id IS NULL)
  OR (purpose = 'PHONE_CHANGE' AND subject_id IS NOT NULL)) NOT VALID;
