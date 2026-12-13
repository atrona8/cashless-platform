-- Profil de l'utilisateur (mission K, migration 0126 : tables, gardes CL083 et CL085, numéro du personnel,
-- usage PHONE_CHANGE d'otp_challenge) — pgTAP, écrit à la main. Aucun droit ici (WP03, post-roles.sql).
-- Lancer : pg_prove -d <base> tests/tests_user_profile.sql (migrations, roles.sql et post-roles.sql rejoués).
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;

-- Données (propriétaire) : prestataires A et B, un festivalier et une personne du personnel chacun, une
-- personne de la plateforme.
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('a1'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('a2'), 'OPERATOR', 'Prestataire B', 'CI');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('c1'), 'CUSTOMER', pg_temp.id('a1'), 'Festivalier A'),
 (pg_temp.id('c2'), 'CUSTOMER', pg_temp.id('a2'), 'Festivalier B');
INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES
 (pg_temp.id('c1'), pg_temp.id('a1'), '+221770000001'),
 (pg_temp.id('c2'), pg_temp.id('a2'), '+221770000002');
INSERT INTO app_user (id, operator_id, issuer, subject, phone, display_name) VALUES
 (pg_temp.id('f1'), pg_temp.id('a1'), 'iss', 'f1', '+221771000001', 'Personne A'),
 (pg_temp.id('f2'), pg_temp.id('a2'), 'iss', 'f2', '+221771000002', 'Personne B'),
 (pg_temp.id('f3'), NULL, 'iss', 'f3', '+221771000003', 'Personne plateforme');

-- 1. RLS ENABLE + FORCE, politique unique tenant_isolation ------------------------------------------------------------
SELECT is((SELECT string_agg(relname, ' ' ORDER BY relname) FROM pg_class
            WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relforcerowsecurity
              AND relname IN ('customer_profile', 'staff_profile', 'profile_photo', 'staff_phone_challenge')),
  'customer_profile profile_photo staff_phone_challenge staff_profile', 'RLS activée et forcée sur les 4 tables');
SELECT is((SELECT string_agg(tablename || ':' || policyname, ' ' ORDER BY tablename) FROM pg_policies
            WHERE tablename IN ('customer_profile', 'staff_profile', 'profile_photo', 'staff_phone_challenge')),
  'customer_profile:tenant_isolation profile_photo:tenant_isolation '
  'staff_phone_challenge:tenant_isolation staff_profile:tenant_isolation',
  'une seule politique par table : tenant_isolation');

-- 2. Date de naissance : garde CL083, CHECK de borne ------------------------------------------------------------------
SELECT is(pg_temp.code($$INSERT INTO customer_profile (customer_id, operator_id, birth_date)
  VALUES (pg_temp.id('c1'), pg_temp.id('a1'), current_date + 1)$$), 'CL083', 'festivalier : date future refusée (CL083)');
SELECT is(pg_temp.code($$INSERT INTO staff_profile (user_id, operator_id, birth_date)
  VALUES (pg_temp.id('f1'), pg_temp.id('a1'), current_date + 1)$$), 'CL083', 'personnel : date future refusée (CL083)');
SELECT is(pg_temp.code($$INSERT INTO customer_profile (customer_id, operator_id, birth_date)
  VALUES (pg_temp.id('c1'), pg_temp.id('a1'), DATE '1899-12-31')$$), '23514', '1899-12-31 : violation de CHECK');
SELECT is(pg_temp.code($$INSERT INTO customer_profile (customer_id, operator_id, birth_date)
  VALUES (pg_temp.id('c1'), pg_temp.id('a1'), current_date)$$), NULL, 'date du jour acceptée');
SELECT is(pg_temp.code($$UPDATE customer_profile SET birth_date = current_date + 1$$), 'CL083',
  'mise à jour avec une date future refusée (CL083)');

-- 3. Sexe, ville, quartier --------------------------------------------------------------------------------------------
SELECT is(pg_temp.code($$UPDATE customer_profile SET sex = 'OTHER'$$), '23514', 'sexe OTHER refusé');
SELECT is(pg_temp.code($$UPDATE customer_profile SET sex = 'UNDISCLOSED'$$), NULL, 'sexe UNDISCLOSED accepté');
SELECT is(pg_temp.code($$UPDATE customer_profile SET city = repeat('v', 81)$$), '23514', 'ville de 81 caractères refusée');
SELECT is(pg_temp.code($$UPDATE customer_profile SET city = repeat('v', 80)$$), NULL, 'ville de 80 caractères acceptée');
SELECT is(pg_temp.code($$UPDATE customer_profile SET city = ''$$), '23514', 'ville vide refusée');
SELECT is(pg_temp.code($$UPDATE customer_profile SET district = ''$$), '23514', 'quartier vide refusé');
SELECT is(pg_temp.code($$UPDATE customer_profile SET district = repeat('q', 81)$$), '23514', 'quartier de 81 refusé');
SELECT is(pg_temp.code($$INSERT INTO staff_profile (user_id, operator_id, sex)
  VALUES (pg_temp.id('f1'), pg_temp.id('a1'), 'OTHER')$$), '23514', 'personnel : sexe OTHER refusé');

-- 4. Prestataire du profil : garde CL085 ------------------------------------------------------------------------------
SELECT is(pg_temp.code($$INSERT INTO customer_profile (customer_id, operator_id)
  VALUES (pg_temp.id('c2'), pg_temp.id('a1'))$$), 'CL085', 'festivalier de B posé avec le prestataire A : CL085');
SELECT is(pg_temp.code($$INSERT INTO staff_profile (user_id, operator_id)
  VALUES (pg_temp.id('f1'), pg_temp.id('a2'))$$), 'CL085', 'personnel de A posé avec le prestataire B : CL085');
SELECT is(pg_temp.code($$INSERT INTO staff_profile (user_id, operator_id)
  VALUES (pg_temp.id('f3'), pg_temp.id('a1'))$$), 'CL085', 'personne de la plateforme rattachée à un prestataire : CL085');
SELECT is(pg_temp.code($$INSERT INTO staff_profile (user_id, operator_id) VALUES (pg_temp.id('f3'), NULL)$$), NULL,
  'personne de la plateforme avec operator_id NULL : acceptée');
SELECT is(pg_temp.code($$INSERT INTO staff_profile (user_id, operator_id)
  VALUES (pg_temp.id('f1'), NULL)$$), 'CL085', 'personnel d''un prestataire sans operator_id : CL085');
SELECT is(pg_temp.code($$INSERT INTO staff_profile (user_id, operator_id)
  VALUES (pg_temp.id('f2'), pg_temp.id('a2'))$$), NULL, 'personnel de B avec B : accepté');

-- 5. Anonymisation ----------------------------------------------------------------------------------------------------
SELECT is(pg_temp.code($$UPDATE customer_profile SET anonymized_at = now(), city = 'Dakar'$$), '23514',
  'anonymisé avec un champ non NULL : refusé');
SELECT is(pg_temp.code($$UPDATE customer_profile SET anonymized_at = now(), birth_date = NULL, sex = NULL,
  city = NULL, district = NULL$$), NULL, 'anonymisé avec tous les champs NULL : accepté');
SELECT is(pg_temp.code($$UPDATE staff_profile SET sex = 'MALE', anonymized_at = now() WHERE user_id = pg_temp.id('f2')$$),
  '23514', 'personnel anonymisé avec un champ non NULL : refusé');

-- 6. updated_at posé à chaque mise à jour ----------------------------------------------------------------------------
UPDATE customer_profile SET updated_at = now() - interval '1 day';
SELECT is((SELECT updated_at > now() - interval '1 hour' FROM customer_profile), true,
  'updated_at reposé à la mise à jour');

-- 7. Photo ------------------------------------------------------------------------------------------------------------
SELECT is(pg_temp.code($$INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('CUSTOMER', pg_temp.id('c1'), NULL, 'image/png', '\x01', 'k')$$), 'CL085',
  'operator_id NULL pour CUSTOMER : refusé (la garde passe avant le CHECK)');
SELECT is((SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'profile_photo_operator'),
  'CHECK (((operator_id IS NOT NULL) OR (owner_type = ''APP_USER''::text)))',
  'CHECK : operator_id NULL seulement pour APP_USER');
SELECT is(pg_temp.code($$INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('CUSTOMER', pg_temp.id('c1'), pg_temp.id('a1'), 'image/gif', '\x01', 'k')$$), '23514', 'image/gif refusé');
SELECT is(pg_temp.code($$INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('CUSTOMER', pg_temp.id('c1'), pg_temp.id('a1'), 'image/png', decode(repeat('00', 2097152 + 65), 'hex'), 'k')$$),
  '23514', 'chiffré de 2 097 152 + 65 octets refusé');
SELECT is(pg_temp.code($$INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('CUSTOMER', pg_temp.id('c1'), pg_temp.id('a1'), 'image/png', decode(repeat('00', 2097152 + 64), 'hex'), 'k')$$),
  NULL, 'chiffré de 2 097 152 + 64 octets accepté');
SELECT is(pg_temp.code($$INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('CUSTOMER', pg_temp.id('c2'), pg_temp.id('a1'), 'image/png', '\x01', 'k')$$), 'CL085',
  'photo d''un festivalier de B posée avec A : CL085');
SELECT is(pg_temp.code($$INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('CUSTOMER', pg_temp.id('c9'), pg_temp.id('a1'), 'image/png', '\x01', 'k')$$), 'CL085',
  'photo d''un propriétaire inconnu : CL085');
SELECT is(pg_temp.code($$INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('APP_USER', pg_temp.id('f3'), NULL, 'image/jpeg', '\x01', 'k')$$), NULL,
  'photo d''une personne de la plateforme (operator_id NULL) : acceptée');
SELECT is(pg_temp.code($$INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('APP_USER', pg_temp.id('f1'), pg_temp.id('a2'), 'image/jpeg', '\x01', 'k')$$), 'CL085',
  'photo d''une personne de A posée avec B : CL085');
SELECT is(pg_temp.code($$INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
  VALUES ('APP_USER', pg_temp.id('f3'), pg_temp.id('a1'), 'image/jpeg', '\x01', 'k')$$), 'CL085',
  'photo d''une personne de la plateforme rattachée à un prestataire : CL085');

-- 8. Défi de numéro du personnel --------------------------------------------------------------------------------------
CREATE FUNCTION pg_temp.chal(p_phone text, p_hash bytea, p_attempts int, p_ttl interval) RETURNS text
LANGUAGE sql AS $$ SELECT pg_temp.code(format($f$INSERT INTO staff_phone_challenge
  (operator_id, user_id, phone, channel, code_hash, attempts, expires_at)
  VALUES (pg_temp.id('a1'), pg_temp.id('f1'), %L, 'SMS', %L, %s, now() + %L::interval)$f$,
  p_phone, p_hash, p_attempts, p_ttl)) $$;
SELECT is(pg_temp.chal('+221772000001', sha256('\x01'), 0, '5 min'), NULL, 'défi valide accepté');
SELECT is(pg_temp.chal('0772000001', sha256('\x01'), 0, '5 min'), '23514', 'numéro hors E.164 refusé');
SELECT is(pg_temp.chal('+221772000001', '\x0102', 0, '5 min'), '23514', 'empreinte de 2 octets refusée');
SELECT is(pg_temp.chal('+221772000001', sha256('\x01'), 6, '5 min'), '23514', '6 essais refusés');
SELECT is(pg_temp.chal('+221772000001', sha256('\x01'), 0, '-1 min'), '23514', 'expires_at avant created_at refusé');
SELECT is(pg_temp.code($$UPDATE staff_phone_challenge SET consumed_at = now(), invalidated_at = now()$$), '23514',
  'consommé et invalidé à la fois : refusé');

-- 9. app_user.phone_verified_at ---------------------------------------------------------------------------------------
UPDATE app_user SET phone_verified_at = now() WHERE id = pg_temp.id('f1');
UPDATE app_user SET phone = '+221771999999' WHERE id = pg_temp.id('f1');
SELECT is((SELECT phone_verified_at FROM app_user WHERE id = pg_temp.id('f1')), NULL,
  'numéro changé sans phone_verified_at : remis à NULL');
UPDATE app_user SET phone = '+221771999998', phone_verified_at = '2026-01-01 00:00:00+00'
 WHERE id = pg_temp.id('f1');
SELECT is((SELECT phone_verified_at FROM app_user WHERE id = pg_temp.id('f1')), '2026-01-01 00:00:00+00'::timestamptz,
  'numéro changé avec phone_verified_at posé : gardé');
UPDATE app_user SET display_name = 'Autre nom' WHERE id = pg_temp.id('f1');
SELECT is((SELECT phone_verified_at IS NOT NULL FROM app_user WHERE id = pg_temp.id('f1')), true,
  'autre colonne modifiée : vérification gardée');

-- 10. otp_challenge : usages ------------------------------------------------------------------------------------------
CREATE FUNCTION pg_temp.otp(p_purpose text, p_subject uuid) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format($f$INSERT INTO otp_challenge
    (operator_id, phone, channel, code_hash, client_ref, expires_at, purpose, subject_id)
    VALUES (pg_temp.id('a1'), '+221770000001', 'SMS', sha256('\x01'), 'r', now() + interval '5 min', %L, %L)$f$,
    p_purpose, p_subject)) $$;
SELECT is(pg_temp.otp('PHONE_CHANGE', pg_temp.id('c1')), NULL, 'PHONE_CHANGE avec subject_id : accepté');
SELECT is(pg_temp.otp('LOGIN', NULL), NULL, 'LOGIN sans subject_id : accepté');
SELECT is(pg_temp.otp('PHONE_CHANGE', NULL), '23514', 'PHONE_CHANGE sans subject_id : refusé');
SELECT is(pg_temp.otp('LOGIN', pg_temp.id('c1')), '23514', 'LOGIN avec subject_id : refusé');
SELECT is(pg_temp.otp('REFUND_HOLDER', pg_temp.id('c1')), '23514', 'REFUND_HOLDER : refusé');

-- 11. FR-014 : aucune colonne de média, de bracelet ni de portefeuille ------------------------------------------------
SELECT is((SELECT count(*)::int FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name IN ('customer_profile', 'staff_profile', 'profile_photo', 'staff_phone_challenge')
              AND (column_name ~ '(media_id|wallet|bracelet|tag)')), 0,
  'aucune colonne media_id, wallet, bracelet ou tag dans les tables du profil');

-- 11b. Gardes DEFINER : chemin figé, inexécutables par PUBLIC --------------------------------------------------------
SELECT is((SELECT string_agg(proname, ' ' ORDER BY proname) FROM pg_proc
            WHERE proname IN ('customer_profile_guard', 'staff_profile_guard', 'profile_photo_guard')
              AND prosecdef AND proconfig @> ARRAY['search_path=public, pg_temp']),
  'customer_profile_guard profile_photo_guard staff_profile_guard', 'gardes : DEFINER, search_path figé');

-- 12. Isolation entre prestataires (rôle sans droit de super-utilisateur, droits accordés dans la transaction) ----------
INSERT INTO customer_profile (customer_id, operator_id, city) VALUES (pg_temp.id('c2'), pg_temp.id('a2'), 'Abidjan');
CREATE ROLE kwp02_probe NOLOGIN;
GRANT SELECT ON customer_profile, staff_profile, profile_photo, staff_phone_challenge TO kwp02_probe;
SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true);
SET LOCAL ROLE kwp02_probe;
SELECT is((SELECT count(*)::int FROM customer_profile WHERE customer_id = pg_temp.id('c2')), 0,
  'prestataire A : le profil du festivalier de B est invisible');
SELECT is((SELECT count(*)::int FROM customer_profile WHERE customer_id = pg_temp.id('c1')), 1,
  'prestataire A : son propre profil est visible');
SELECT is((SELECT count(*)::int FROM staff_profile WHERE user_id = pg_temp.id('f2')), 0,
  'prestataire A : le profil du personnel de B est invisible');
SELECT is((SELECT count(*)::int FROM staff_profile WHERE operator_id IS NULL), 0,
  'ligne operator_id NULL (plateforme) invisible sous RLS');
SELECT is((SELECT count(*)::int FROM profile_photo WHERE operator_id IS NULL), 0,
  'photo operator_id NULL invisible sous RLS');
SELECT is((SELECT count(*)::int FROM staff_phone_challenge), 1, 'prestataire A : son défi seul est visible');
RESET ROLE;
SELECT set_config('app.operator_id', pg_temp.id('a2')::text, true);
SET LOCAL ROLE kwp02_probe;
SELECT is((SELECT count(*)::int FROM customer_profile), 1, 'prestataire B : voit son seul profil');
SELECT is((SELECT count(*)::int FROM staff_phone_challenge), 0, 'prestataire B : aucun défi de A');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
