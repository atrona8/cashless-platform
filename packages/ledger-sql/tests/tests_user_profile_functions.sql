-- Profil de l'utilisateur, fonctions, statistiques, purge et droits (mission K, lot WP03 ;
-- migration 0127
-- et post-roles.sql section 24) — pgTAP, écrit à la main.
-- A FAIRE RELIRE PAR UNE PERSONNE : les listes de droits attendues ci-dessous sont la source de
-- vérité
-- des droits de la mission ; la purge traverse la RLS forcée grâce au propriétaire des fonctions.
-- Lancer : pg_prove -d <base> tests/tests_user_profile_functions.sql (migrations, roles.sql et
-- post-roles.sql rejoués).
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
-- Rôles ayant EXECUTE (hors propriétaire), PUBLIC compris.
CREATE FUNCTION pg_temp.fn_grantees(p_name text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(coalesce(g.rolname, 'PUBLIC'), ' '
                             ORDER BY coalesce(g.rolname, 'PUBLIC')), '')
    FROM pg_proc p
   CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    LEFT JOIN pg_roles g ON g.oid = a.grantee
   WHERE p.proname = p_name AND a.grantee <> p.proowner $$;
CREATE FUNCTION pg_temp.tbl_grants(p_name text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(coalesce(g.rolname, 'PUBLIC') || ':' || a.privilege_type, ' '
           ORDER BY coalesce(g.rolname, 'PUBLIC'), a.privilege_type), '')
    FROM pg_class c
   CROSS JOIN LATERAL aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
    LEFT JOIN pg_roles g ON g.oid = a.grantee
   WHERE c.oid = p_name::regclass AND a.grantee <> c.relowner $$;
CREATE FUNCTION pg_temp.cell(p_event uuid, p_band text, p_sex text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(s.count::text, 'NULL') || '/' || s.masked::text
    FROM event_audience_stats(p_event) s WHERE s.age_band = p_band AND s.sex = p_sex $$;
CREATE FUNCTION pg_temp.mkcust(i int, op uuid, ledger uuid, birth date, sx text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE cid uuid := pg_temp.id('3f' || lpad(i::text, 4, '0'));
BEGIN
  INSERT INTO party (id, kind, operator_id, legal_name)
  VALUES (cid, 'CUSTOMER', op, 'Festivalier ' || i);
  INSERT INTO customer_identity (customer_id, operator_id, phone)
  VALUES (cid, op, '+22177' || lpad(i::text, 7, '0'));
  INSERT INTO customer_profile (customer_id, operator_id, birth_date, sex, city)
  VALUES (cid, op, birth, sx, CASE WHEN birth IS NOT NULL THEN 'Dakar' END);
  IF ledger IS NOT NULL THEN
    INSERT INTO wallet (operator_id, ledger_id, customer_id) VALUES (op, ledger, cid);
  END IF;
END $$;

-- 0. Données (propriétaire) -----------------------------------------------------------------------
-- A (SN, retention_days 30 à la version 2, 9999 à la version 1), B (CI, sans retention_days),
-- C (ML, retention_days nul puis invalide : défaut 395).
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('3a01'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('3a02'), 'OPERATOR', 'Prestataire B', 'CI'),
 (pg_temp.id('3a03'), 'OPERATOR', 'Prestataire C', 'ML');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('3b01'), 'ORGANIZER', pg_temp.id('3a01'), 'Organisateur A'),
 (pg_temp.id('3b02'), 'ORGANIZER', pg_temp.id('3a02'), 'Organisateur B');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination,
  rules)
VALUES
 (pg_temp.id('3c01'), 'SN', 270001, '2026-01-01', 'ORGANIZER', '{"retention_days": 9999}'),
 (pg_temp.id('3c02'), 'SN', 270002, '2026-01-01', 'ORGANIZER', '{"retention_days": 30}'),
 (pg_temp.id('3c03'), 'CI', 270001, '2026-01-01', 'ORGANIZER', '{}'),
 (pg_temp.id('3c04'), 'ML', 270001, '2026-01-01', 'ORGANIZER', '{"retention_days": 0}');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status, starts_at) VALUES
 (pg_temp.id('3e01'), pg_temp.id('3a01'), pg_temp.id('3b01'), 'Festival A', 'XOF', 'Africa/Dakar',
  pg_temp.id('3c02'), 'ORGANIZER', 'LIVE', '2026-06-15 12:00:00+00'),
 (pg_temp.id('3e02'), pg_temp.id('3a01'), pg_temp.id('3b01'), 'Autre A', 'XOF', 'Africa/Dakar',
  pg_temp.id('3c02'), 'ORGANIZER', 'LIVE', '2026-06-15 12:00:00+00'),
 (pg_temp.id('3e03'), pg_temp.id('3a01'), pg_temp.id('3b01'), 'Sans date', 'XOF', 'Africa/Dakar',
  pg_temp.id('3c02'), 'ORGANIZER', 'LIVE', NULL),
 (pg_temp.id('3e04'), pg_temp.id('3a02'), pg_temp.id('3b02'), 'Festival B', 'XOF', 'Africa/Dakar',
  pg_temp.id('3c03'), 'ORGANIZER', 'LIVE', '2026-06-15 12:00:00+00');
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
VALUES
 (pg_temp.id('3d01'), pg_temp.id('3a01'), 'EVENT', pg_temp.id('3e01'), 'XOF', pg_temp.id('3b01'),
  pg_temp.id('3b01')),
 (pg_temp.id('3d02'), pg_temp.id('3a01'), 'EVENT', pg_temp.id('3e02'), 'XOF', pg_temp.id('3b01'),
  pg_temp.id('3b01')),
 (pg_temp.id('3d03'), pg_temp.id('3a01'), 'EVENT', pg_temp.id('3e03'), 'XOF', pg_temp.id('3b01'),
  pg_temp.id('3b01')),
 (pg_temp.id('3d04'), pg_temp.id('3a02'), 'EVENT', pg_temp.id('3e04'), 'XOF', pg_temp.id('3b02'),
  pg_temp.id('3b02'));

-- Statistiques : population de l'événement 3e01 (date de référence 2026-06-15).
SELECT pg_temp.mkcust(i, pg_temp.id('3a01'), pg_temp.id('3d01'), DATE '2004-01-01', 'FEMALE')
  FROM generate_series(1, 12) i;                                   -- 12 femmes 18-24
SELECT pg_temp.mkcust(i, pg_temp.id('3a01'), pg_temp.id('3d01'), DATE '1996-01-01', 'MALE')
  FROM generate_series(13, 15) i;                                  -- 3 hommes 25-34
SELECT pg_temp.mkcust(i, pg_temp.id('3a01'), pg_temp.id('3d01'), DATE '2015-03-03', 'UNDISCLOSED')
  FROM generate_series(16, 20) i;                                  -- 5 moins de 18 ans
SELECT pg_temp.mkcust(i, pg_temp.id('3a01'), pg_temp.id('3d01'), DATE '1985-05-05', 'FEMALE')
  FROM generate_series(21, 24) i;                                  -- 4 femmes 35-44
-- 45 ans pile
SELECT pg_temp.mkcust(25, pg_temp.id('3a01'), pg_temp.id('3d01'), DATE '1981-06-15', 'MALE');
-- 44 ans
SELECT pg_temp.mkcust(26, pg_temp.id('3a01'), pg_temp.id('3d01'), DATE '1981-06-16', 'MALE');
-- sexe absent
SELECT pg_temp.mkcust(27, pg_temp.id('3a01'), pg_temp.id('3d01'), DATE '2004-01-01', NULL);
-- naissance absente
SELECT pg_temp.mkcust(28, pg_temp.id('3a01'), pg_temp.id('3d01'), NULL, 'FEMALE');
SELECT pg_temp.mkcust(29, pg_temp.id('3a01'), pg_temp.id('3d01'), DATE '2004-01-01', 'FEMALE');
UPDATE customer_profile SET birth_date = NULL, sex = NULL, city = NULL, anonymized_at = now()
 WHERE customer_id = pg_temp.id('3f0029');                          -- anonymisé
-- autre événement
SELECT pg_temp.mkcust(30, pg_temp.id('3a01'), pg_temp.id('3d02'), DATE '2004-01-01', 'FEMALE');
-- autre prestataire
SELECT pg_temp.mkcust(31, pg_temp.id('3a02'), pg_temp.id('3d04'), DATE '2004-01-01', 'FEMALE');
INSERT INTO party (id, kind, operator_id, legal_name)
VALUES (pg_temp.id('3f0032'), 'CUSTOMER', pg_temp.id('3a01'), 'Sans profil');
INSERT INTO customer_identity (customer_id, operator_id, phone)
VALUES (pg_temp.id('3f0032'), pg_temp.id('3a01'), '+221770000032');
INSERT INTO wallet (operator_id, ledger_id, customer_id)
VALUES (pg_temp.id('3a01'), pg_temp.id('3d01'), pg_temp.id('3f0032'));           -- sans profil
INSERT INTO wallet (operator_id, ledger_id,
  customer_id)                          -- 2e portefeuille de 1
VALUES (pg_temp.id('3a01'), pg_temp.id('3d01'), pg_temp.id('3f0001'));
INSERT INTO wallet (operator_id, ledger_id,
  customer_id)                          -- 1 aussi sur 3e03
VALUES (pg_temp.id('3a01'), pg_temp.id('3d03'), pg_temp.id('3f0001'));
-- anonyme
INSERT INTO wallet (operator_id, ledger_id) VALUES (pg_temp.id('3a01'), pg_temp.id('3d01'));

-- Personnel : f1 (A), f2 (B), f3 (plateforme), f4 (A, désactivée), f5 (A, numéro vérifié), f9 (A,
-- profil anonymisé), f6 et f8 (A) et f7 (plateforme) pour la purge.
INSERT INTO app_user (id, operator_id, issuer, subject, phone, display_name, status,
  disabled_at) VALUES
 (pg_temp.id('3a1001'), pg_temp.id('3a01'), 'iss', 'f1', '+221771000001', 'Personne A', 'ACTIVE',
  NULL),
 (pg_temp.id('3a1002'), pg_temp.id('3a02'), 'iss', 'f2', '+221771000002', 'Personne B', 'ACTIVE',
  NULL),
 (pg_temp.id('3a1003'), NULL, 'iss', 'f3', '+221771000003', 'Personne plateforme', 'ACTIVE', NULL),
 (pg_temp.id('3a1004'), pg_temp.id('3a01'), 'iss', 'f4', '+221771000004', 'Désactivée', 'DISABLED',
  now()),
 (pg_temp.id('3a1005'), pg_temp.id('3a01'), 'iss', 'f5', '+221773000005', 'Titulaire', 'ACTIVE',
  NULL),
 (pg_temp.id('3a1006'), pg_temp.id('3a01'), 'iss', 'f6', '+221771000006', 'Ancienne A', 'ACTIVE',
  NULL),
 (pg_temp.id('3a1007'), NULL, 'iss', 'f7', '+221771000007', 'Ancienne plateforme', 'ACTIVE', NULL),
 (pg_temp.id('3a1008'), pg_temp.id('3a01'), 'iss', 'f8', '+221771000008', 'Récente A', 'ACTIVE',
  NULL),
 (pg_temp.id('3a1009'), pg_temp.id('3a01'), 'iss', 'f9', '+221771000009', 'Anonymisée A', 'ACTIVE',
  NULL);
INSERT INTO app_user (id, operator_id, issuer, subject, phone, display_name, status, disabled_at)
VALUES (pg_temp.id('3a1010'), pg_temp.id('3a01'), 'iss', 'f10', '+221773000010', 'Titulaire parti',
        'DISABLED', now());
UPDATE app_user SET phone_verified_at = now()
 WHERE id IN (pg_temp.id('3a1005'), pg_temp.id('3a1010'));
INSERT INTO staff_profile (user_id, operator_id, anonymized_at)
VALUES (pg_temp.id('3a1009'), pg_temp.id('3a01'), now());

-- 1. Droits : listes exactes ----------------------------------------------------------------------
SELECT is(pg_temp.fn_grantees(f), 'cashless_app',
  f || ' : cashless_app seul (ni PUBLIC, ni autre rôle)')
  FROM unnest(ARRAY['staff_profile_get', 'staff_profile_put', 'staff_photo_put', 'staff_photo_get',
    'staff_photo_delete', 'staff_phone_challenge_create', 'staff_phone_challenge_check',
    'event_audience_stats']) f;
SELECT is(pg_temp.fn_grantees('purge_expired_profiles'), 'cashless_maint',
  'purge_expired_profiles : cashless_maint seul');
SELECT is(pg_temp.fn_grantees(f), '', f || ' : aucun droit d''exécution (aide interne)')
  FROM unnest(ARRAY['profile_staff_ok', 'profile_staff_phone_taken', 'profile_retention_days']) f;
SELECT is(pg_temp.tbl_grants('customer_profile'),
  'cashless_app:INSERT cashless_app:SELECT cashless_app:UPDATE',
  'customer_profile : droits exacts');
SELECT is(pg_temp.tbl_grants('profile_photo'),
  'cashless_app:DELETE cashless_app:INSERT cashless_app:SELECT', 'profile_photo : droits exacts');
SELECT is(pg_temp.tbl_grants('staff_profile'), 'cashless_app:SELECT',
  'staff_profile : lecture seule pour cashless_app');
SELECT is(pg_temp.tbl_grants('staff_phone_challenge'), '',
  'staff_phone_challenge : aucun droit de table, PUBLIC compris');
SELECT is((SELECT count(*)::int FROM pg_proc p
            WHERE p.proname IN ('staff_profile_get', 'staff_profile_put', 'staff_photo_put',
              'staff_photo_get', 'staff_photo_delete', 'staff_phone_challenge_create',
              'staff_phone_challenge_check', 'purge_expired_profiles')
              AND p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']),
  8, 'les huit fonctions DEFINER : chemin de recherche figé');
SELECT is((SELECT p.prosecdef FROM pg_proc p WHERE p.proname = 'event_audience_stats'), false,
  'event_audience_stats : SECURITY INVOKER (sous la RLS de l''appelant)');
SELECT is((SELECT pg_get_function_result(p.oid) FROM pg_proc p WHERE p.proname =
  'event_audience_stats'),
  'TABLE(age_band text, sex text, count integer, masked boolean)',
  'event_audience_stats : quatre colonnes, aucun total');
SELECT ok(EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'wallet_ledger_customer_idx'),
  'index (ledger_id, customer_id) pour la population des statistiques');

-- 2. Personnel : profil, prestataire du jeton, personne désactivée --------------------------------
SELECT is((SELECT count(*)::int FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a01'))),
  1,
  'f1 lit son profil : une ligne, valeurs NULL tant que rien n''est posé');
SELECT is((SELECT birth_date IS NULL AND NOT has_photo AND phone = '+221771000001'
                  AND NOT phone_verified
             FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a01'))), true,
  'sans profil : valeurs NULL, numéro de l''app_user, non vérifié, sans photo');
SELECT is((SELECT count(*)::int FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a02'))),
  0,
  'p_operator_id d''un autre prestataire : aucune ligne');
SELECT is((SELECT count(*)::int FROM staff_profile_get(pg_temp.id('3a1001'), NULL)), 0,
  'p_operator_id NULL pour une personne d''un prestataire : aucune ligne');
SELECT is((SELECT count(*)::int FROM staff_profile_get(pg_temp.id('3a1003'), pg_temp.id('3a01'))),
  0,
  'personne de la plateforme avec un prestataire : aucune ligne');
SELECT is((SELECT count(*)::int FROM staff_profile_get(pg_temp.id('3a1004'), pg_temp.id('3a01'))),
  0,
  'personne désactivée : aucune ligne');
SELECT is(pg_temp.code($$SELECT staff_profile_put(pg_temp.id('3a1001'), pg_temp.id('3a02'), NULL,
  'FEMALE', NULL, NULL)$$), 'CL085', 'put avec un autre prestataire : CL085');
SELECT is(pg_temp.code($$SELECT staff_profile_put(pg_temp.id('3a1001'), NULL, NULL, 'FEMALE', NULL,
  NULL)$$), 'CL085', 'put sans prestataire pour une personne de prestataire : CL085');
SELECT is(pg_temp.code($$SELECT staff_profile_put(pg_temp.id('3a1004'), pg_temp.id('3a01'), NULL,
  'FEMALE', NULL, NULL)$$), 'CL085', 'put d''une personne désactivée : CL085');
SELECT is(pg_temp.code($$SELECT staff_profile_put(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  current_date + 1, 'FEMALE', NULL, NULL)$$), 'CL083', 'put avec date future : CL083');
SELECT is(pg_temp.code($$SELECT staff_profile_put(pg_temp.id('3a1001'), pg_temp.id('3a01'), NULL,
  'OTHER', NULL, NULL)$$), '23514', 'put avec sexe hors liste : refusé');
SELECT staff_profile_put(pg_temp.id('3a1001'), pg_temp.id('3a01'), DATE '1990-02-03', 'FEMALE',
  'Dakar', 'Plateau');
SELECT is((SELECT birth_date = DATE '1990-02-03' AND sex = 'FEMALE' AND city = 'Dakar'
                  AND district = 'Plateau'
             FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a01'))), true,
  'f1 écrit puis relit son profil');
SELECT staff_profile_put(pg_temp.id('3a1003'), NULL, DATE '1980-01-01', 'MALE', 'Abidjan', NULL);
SELECT is((SELECT birth_date = DATE '1980-01-01' AND sex = 'MALE'
             FROM staff_profile_get(pg_temp.id('3a1003'), NULL)), true,
  'personne de la plateforme : lit et écrit le sien (operator_id NULL)');
SELECT is((SELECT operator_id FROM staff_profile WHERE user_id = pg_temp.id('3a1003')), NULL,
  'ligne de la plateforme : operator_id NULL');
SELECT staff_profile_put(pg_temp.id('3a1009'), pg_temp.id('3a01'), DATE '1991-01-01', 'MALE', NULL,
  NULL);
SELECT is((SELECT anonymized_at IS NULL FROM staff_profile WHERE user_id = pg_temp.id('3a1009')),
  true,
  'put remet anonymized_at à NULL');
-- E8 : la lecture de son profil pose last_activity_at au plus une fois par jour.
UPDATE staff_profile SET last_activity_at = now() - interval '3 days'
 WHERE user_id = pg_temp.id('3a1001');
SELECT count(*) FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a01'));
SELECT ok((SELECT last_activity_at > now() - interval '1 minute' FROM staff_profile
            WHERE user_id = pg_temp.id('3a1001')),
  'lecture : last_activity_at posé si plus d''un jour');
UPDATE staff_profile SET last_activity_at = now() - interval '1 hour'
 WHERE user_id = pg_temp.id('3a1001');
SELECT count(*) FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a01'));
SELECT ok((SELECT last_activity_at < now() - interval '30 minutes' FROM staff_profile
            WHERE user_id = pg_temp.id('3a1001')), 'lecture : pas d''écriture si moins d''un jour');

-- 3. Personnel : photo ----------------------------------------------------------------------------
SELECT is(pg_temp.code($$SELECT staff_photo_put(pg_temp.id('3a1001'), pg_temp.id('3a02'),
  'image/png',
  '\x00', 'k1')$$), 'CL085', 'photo : autre prestataire refusé (CL085)');
SELECT is(pg_temp.code($$SELECT staff_photo_put(pg_temp.id('3a1004'), pg_temp.id('3a01'),
  'image/png',
  '\x00', 'k1')$$), 'CL085', 'photo : personne désactivée refusée (CL085)');
SELECT is(pg_temp.code($$SELECT staff_photo_put(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  'image/gif',
  '\x00', 'k1')$$), '23514', 'photo : type hors liste refusé');
SELECT staff_photo_put(pg_temp.id('3a1001'), pg_temp.id('3a01'), 'image/png', '\x0102', 'k1');
SELECT is((SELECT has_photo FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a01'))), true,
  'has_photo vrai après le dépôt');
SELECT is((SELECT kid || ':' || encode(ciphertext, 'hex')
             FROM staff_photo_get(pg_temp.id('3a1001'), pg_temp.id('3a01'))), 'k1:0102',
  'photo relue');
SELECT is((SELECT count(*)::int FROM staff_photo_get(pg_temp.id('3a1001'), pg_temp.id('3a02'))), 0,
  'photo : autre prestataire, aucune ligne');
SELECT staff_photo_put(pg_temp.id('3a1001'), pg_temp.id('3a01'), 'image/jpeg', '\x0304', 'k2');
SELECT is((SELECT media_type || ':' || kid FROM staff_photo_get(pg_temp.id('3a1001'),
  pg_temp.id('3a01'))), 'image/jpeg:k2', 'photo remplacée (une seule par personne)');
SELECT staff_photo_put(pg_temp.id('3a1005'), pg_temp.id('3a01'), 'image/png', '\x05', 'k1');
SELECT is((SELECT count(*)::int FROM staff_profile WHERE user_id = pg_temp.id('3a1005')), 1,
  'photo sans profil : une ligne de profil existe (la purge la retrouve)');
SELECT is(staff_photo_delete(pg_temp.id('3a1001'), pg_temp.id('3a02')), false,
  'suppression par un autre prestataire : faux');
SELECT is((SELECT count(*)::int FROM profile_photo WHERE owner_id = pg_temp.id('3a1001')), 1,
  'la photo existe encore');
SELECT is(staff_photo_delete(pg_temp.id('3a1001'), pg_temp.id('3a01')), true, 'suppression : vrai');
SELECT is(staff_photo_delete(pg_temp.id('3a1001'), pg_temp.id('3a01')), false,
  'suppression répétée : faux');
SELECT is((SELECT has_photo FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a01'))),
  false,
  'has_photo faux après la suppression');

-- 4. Personnel : défis du numéro ------------------------------------------------------------------
CREATE TEMP TABLE ch (k text PRIMARY KEY, id uuid);
GRANT ALL ON ch TO PUBLIC;
INSERT INTO ch SELECT 'c1', staff_phone_challenge_create(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  '+221772000001', 'AUTO', sha256('code-1'::bytea), 300);
SELECT isnt((SELECT id FROM ch WHERE k = 'c1'), NULL, 'défi créé');
SELECT is(pg_temp.code($$SELECT staff_phone_challenge_create(pg_temp.id('3a1001'),
  pg_temp.id('3a01'),
  '+221772000001', 'AUTO', '\x00', 300)$$), '23514', 'empreinte de 1 octet refusée');
SELECT is(pg_temp.code($$SELECT staff_phone_challenge_create(pg_temp.id('3a1001'),
  pg_temp.id('3a01'),
  '+221772000001', 'AUTO', sha256('x'::bytea), 0)$$), 'CL001', 'durée 0 refusée (CL001)');
INSERT INTO ch SELECT 'c2', staff_phone_challenge_create(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  '+221772000001', 'SMS', sha256('code-2'::bytea), 300);
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c1'), sha256('code-1'::bytea)), 'INVALID',
  'le défi précédent est invalidé par le suivant (même avec le bon code)');
INSERT INTO ch SELECT 'c3', staff_phone_challenge_create(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  '+221772000001', 'SMS', sha256('code-3'::bytea), 300);
SELECT isnt((SELECT id FROM ch WHERE k = 'c3'), NULL, '3e demande en 15 minutes : acceptée');
SELECT is(staff_phone_challenge_create(pg_temp.id('3a1001'), pg_temp.id('3a01'), '+221772000001',
  'SMS', sha256('code-4'::bytea), 300), NULL, '4e demande en 15 minutes : NULL (limite)');
SELECT is((SELECT count(*)::int FROM staff_phone_challenge WHERE user_id = pg_temp.id('3a1001')), 3,
  'la 4e demande n''écrit rien');
-- Autre personne, autre prestataire, désactivée.
SELECT is(pg_temp.code($$SELECT staff_phone_challenge_create(pg_temp.id('3a1001'),
  pg_temp.id('3a02'),
  '+221772000009', 'AUTO', sha256('z'::bytea), 300)$$), 'CL085',
  'création : autre prestataire (CL085)');
SELECT is(pg_temp.code($$SELECT staff_phone_challenge_create(pg_temp.id('3a1004'),
  pg_temp.id('3a01'),
  '+221772000009', 'AUTO', sha256('z'::bytea), 300)$$), 'CL085',
  'création : personne désactivée (CL085)');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1002'), pg_temp.id('3a02'),
  (SELECT id FROM ch WHERE k = 'c3'), sha256('code-3'::bytea)), 'INVALID',
  'le défi d''une autre personne est refusé, même avec le bon code');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a02'),
  (SELECT id FROM ch WHERE k = 'c3'), sha256('code-3'::bytea)), 'INVALID',
  'p_operator_id faux : refusé');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c3'), sha256('code-2'::bytea)), 'INVALID',
  'le code d''un autre défi est refusé');
SELECT is((SELECT attempts FROM staff_phone_challenge WHERE id = (SELECT id FROM ch WHERE k =
  'c3')), 1,
  'l''essai faux est compté');
SELECT is((SELECT consumed_at IS NULL FROM staff_phone_challenge
            WHERE id = (SELECT id FROM ch WHERE k = 'c3')), true, 'le défi n''est pas consommé');
-- Cinq essais faux : le 5e bloque ; le bon code ne passe plus.
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c3'), sha256('faux'::bytea)), 'INVALID', '2e essai faux');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c3'), sha256('faux'::bytea)), 'INVALID', '3e essai faux');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c3'), sha256('faux'::bytea)), 'INVALID', '4e essai faux');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c3'), sha256('faux'::bytea)), 'BLOCKED', '5e essai faux : BLOCKED');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c3'), sha256('code-3'::bytea)), 'INVALID',
  'après le blocage, le bon code est refusé');
SELECT is((SELECT phone_verified_at IS NULL AND phone = '+221771000001' FROM app_user
            WHERE id = pg_temp.id('3a1001')), true, 'numéro inchangé après le blocage');
-- Fenêtre de 15 minutes : les défis vieillis ne comptent plus ; bon code : consommation.
UPDATE staff_phone_challenge SET created_at = created_at - interval '20 minutes',
       expires_at = expires_at - interval '20 minutes' WHERE user_id = pg_temp.id('3a1001');
INSERT INTO ch SELECT 'c5', staff_phone_challenge_create(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  '+221772000001', 'AUTO', sha256('code-5'::bytea), 300);
SELECT isnt((SELECT id FROM ch WHERE k = 'c5'), NULL,
  'défis vieux de 20 minutes : ne comptent plus');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c5'), sha256('code-5'::bytea)), 'OK', 'bon code : OK');
SELECT is((SELECT phone = '+221772000001' AND phone_verified_at IS NOT NULL FROM app_user
            WHERE id = pg_temp.id('3a1001')), true, 'phone et phone_verified_at posés');
SELECT is((SELECT phone_verified FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a01'))),
  true,
  'le profil rend phone_verified vrai');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c5'), sha256('code-5'::bytea)), 'INVALID',
  'défi consommé : refusé');
-- Défi expiré.
UPDATE staff_phone_challenge SET created_at = created_at - interval '20 minutes',
       expires_at = expires_at - interval '20 minutes' WHERE user_id = pg_temp.id('3a1001');
INSERT INTO ch SELECT 'c6', staff_phone_challenge_create(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  '+221772000006', 'AUTO', sha256('code-6'::bytea), 1);
UPDATE staff_phone_challenge SET created_at = created_at - interval '1 minute',
       expires_at = expires_at - interval '1 minute' WHERE id = (SELECT id FROM ch WHERE k = 'c6');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'c6'), sha256('code-6'::bytea)), 'INVALID', 'défi expiré : refusé');
-- E9 : la demande ne révèle rien ; CL084 seulement à la confirmation, au bon code.
INSERT INTO ch SELECT 'p5', staff_phone_challenge_create(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  '+221773000005', 'AUTO', sha256('y'::bytea), 300);
SELECT isnt((SELECT id FROM ch WHERE k = 'p5'), NULL,
  'demande sur un numéro vérifié par un autre : défi créé, comme pour un numéro libre');
SELECT is(pg_temp.code($$SELECT staff_phone_challenge_check(pg_temp.id('3a1001'),
  pg_temp.id('3a01'), (SELECT id FROM ch WHERE k = 'p5'), sha256('y'::bytea))$$), 'CL084',
  'bon code sur un numéro pris par un autre : CL084');
SELECT is((SELECT phone FROM app_user WHERE id = pg_temp.id('3a1001')), '+221772000001',
  'CL084 : app_user.phone inchangé');
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'p5'), sha256('faux'::bytea)), 'INVALID',
  'mauvais code sur un numéro pris : INVALID, rien ne révèle que le numéro est pris');
SELECT isnt(staff_phone_challenge_create(pg_temp.id('3a1002'), pg_temp.id('3a02'), '+221773000005',
  'AUTO', sha256('y'::bytea), 300), NULL, 'même numéro chez un autre prestataire : accepté');
SELECT isnt(staff_phone_challenge_create(pg_temp.id('3a1003'), NULL, '+221773000005', 'AUTO',
  sha256('y'::bytea), 300), NULL, 'même numéro pour la plateforme : accepté (autre périmètre)');
UPDATE staff_phone_challenge SET created_at = created_at - interval '20 minutes',
       expires_at = expires_at - interval '20 minutes' WHERE user_id = pg_temp.id('3a1001');
SELECT isnt(staff_phone_challenge_create(pg_temp.id('3a1001'), pg_temp.id('3a01'), '+221773000010',
  'AUTO', sha256('y'::bytea), 300), NULL, 'le titulaire désactivé ne bloque pas le numéro');
-- Course : l'autre personne vérifie le numéro entre la création et le contrôle.
INSERT INTO ch SELECT 'r1', staff_phone_challenge_create(pg_temp.id('3a1001'), pg_temp.id('3a01'),
  '+221773000011', 'AUTO', sha256('y'::bytea), 300);
UPDATE app_user SET phone = '+221773000011', phone_verified_at = clock_timestamp()
 WHERE id = pg_temp.id('3a1005');
SELECT is(pg_temp.code($$SELECT staff_phone_challenge_check(pg_temp.id('3a1001'),
  pg_temp.id('3a01'),
  (SELECT id FROM ch WHERE k = 'r1'), sha256('y'::bytea))$$), 'CL084',
  'course : numéro devenu vérifié par un autre avant le contrôle : CL084');
SELECT is((SELECT consumed_at IS NULL FROM staff_phone_challenge WHERE id = (SELECT id FROM ch
  WHERE k = 'r1')),
  true, 'course : le défi n''est pas consommé');
-- Personne désactivée.
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1004'), pg_temp.id('3a01'),
  pg_temp.id('3a1004'),
  sha256('y'::bytea)), 'INVALID', 'contrôle d''une personne désactivée : INVALID');
-- Plateforme : défi avec operator_id NULL.
INSERT INTO ch SELECT 'p1', staff_phone_challenge_create(pg_temp.id('3a1003'), NULL,
  '+221772000033',
  'AUTO', sha256('code-p'::bytea), 300);
SELECT is(staff_phone_challenge_check(pg_temp.id('3a1003'), NULL,
  (SELECT id FROM ch WHERE k = 'p1'),
  sha256('code-p'::bytea)), 'OK', 'personne de la plateforme : défi vérifié');
SELECT is(pg_temp.code($$SELECT staff_phone_challenge_create(pg_temp.id('3a1003'),
  pg_temp.id('3a01'),
  '+221772000034', 'AUTO', sha256('z'::bytea), 300)$$), 'CL085',
  'personne de la plateforme avec un prestataire : CL085');

-- 5. Rôle applicatif : aucun accès direct aux défis ni à l'écriture du profil du personnel --------
SET ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('3a01')::text, true);
SELECT is(pg_temp.code('SELECT 1 FROM staff_phone_challenge'), '42501',
  'cashless_app : défis illisibles');
SELECT is(pg_temp.code($$INSERT INTO staff_phone_challenge (user_id, phone, channel, code_hash,
  expires_at) VALUES (pg_temp.id('3a1001'), '+221770000000', 'AUTO', sha256('a'), now())$$),
  '42501',
  'cashless_app : défis non écrits');
SELECT is(pg_temp.code($$INSERT INTO staff_profile (user_id, operator_id)
  VALUES (pg_temp.id('3a1008'), pg_temp.id('3a01'))$$), '42501',
  'cashless_app : pas d''INSERT staff_profile');
SELECT is(pg_temp.code($$UPDATE staff_profile SET city = 'X'$$), '42501',
  'cashless_app : pas d''UPDATE');
SELECT is(pg_temp.code($$DELETE FROM staff_profile$$), '42501', 'cashless_app : pas de DELETE');
SELECT is(pg_temp.code($$UPDATE profile_photo SET kid = 'x'$$), '42501',
  'cashless_app : photo sans UPDATE');
SELECT is(pg_temp.code($$DELETE FROM customer_profile$$), '42501',
  'cashless_app : profil festivalier sans DELETE');
SELECT is((SELECT count(*)::int FROM staff_profile), 3,
  'support : lecture sous RLS des profils du prestataire (f1, f5, f9 ; pas la plateforme)');
SELECT is((SELECT count(*)::int FROM staff_profile WHERE operator_id IS NULL), 0,
  'la ligne de la personne de la plateforme reste invisible sous RLS');
SELECT is(has_function_privilege('cashless_app', 'staff_profile_get(uuid,uuid)', 'EXECUTE'), true,
  'cashless_app exécute staff_profile_get');
SELECT is((SELECT count(*)::int FROM staff_profile_get(pg_temp.id('3a1001'), pg_temp.id('3a01'))),
  1,
  'cashless_app : appel de la fonction du personnel');
SELECT is(pg_temp.code($$SELECT purge_expired_profiles(1)$$), '42501',
  'cashless_app : pas de purge');
SELECT is(pg_temp.code($$SELECT profile_staff_ok(pg_temp.id('3a1001'), pg_temp.id('3a01'))$$),
  '42501',
  'cashless_app : pas d''aide interne');

-- 6. Statistiques (sous RLS du prestataire A) -----------------------------------------------------
SELECT is((SELECT count(*)::int FROM event_audience_stats(pg_temp.id('3e01'))), 18, '18 lignes');
SELECT is((SELECT string_agg(DISTINCT age_band, ' ' ORDER BY age_band)
             FROM event_audience_stats(pg_temp.id('3e01'))),
  '18_24 25_34 35_44 45_54 55_PLUS UNDER_18', 'six tranches');
SELECT is((SELECT string_agg(age_band || '/' || sex, ' ' ORDER BY ordinality)
             FROM event_audience_stats(pg_temp.id('3e01')) WITH ORDINALITY LIMIT 1),
  'UNDER_18/FEMALE UNDER_18/MALE UNDER_18/UNDISCLOSED 18_24/FEMALE 18_24/MALE 18_24/UNDISCLOSED '
  '25_34/FEMALE 25_34/MALE 25_34/UNDISCLOSED 35_44/FEMALE 35_44/MALE 35_44/UNDISCLOSED '
  '45_54/FEMALE 45_54/MALE 45_54/UNDISCLOSED 55_PLUS/FEMALE 55_PLUS/MALE 55_PLUS/UNDISCLOSED',
  'ordre fixe');
SELECT is(pg_temp.cell(pg_temp.id('3e01'), '18_24', 'FEMALE'), '12/false',
  '12 femmes 18-24 : visible (un festivalier à deux portefeuilles compte une fois)');
SELECT is(pg_temp.cell(pg_temp.id('3e01'), '25_34', 'MALE'), 'NULL/true',
  '3 hommes 25-34 : masqué');
SELECT is(pg_temp.cell(pg_temp.id('3e01'), 'UNDER_18', 'UNDISCLOSED'), '5/false', '5 : visible');
SELECT is(pg_temp.cell(pg_temp.id('3e01'), '35_44', 'FEMALE'), 'NULL/true', '4 : masqué');
SELECT is(pg_temp.cell(pg_temp.id('3e01'), '45_54', 'MALE'), 'NULL/true',
  '45 ans le jour de l''événement : tranche 45-54 (1, masqué)');
SELECT is(pg_temp.cell(pg_temp.id('3e01'), '35_44', 'MALE'), 'NULL/true',
  'veille des 45 ans : tranche 35-44 (1, masqué)');
SELECT is(pg_temp.cell(pg_temp.id('3e01'), '55_PLUS', 'FEMALE'), '0/false',
  '0 : rendu 0, non masqué');
SELECT is((SELECT count(*)::int FROM event_audience_stats(pg_temp.id('3e01')) WHERE masked AND
  count IS NOT NULL),
  0, 'aucune case masquée ne porte de valeur');
SELECT is((SELECT count(*)::int FROM event_audience_stats(pg_temp.id('3e01')) WHERE NOT masked AND
  count IS NULL),
  0, 'aucune case visible sans valeur');
SELECT is((SELECT sum(count)::int FROM event_audience_stats(pg_temp.id('3e01'))), 17,
  'seules les cases visibles (12 + 5) sont rendues : aucune somme ne révèle les cases masquées');
SELECT is((SELECT count(*)::int FROM event_audience_stats(pg_temp.id('3e04'))), 0,
  'événement d''un autre prestataire : aucune ligne');
SELECT is((SELECT count(*)::int FROM event_audience_stats(pg_temp.id('3e0f'))), 0,
  'événement inconnu : aucune ligne');
SELECT is(pg_temp.cell(pg_temp.id('3e02'), '18_24', 'FEMALE'), 'NULL/true',
  'autre événement du prestataire : sa propre population (1, masqué)');
-- Date de référence : sans starts_at, la date du jour (la personne de 22 ans en 2026 reste 18-24).
SELECT is(pg_temp.cell(pg_temp.id('3e03'), '18_24', 'FEMALE'), 'NULL/true',
  'starts_at NULL : âge à la date du jour');
RESET ROLE;
SELECT set_config('app.operator_id', pg_temp.id('3a02')::text, true);
SET ROLE cashless_app;
SELECT is((SELECT count(*)::int FROM event_audience_stats(pg_temp.id('3e01'))), 0,
  'prestataire B : l''événement de A est invisible');
SELECT is((SELECT count(*)::int FROM event_audience_stats(pg_temp.id('3e04'))), 18,
  'prestataire B : son événement, 18 lignes');
RESET ROLE;
SELECT set_config('app.operator_id', '', true);

-- 7. Purge ----------------------------------------------------------------------------------------
SELECT is(profile_retention_days(pg_temp.id('3a01')), 30,
  'SN : retention_days du dernier profil (30)');
SELECT is(profile_retention_days(pg_temp.id('3a02')), 395, 'CI : sans retention_days, 395');
SELECT is(profile_retention_days(pg_temp.id('3a03')), 395, 'ML : retention_days 0 ignoré, 395');
SELECT is(profile_retention_days(NULL), 395, 'plateforme : 395');
-- 40 : A, 40 jours, photo + défi de changement de numéro + défi de connexion ; 41 : A, 10 jours ;
-- 42 : B, 400 jours ; 43 : B, 300 jours ; 44 : A, vieux mais portefeuille actif ; 45 : A, vieux
-- mais
-- jeton récent ; 46 : A, 100 jours ; 47 : A, déjà anonymisé ; 48 : C, 300 jours.
SELECT pg_temp.mkcust(i, pg_temp.id('3a01'), NULL, DATE '1990-01-01',
  'MALE') FROM generate_series(40, 41) i;
SELECT pg_temp.mkcust(i, pg_temp.id('3a02'), NULL, DATE '1990-01-01',
  'MALE') FROM generate_series(42, 43) i;
SELECT pg_temp.mkcust(44, pg_temp.id('3a01'), pg_temp.id('3d02'), DATE '1990-01-01', 'MALE');
SELECT pg_temp.mkcust(45, pg_temp.id('3a01'), NULL, DATE '1990-01-01', 'MALE');
SELECT pg_temp.mkcust(46, pg_temp.id('3a01'), pg_temp.id('3d02'), DATE '1990-01-01', 'MALE');
SELECT pg_temp.mkcust(47, pg_temp.id('3a01'), NULL, NULL, NULL);
INSERT INTO party (id, kind, operator_id, legal_name)
VALUES (pg_temp.id('3f0048'), 'CUSTOMER', pg_temp.id('3a03'), 'Festivalier C');
INSERT INTO customer_identity (customer_id, operator_id, phone)
VALUES (pg_temp.id('3f0048'), pg_temp.id('3a03'), '+221770000048');
INSERT INTO customer_profile (customer_id, operator_id, birth_date, sex)
VALUES (pg_temp.id('3f0048'), pg_temp.id('3a03'), DATE '1990-01-01', 'MALE');
UPDATE customer_profile SET last_activity_at = now() - interval '40 days'
 WHERE customer_id = pg_temp.id('3f0040');
UPDATE customer_profile SET last_activity_at = now() - interval '10 days'
 WHERE customer_id = pg_temp.id('3f0041');
UPDATE customer_profile SET last_activity_at = now() - interval '400 days'
 WHERE customer_id = pg_temp.id('3f0042');
UPDATE customer_profile SET last_activity_at = now() - interval '300 days'
 WHERE customer_id IN (pg_temp.id('3f0043'), pg_temp.id('3f0048'));
UPDATE customer_profile SET last_activity_at = now() - interval '100 days'
 WHERE customer_id IN (pg_temp.id('3f0044'), pg_temp.id('3f0045'), pg_temp.id('3f0046'));
UPDATE wallet SET last_activity_at = now() - interval '5 days'
 WHERE customer_id = pg_temp.id('3f0044');
UPDATE wallet SET last_activity_at = now() - interval '100 days'
 WHERE customer_id = pg_temp.id('3f0046');
INSERT INTO customer_refresh_token (operator_id, customer_id, family_id, token_hash, expires_at)
VALUES (pg_temp.id('3a01'), pg_temp.id('3f0045'), gen_random_uuid(), sha256('t45'),
        now() + interval '30 days');
UPDATE customer_profile SET anonymized_at = TIMESTAMPTZ '2026-01-01 00:00:00+00',
       last_activity_at = now() - interval '200 days' WHERE customer_id = pg_temp.id('3f0047');
INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
VALUES ('CUSTOMER', pg_temp.id('3f0040'), pg_temp.id('3a01'), 'image/png', '\x01', 'k1'),
       ('CUSTOMER', pg_temp.id('3f0041'), pg_temp.id('3a01'), 'image/png', '\x01', 'k1');
INSERT INTO otp_challenge (operator_id, phone, channel, code_hash, client_ref, expires_at, purpose,
                           subject_id)
VALUES (pg_temp.id('3a01'), '+221770000040', 'AUTO', sha256('o1'), 'r', now() + interval '5 min',
        'PHONE_CHANGE', pg_temp.id('3f0040')),
       (pg_temp.id('3a01'), '+221770000041', 'AUTO', sha256('o2'), 'r', now() + interval '5 min',
        'PHONE_CHANGE', pg_temp.id('3f0041')),
       (pg_temp.id('3a01'), '+221770000040', 'AUTO', sha256('o3'), 'r', now() + interval '5 min',
        'LOGIN', NULL);
-- Personnel : f6 (A, 40 jours, photo, défi), f7 (plateforme, 400 jours), f8 (A, 10 jours, photo).
INSERT INTO staff_profile (user_id, operator_id, birth_date, sex, city) VALUES
 (pg_temp.id('3a1006'), pg_temp.id('3a01'), DATE '1990-01-01', 'MALE', 'Dakar'),
 (pg_temp.id('3a1007'), NULL, DATE '1990-01-01', 'MALE', 'Abidjan'),
 (pg_temp.id('3a1008'), pg_temp.id('3a01'), DATE '1990-01-01', 'MALE', 'Thiès');
UPDATE staff_profile SET last_activity_at = now() - interval '40 days'
 WHERE user_id = pg_temp.id('3a1006');
UPDATE staff_profile SET last_activity_at = now() - interval '400 days'
 WHERE user_id = pg_temp.id('3a1007');
UPDATE staff_profile SET last_activity_at = now() - interval '10 days'
 WHERE user_id = pg_temp.id('3a1008');
INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid) VALUES
 ('APP_USER', pg_temp.id('3a1006'), pg_temp.id('3a01'), 'image/png', '\x01', 'k1'),
 ('APP_USER', pg_temp.id('3a1008'), pg_temp.id('3a01'), 'image/png', '\x01', 'k1');
INSERT INTO staff_phone_challenge (operator_id, user_id, phone, channel, code_hash,
  expires_at) VALUES
 (pg_temp.id('3a01'), pg_temp.id('3a1006'), '+221772000066', 'AUTO', sha256('s1'),
  now() + interval '5 min'),
 (pg_temp.id('3a01'), pg_temp.id('3a1008'), '+221772000088', 'AUTO', sha256('s2'),
  now() + interval '5 min');

SELECT is(pg_temp.code($$SELECT purge_expired_profiles(0)$$), 'CL001',
  'taille de lot 0 refusée (CL001)');
-- Sous cashless_maint, sans app.operator_id, RLS forcée : la fonction traverse la RLS
-- (propriétaire).
SELECT is(has_table_privilege('cashless_maint', 'customer_profile', 'SELECT'), false,
  'cashless_maint n''a aucun droit de table sur les profils');
SELECT set_config('app.operator_id', pg_temp.id('3a0f')::text, true);
SET ROLE cashless_maint;
SELECT is(current_setting('app.operator_id'), pg_temp.id('3a0f')::text,
  'cashless_maint : session liée à un prestataire qui n''a aucun profil (RLS forcée)');
SELECT set_config('k.n', purge_expired_profiles(2)::text, true);
RESET ROLE;
SELECT is(current_setting('k.n')::int, 2,
  'lot de 2 sous cashless_maint : 2 profils traités, de deux prestataires, à travers la RLS
  forcée');
SELECT is((SELECT count(*)::int FROM customer_profile WHERE customer_id IN
            (pg_temp.id('3f0042'), pg_temp.id('3f0046')) AND anonymized_at IS NOT NULL
            AND birth_date IS NULL AND sex IS NULL AND city IS NULL AND district IS NULL), 2,
  'les plus anciens échus (B à 400 jours, A à 100 jours) sont anonymisés');
SELECT is((SELECT anonymized_at IS NULL FROM customer_profile WHERE customer_id =
  pg_temp.id('3f0040')),
  true, 'le lot est borné : le 3e échu attend');
SET ROLE cashless_maint;
SELECT set_config('k.n', purge_expired_profiles(500)::text, true);
RESET ROLE;
SELECT is(current_setting('k.n')::int, 3,
  'second passage : 3 profils (festivalier 40, personnel f6 et f7)');
SELECT is((SELECT anonymized_at IS NOT NULL AND birth_date IS NULL AND city IS NULL
             FROM customer_profile WHERE customer_id = pg_temp.id('3f0040')), true,
  'festivalier échu (40 jours, échéance A à 30) : anonymisé');
SELECT is((SELECT count(*)::int FROM profile_photo WHERE owner_id IN
            (pg_temp.id('3f0040'), pg_temp.id('3a1006'))), 0,
  'photos des profils purgés supprimées');
SELECT is((SELECT count(*)::int FROM profile_photo WHERE owner_id IN
            (pg_temp.id('3f0041'), pg_temp.id('3a1008'))), 2,
  'photos des profils récents intactes');
SELECT is((SELECT string_agg(purpose, ' ' ORDER BY purpose) FROM otp_challenge
            WHERE phone IN ('+221770000040', '+221770000041')), 'LOGIN PHONE_CHANGE',
  'défi PHONE_CHANGE du purgé supprimé ; celui du récent et le défi de connexion restent');
SELECT is((SELECT count(*)::int FROM staff_phone_challenge WHERE user_id = pg_temp.id('3a1006')), 0,
  'défis du numéro du personnel purgé supprimés');
SELECT is((SELECT count(*)::int FROM staff_phone_challenge WHERE user_id = pg_temp.id('3a1008')), 1,
  'défis du personnel récent intacts');
SELECT is((SELECT count(*)::int FROM staff_profile WHERE user_id IN
            (pg_temp.id('3a1006'), pg_temp.id('3a1007')) AND anonymized_at IS NOT NULL
            AND birth_date IS NULL AND city IS NULL), 2,
  'personnel et plateforme échus : anonymisés (plateforme : défaut 395)');
SELECT is((SELECT anonymized_at IS NULL AND city = 'Thiès' FROM staff_profile
            WHERE user_id = pg_temp.id('3a1008')), true, 'personnel récent intact');
SELECT is((SELECT count(*)::int FROM customer_profile WHERE customer_id IN
            (pg_temp.id('3f0041'), pg_temp.id('3f0043'), pg_temp.id('3f0044'), pg_temp.id('3f0045'),
             pg_temp.id('3f0048')) AND anonymized_at IS NULL AND birth_date IS NOT NULL), 5,
  'récents intacts : 10 jours, B à 300 jours (défaut 395), portefeuille actif, jeton récent, C à
  300');
SELECT is((SELECT anonymized_at FROM customer_profile WHERE customer_id = pg_temp.id('3f0047')),
  TIMESTAMPTZ '2026-01-01 00:00:00+00', 'profil déjà anonymisé : date inchangée');
SELECT is((SELECT count(*)::int FROM customer_profile WHERE customer_id = pg_temp.id('3f0001')
            AND anonymized_at IS NULL AND birth_date IS NOT NULL), 1,
  'profil de statistiques intact');
SET ROLE cashless_maint;
SELECT set_config('k.n', purge_expired_profiles(500)::text, true);
RESET ROLE;
SELECT is(current_setting('k.n')::int, 0, 'rejoué : rien à purger');

-- 7. Numéro du compte festivalier : écrit par la fonction seule (WP07, cycle 2) ---------------------
SELECT pg_temp.mkcust(90, pg_temp.id('3a01'), NULL, NULL, NULL);
SELECT pg_temp.mkcust(91, pg_temp.id('3a01'), NULL, NULL, NULL);
SELECT is(pg_temp.fn_grantees('customer_phone_apply'), 'cashless_app',
  'customer_phone_apply : cashless_app seul (ni PUBLIC, ni autre rôle)');
SELECT is(has_table_privilege('cashless_app', 'customer_identity', 'UPDATE'), false,
  'cashless_app : aucun UPDATE sur customer_identity (le numéro passe par la fonction)');
SELECT is((SELECT p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp']
             FROM pg_proc p WHERE p.proname = 'customer_phone_apply'), true,
  'customer_phone_apply : DEFINER, chemin de recherche figé');
SET ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('3a01')::text, true);
SELECT is(pg_temp.code($$UPDATE customer_identity SET phone = '+221779999999'$$), '42501',
  'cashless_app : UPDATE direct refusé');
SELECT is(pg_temp.code($$SELECT customer_phone_apply(pg_temp.id('3a01'), pg_temp.id('3f0090'),
  '+221778880090')$$), NULL, 'cashless_app : la fonction change le numéro');
SELECT is((SELECT phone FROM customer_identity WHERE customer_id = pg_temp.id('3f0090')),
  '+221778880090', 'numéro posé');
SELECT is(pg_temp.code($$SELECT customer_phone_apply(pg_temp.id('3a01'), pg_temp.id('3f0091'),
  '+221778880090')$$), 'CL084', 'numéro d''un autre compte du prestataire : CL084');
SELECT is(pg_temp.code($$SELECT customer_phone_apply(pg_temp.id('3a02'), pg_temp.id('3f0091'),
  '+221778880091')$$), 'CL085', 'compte d''un autre prestataire : CL085, rien d''écrit');
RESET ROLE;
SELECT is((SELECT phone FROM customer_identity WHERE customer_id = pg_temp.id('3f0091')),
  '+221770000091', 'compte 91 inchangé');

SELECT * FROM finish();
ROLLBACK;
