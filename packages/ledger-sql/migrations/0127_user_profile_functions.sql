-- Profil de l'utilisateur, fonctions d'accès (mission K, lot WP03 ; ADR-353 à ADR-355 ;
-- interfaces.md §0 E4 à E8 et §1.3). Numéro 0127 : la mission C prend 0123 à 0125.
--
-- Ce que fait la migration : fonctions SECURITY DEFINER du personnel (profil, photo, défis du
-- numéro), grille de statistiques par événement (SECURITY INVOKER, sous la RLS de l'appelant) et
-- purge des profils échus (processus maintenance). Ce qu'elle ne fait pas : aucun droit (tout est
-- dans post-roles.sql, section 24) et aucun nom de rôle.
-- Toute fonction du personnel vérifie que la personne est ACTIVE et que son prestataire est celui
-- que l'API tire du jeton (`app_user.operator_id IS NOT DISTINCT FROM p_operator_id`) ; sinon
-- aucune ligne (lecture), `false` (suppression de photo), `'INVALID'` (contrôle d'un code) ou CL085
-- (écriture). Le propriétaire ignore la RLS forcée (limite héritée des ops_*, post-roles § 12c).
-- Codes : CL084 (numéro déjà vérifié par un autre compte du prestataire), CL085 (personne inconnue,
-- désactivée ou d'un autre prestataire), CL001 (paramètre invalide).
-- A FAIRE RELIRE PAR UNE PERSONNE (fonctions DEFINER, purge hors tenant, défis du numéro).

-- 0. Index : population des statistiques (jointure ledger -> wallet -> compte) --------------------
CREATE INDEX wallet_ledger_customer_idx ON wallet (ledger_id, customer_id)
  WHERE customer_id IS NOT NULL;

-- 1. Contrôle commun : la personne existe, est ACTIVE et appartient au prestataire du jeton -------
CREATE FUNCTION profile_staff_ok(p_user_id uuid, p_operator_id uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM app_user a
                  WHERE a.id = p_user_id AND a.status = 'ACTIVE'
                    AND a.operator_id IS NOT DISTINCT FROM p_operator_id)
$$;
REVOKE ALL ON FUNCTION profile_staff_ok(uuid, uuid) FROM PUBLIC;

-- Numéro déjà vérifié par une autre personne ACTIVE du même prestataire (ou de la plateforme).
CREATE FUNCTION profile_staff_phone_taken(p_user_id uuid, p_operator_id uuid, p_phone text)
RETURNS boolean
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM app_user a
                  WHERE a.id <> p_user_id AND a.status = 'ACTIVE'
                    AND a.operator_id IS NOT DISTINCT FROM p_operator_id
                    AND a.phone = p_phone AND a.phone_verified_at IS NOT NULL)
$$;
REVOKE ALL ON FUNCTION profile_staff_phone_taken(uuid, uuid, text) FROM PUBLIC;

-- 2. Profil du personnel --------------------------------------------------------------------------
CREATE FUNCTION staff_profile_get(p_user_id uuid, p_operator_id uuid)
RETURNS TABLE (birth_date date, sex text, city text, district text, has_photo boolean,
               phone text, phone_verified boolean, updated_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  u app_user%ROWTYPE;
  sp staff_profile%ROWTYPE;
BEGIN
  SELECT * INTO u FROM app_user a
   WHERE a.id = p_user_id AND a.status = 'ACTIVE'
     AND a.operator_id IS NOT DISTINCT FROM p_operator_id;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO sp FROM staff_profile s WHERE s.user_id = p_user_id;
  -- E8 : la lecture de son propre profil compte comme activité, au plus une écriture par jour.
  IF FOUND AND sp.last_activity_at < clock_timestamp() - interval '1 day' THEN
    UPDATE staff_profile s SET last_activity_at = clock_timestamp() WHERE s.user_id = p_user_id;
  END IF;
  RETURN QUERY SELECT sp.birth_date, sp.sex, sp.city, sp.district,
    EXISTS (SELECT 1 FROM profile_photo f
             WHERE f.owner_type = 'APP_USER' AND f.owner_id = p_user_id),
    u.phone, u.phone_verified_at IS NOT NULL, sp.updated_at;
END $$;
REVOKE ALL ON FUNCTION staff_profile_get(uuid, uuid) FROM PUBLIC;

CREATE FUNCTION staff_profile_put(p_user_id uuid, p_operator_id uuid, p_birth_date date,
                                  p_sex text, p_city text, p_district text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT profile_staff_ok(p_user_id, p_operator_id) THEN
    RAISE EXCEPTION 'Profil : personne inconnue, désactivée ou d''un autre prestataire'
      USING ERRCODE = 'CL085';
  END IF;
  INSERT INTO staff_profile (user_id, operator_id, birth_date, sex, city, district)
  VALUES (p_user_id, p_operator_id, p_birth_date, p_sex, p_city, p_district)
  ON CONFLICT (user_id) DO UPDATE
    SET birth_date = EXCLUDED.birth_date, sex = EXCLUDED.sex, city = EXCLUDED.city,
        district = EXCLUDED.district, last_activity_at = clock_timestamp(), anonymized_at = NULL;
END $$;
REVOKE ALL ON FUNCTION staff_profile_put(uuid, uuid, date, text, text, text) FROM PUBLIC;

-- 3. Photo du personnel (octets déjà chiffrés par le serveur ; clé hors base : OP-N326) -----------
CREATE FUNCTION staff_photo_put(p_user_id uuid, p_operator_id uuid, p_media_type text,
                                p_ciphertext bytea, p_kid text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT profile_staff_ok(p_user_id, p_operator_id) THEN
    RAISE EXCEPTION 'Photo : personne inconnue, désactivée ou d''un autre prestataire'
      USING ERRCODE = 'CL085';
  END IF;
  INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('APP_USER', p_user_id, p_operator_id, p_media_type, p_ciphertext, p_kid)
  ON CONFLICT (owner_type, owner_id) DO UPDATE
    SET media_type = EXCLUDED.media_type, ciphertext = EXCLUDED.ciphertext, kid = EXCLUDED.kid,
        created_at = clock_timestamp();
  -- La photo est une donnée du profil : elle compte comme activité et rend le profil purgeable
  -- (une ligne de profil existe toujours quand une photo existe).
  INSERT INTO staff_profile (user_id, operator_id) VALUES (p_user_id, p_operator_id)
  ON CONFLICT (user_id) DO UPDATE
    SET last_activity_at = clock_timestamp(), anonymized_at = NULL;
END $$;
REVOKE ALL ON FUNCTION staff_photo_put(uuid, uuid, text, bytea, text) FROM PUBLIC;

CREATE FUNCTION staff_photo_get(p_user_id uuid, p_operator_id uuid)
RETURNS TABLE (media_type text, ciphertext bytea, kid text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
BEGIN
  IF NOT profile_staff_ok(p_user_id, p_operator_id) THEN RETURN; END IF;
  RETURN QUERY SELECT f.media_type, f.ciphertext, f.kid FROM profile_photo f
                WHERE f.owner_type = 'APP_USER' AND f.owner_id = p_user_id;
END $$;
REVOKE ALL ON FUNCTION staff_photo_get(uuid, uuid) FROM PUBLIC;

CREATE FUNCTION staff_photo_delete(p_user_id uuid, p_operator_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer;
BEGIN
  IF NOT profile_staff_ok(p_user_id, p_operator_id) THEN RETURN false; END IF;
  DELETE FROM profile_photo f WHERE f.owner_type = 'APP_USER' AND f.owner_id = p_user_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $$;
REVOKE ALL ON FUNCTION staff_photo_delete(uuid, uuid) FROM PUBLIC;

-- 4. Défis du numéro du personnel -----------------------------------------------------------------
-- Rend NULL (l'API répond OTP_RATE_LIMITED) à la 4e demande en 15 minutes ; invalide les défis
-- vivants. Ne regarde PAS si le numéro est pris (E9, aucun oracle des numéros) : la demande répond
-- pareil, numéro libre ou pris ; CL084 n'est levé qu'à la confirmation
-- (staff_phone_challenge_check).
CREATE FUNCTION staff_phone_challenge_create(p_user_id uuid, p_operator_id uuid, p_phone text,
                                             p_channel text, p_code_hash bytea, p_ttl_seconds int)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_id uuid;
BEGIN
  IF p_phone IS NULL OR p_code_hash IS NULL OR p_ttl_seconds IS NULL
     OR p_ttl_seconds NOT BETWEEN 1 AND 900 THEN
    RAISE EXCEPTION 'Défi du numéro : paramètre invalide' USING ERRCODE = 'CL001';
  END IF;
  IF NOT profile_staff_ok(p_user_id, p_operator_id) THEN
    RAISE EXCEPTION 'Défi du numéro : personne inconnue, désactivée ou d''un autre prestataire'
      USING ERRCODE = 'CL085';
  END IF;
  IF (SELECT count(*) FROM staff_phone_challenge c
       WHERE c.user_id = p_user_id
         AND c.created_at > clock_timestamp() - interval '15 minutes') >= 3
  THEN
    RETURN NULL;
  END IF;
  UPDATE staff_phone_challenge c SET invalidated_at = clock_timestamp()
   WHERE c.user_id = p_user_id AND c.consumed_at IS NULL AND c.invalidated_at IS NULL
     AND c.expires_at > clock_timestamp();
  INSERT INTO staff_phone_challenge (operator_id, user_id, phone, channel, code_hash, expires_at)
  VALUES (p_operator_id, p_user_id, p_phone, p_channel, p_code_hash,
          clock_timestamp() + make_interval(secs => p_ttl_seconds))
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION staff_phone_challenge_create(uuid, uuid, text, text, bytea, int)
  FROM PUBLIC;

-- 'OK' (consommé, numéro posé et vérifié), 'INVALID' (essai compté, ou défi inconnu, expiré, d'une
-- autre personne : aucune information sur la cause), 'BLOCKED' (5e essai faux : défi invalidé).
CREATE FUNCTION staff_phone_challenge_check(p_user_id uuid, p_operator_id uuid,
                                            p_challenge_id uuid, p_code_hash bytea) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE ch staff_phone_challenge%ROWTYPE;
BEGIN
  IF NOT profile_staff_ok(p_user_id, p_operator_id) THEN RETURN 'INVALID'; END IF;
  SELECT * INTO ch FROM staff_phone_challenge c
   WHERE c.id = p_challenge_id AND c.user_id = p_user_id
     AND c.operator_id IS NOT DISTINCT FROM p_operator_id
     AND c.consumed_at IS NULL AND c.invalidated_at IS NULL AND c.expires_at > clock_timestamp()
   FOR UPDATE;
  IF NOT FOUND THEN RETURN 'INVALID'; END IF;
  IF p_code_hash IS NULL OR ch.code_hash <> p_code_hash THEN
    IF ch.attempts + 1 >= 5 THEN
      UPDATE staff_phone_challenge c SET attempts = c.attempts + 1,
             invalidated_at = clock_timestamp() WHERE c.id = ch.id;
      RETURN 'BLOCKED';
    END IF;
    UPDATE staff_phone_challenge c SET attempts = c.attempts + 1 WHERE c.id = ch.id;
    RETURN 'INVALID';
  END IF;
  -- Course : un autre compte a pu vérifier ce numéro depuis la création du défi.
  PERFORM pg_advisory_xact_lock(hashtextextended(
    'staff-phone|' || coalesce(p_operator_id::text, '-') || '|' || ch.phone, 0));
  IF profile_staff_phone_taken(p_user_id, p_operator_id, ch.phone) THEN
    RAISE EXCEPTION 'Numéro indisponible' USING ERRCODE = 'CL084';
  END IF;
  UPDATE staff_phone_challenge c SET consumed_at = clock_timestamp() WHERE c.id = ch.id;
  UPDATE app_user a SET phone = ch.phone, phone_verified_at = clock_timestamp()
   WHERE a.id = p_user_id;
  RETURN 'OK';
END $$;
REVOKE ALL ON FUNCTION staff_phone_challenge_check(uuid, uuid, uuid, bytea) FROM PUBLIC;

-- 5. Statistiques d'audience d'un événement (SECURITY INVOKER : RLS de l'appelant) -------------
-- Population (E7) : comptes festivaliers ayant un portefeuille sur le grand livre de l'événement,
-- comptés une fois ; profils incomplets ou anonymisés exclus ; âge révolu à la date de l'événement
-- (UTC) ou du jour. 18 lignes toujours ; une case de 1 à 4 est masquée (count NULL) ; aucun total.
CREATE FUNCTION event_audience_stats(p_event_id uuid)
RETURNS TABLE (age_band text, sex text, count int, masked boolean)
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  WITH ev AS (
    SELECT e.id, coalesce((e.starts_at AT TIME ZONE 'UTC')::date, current_date) AS ref
      FROM event e WHERE e.id = p_event_id),
  pop AS (
    SELECT DISTINCT w.customer_id, ev.ref
      FROM ev
      JOIN ledger l ON l.scope_type = 'EVENT' AND l.scope_id = ev.id
      JOIN wallet w ON w.ledger_id = l.id AND w.customer_id IS NOT NULL),
  aged AS (
    SELECT cp.sex AS sx,
           CASE WHEN a < 18 THEN 1 WHEN a < 25 THEN 2 WHEN a < 35 THEN 3
                WHEN a < 45 THEN 4 WHEN a < 55 THEN 5 ELSE 6 END AS band
      FROM pop
      JOIN customer_profile cp ON cp.customer_id = pop.customer_id
       AND cp.anonymized_at IS NULL AND cp.birth_date IS NOT NULL AND cp.sex IS NOT NULL
      CROSS JOIN LATERAL (SELECT extract(year FROM age(pop.ref, cp.birth_date))::int AS a) x),
  bands(n, label) AS (VALUES (1, 'UNDER_18'), (2, '18_24'), (3, '25_34'), (4, '35_44'),
                             (5, '45_54'), (6, '55_PLUS')),
  sexes(n, label) AS (VALUES (1, 'FEMALE'), (2, 'MALE'), (3, 'UNDISCLOSED')),
  cells AS (
    SELECT b.n AS bn, s.n AS sn, b.label AS bl, s.label AS sl,
           (SELECT count(*)::int FROM aged g WHERE g.band = b.n AND g.sx = s.label) AS c
      FROM bands b CROSS JOIN sexes s)
  SELECT cells.bl, cells.sl,
         CASE WHEN cells.c BETWEEN 1 AND 4 THEN NULL ELSE cells.c END,
         cells.c BETWEEN 1 AND 4
    FROM cells
   WHERE EXISTS (SELECT 1 FROM ev)
   ORDER BY cells.bn, cells.sn
$$;
REVOKE ALL ON FUNCTION event_audience_stats(uuid) FROM PUBLIC;

-- 6. Purge des profils échus (processus maintenance) ----------------------------------------------
-- Échéance en jours : `rules->>'retention_days'` du dernier jurisdiction_profile du pays du
-- prestataire (entier > 0), sinon 395. Prestataire inconnu (personne de la plateforme) : 395.
CREATE FUNCTION profile_retention_days(p_operator_id uuid) RETURNS integer
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT coalesce(
    (SELECT CASE WHEN j.rules->>'retention_days' ~ '^[0-9]{1,5}$'
                  AND (j.rules->>'retention_days')::int > 0
                 THEN (j.rules->>'retention_days')::int END
       FROM party p
       JOIN jurisdiction_profile j ON j.country_code = p.country_code
      WHERE p.id = p_operator_id
      ORDER BY j.version DESC LIMIT 1), 395)
$$;
REVOKE ALL ON FUNCTION profile_retention_days(uuid) FROM PUBLIC;

-- Anonymise au plus p_batch profils (festivaliers d'abord) dont la dernière activité (E8) dépasse
-- l'échéance : champs à NULL, anonymized_at, photo et défis du numéro supprimés. Le numéro du
-- compte est laissé en place (OP-N328). Rend le nombre de profils traités.
CREATE FUNCTION purge_expired_profiles(p_batch int DEFAULT 500) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_ids uuid[];
  v_n integer := 0;
BEGIN
  IF p_batch IS NULL OR p_batch NOT BETWEEN 1 AND 10000 THEN
    RAISE EXCEPTION 'Purge des profils : taille de lot invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT coalesce(array_agg(d.customer_id), '{}') INTO v_ids FROM (
    SELECT cp.customer_id FROM customer_profile cp
     WHERE cp.anonymized_at IS NULL
       AND greatest(cp.last_activity_at,
             (SELECT max(w.last_activity_at) FROM wallet w WHERE w.customer_id = cp.customer_id),
             (SELECT max(t.created_at) FROM customer_refresh_token t
               WHERE t.customer_id = cp.customer_id))
           < clock_timestamp() - make_interval(days => profile_retention_days(cp.operator_id))
     ORDER BY cp.last_activity_at, cp.customer_id LIMIT p_batch
       FOR UPDATE OF cp SKIP LOCKED) d;
  UPDATE customer_profile cp SET birth_date = NULL, sex = NULL, city = NULL, district = NULL,
         anonymized_at = clock_timestamp()
   WHERE cp.customer_id = ANY (v_ids);
  DELETE FROM profile_photo f WHERE f.owner_type = 'CUSTOMER' AND f.owner_id = ANY (v_ids);
  DELETE FROM otp_challenge o WHERE o.purpose = 'PHONE_CHANGE' AND o.subject_id = ANY (v_ids);
  v_n := coalesce(array_length(v_ids, 1), 0);

  IF v_n < p_batch THEN
    SELECT coalesce(array_agg(d.user_id), '{}') INTO v_ids FROM (
      SELECT sp.user_id FROM staff_profile sp
       WHERE sp.anonymized_at IS NULL
         AND sp.last_activity_at
             < clock_timestamp() - make_interval(days => profile_retention_days(sp.operator_id))
       ORDER BY sp.last_activity_at, sp.user_id LIMIT p_batch - v_n
         FOR UPDATE OF sp SKIP LOCKED) d;
    UPDATE staff_profile sp SET birth_date = NULL, sex = NULL, city = NULL, district = NULL,
           anonymized_at = clock_timestamp()
     WHERE sp.user_id = ANY (v_ids);
    DELETE FROM profile_photo f WHERE f.owner_type = 'APP_USER' AND f.owner_id = ANY (v_ids);
    DELETE FROM staff_phone_challenge c WHERE c.user_id = ANY (v_ids);
    v_n := v_n + coalesce(array_length(v_ids, 1), 0);
  END IF;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION purge_expired_profiles(int) FROM PUBLIC;

-- 7. Changement du numéro d'un compte festivalier (cycle 2 de WP07) ---------------------------
-- cashless_app n'a aucun UPDATE sur customer_identity (post-roles : REVOKE UPDATE) : le numéro
-- ne change que par cette fonction, pour UN compte (operator_id, customer_id) et rien d'autre.
-- CL084 sur numéro déjà pris dans le prestataire (message fixe, sans titulaire) ; CL085 si le
-- compte n'existe pas chez ce prestataire. Appelée dans la transaction de l'API, après la
-- consommation du code (le contrôle du code reste côté API).
CREATE FUNCTION customer_phone_apply(p_operator_id uuid, p_customer_id uuid, p_phone text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF p_operator_id IS NULL OR p_customer_id IS NULL OR p_phone IS NULL THEN
    RAISE EXCEPTION 'Numéro du compte : paramètre invalide' USING ERRCODE = 'CL001';
  END IF;
  UPDATE customer_identity i SET phone = p_phone, verified_at = clock_timestamp()
   WHERE i.operator_id = p_operator_id AND i.customer_id = p_customer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Numéro du compte : compte inconnu chez ce prestataire'
      USING ERRCODE = 'CL085';
  END IF;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Numéro indisponible' USING ERRCODE = 'CL084';
END $$;
REVOKE ALL ON FUNCTION customer_phone_apply(uuid, uuid, text) FROM PUBLIC;
