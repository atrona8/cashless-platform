-- Droits du personnel, mission E, lot WP02 (migration 0128, post-roles.sql § 26) — pgTAP, écrit à
-- la main.
-- Réactivation, dernier OPERATOR_ADMIN (CL086), CASHIER et SUPERVISOR du même événement (CL089),
-- événement CLOSED
-- (CL092), fin des rôles à la clôture, party.parent_id, user_scope_check, retrait des rôles hors
-- règle.
-- Lancer : pg_prove -d <base> tests/tests_staff_rights.sql (migrations, roles.sql et post-roles.sql
-- rejoués).
-- A FAIRE RELIRE PAR UNE PERSONNE : fonctions DEFINER sur les droits.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT md5('wp02/' || p)::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.sc(p_caller text, p_target text) RETURNS text LANGUAGE sql AS
  $$ SELECT user_scope_check(pg_temp.id(p_caller), pg_temp.id(p_target)) $$;
CREATE FUNCTION pg_temp.close_event(p uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('app.event_status_change', 'on', true);
  UPDATE event SET status = 'CLOSED' WHERE id = p;
  PERFORM set_config('app.event_status_change', '', true);
END $$;

-- Fixture : prestataires A et B ; organisateurs O1 et O2 (A) ; événements E1, E2, E3 ; commerçants
-- M1 et M2 (parent O1).
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('a1'), 'OPERATOR', 'Prestataire A', 'SN'), (pg_temp.id('a2'), 'OPERATOR',
   'Prestataire B', 'CI');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('b1'), 'ORGANIZER', pg_temp.id('a1'), 'Organisateur 1'),
 (pg_temp.id('b2'), 'ORGANIZER', pg_temp.id('a1'), 'Organisateur 2');
INSERT INTO party (id, kind, operator_id, parent_id, legal_name) VALUES
 (pg_temp.id('c1'), 'MERCHANT', pg_temp.id('a1'), pg_temp.id('b1'), 'Commerçant 1'),
 (pg_temp.id('c2'), 'MERCHANT', pg_temp.id('a1'), pg_temp.id('b1'), 'Commerçant 2');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('d1'), 'SN', 128001, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
  funds_holder)
SELECT pg_temp.id(e), pg_temp.id('a1'), pg_temp.id(o), 'Événement ' || e, 'XOF', 'Africa/Dakar',
  pg_temp.id('d1'),
       'ORGANIZER'
  FROM (VALUES ('e1', 'b1'), ('e2', 'b2'), ('e3', 'b1')) v(e, o);
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name, created_by)
SELECT pg_temp.id(u), CASE WHEN o IS NULL THEN NULL ELSE pg_temp.id(o) END, 'https://idp.test',
  's128' || u,
       u || '@test', 'Personne ' || u, NULL
  FROM (VALUES ('pa', NULL), ('oa1', 'a1'), ('oa2', 'a1'), ('ob', 'a2'), ('og1', 'a1'), ('og2',
    'a1'),
               ('sup', 'a1'), ('cas', 'a1'), ('cas2', 'a1'), ('ma', 'a1'), ('ma2', 'a1'),
               ('s3', 'a1'), ('c3', 'a1')) v(u, o);
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name) VALUES
 (pg_temp.id('xb'), pg_temp.id('a2'), 'https://idp.test', 's128xb', 'xb@test', 'Personne xb');
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('xb');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name, created_by) VALUES
 (pg_temp.id('nobody'), pg_temp.id('a1'), 'https://idp.test', 's128nobody', 'n@test', 'Personne n',
  pg_temp.id('oa1'));
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('pa'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
 (pg_temp.id('oa1'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('oa2'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a1'), NULL),
 (pg_temp.id('ob'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('a2'), NULL),
 (pg_temp.id('og1'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('b1'), NULL),
 (pg_temp.id('og2'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('b2'), NULL),
 (pg_temp.id('sup'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('og1')),
 (pg_temp.id('cas'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og1')),
 (pg_temp.id('cas2'), 'CASHIER', 'EVENT', pg_temp.id('e2'), pg_temp.id('og2')),
 (pg_temp.id('ma'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('c1'), pg_temp.id('og1')),
 (pg_temp.id('ma2'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('c1'), pg_temp.id('ma')),
 (pg_temp.id('s3'), 'SUPERVISOR', 'EVENT', pg_temp.id('e3'), pg_temp.id('og1')),
 (pg_temp.id('c3'), 'CASHIER', 'EVENT', pg_temp.id('e3'), pg_temp.id('og1'));

-- 1. Droits ---------------------------------------------------------------------------------------
-- ---------------------
SELECT ok(has_function_privilege('cashless_app', 'user_scope_check(uuid, uuid)', 'EXECUTE')
      AND has_function_privilege('cashless_app', 'user_reactivate(uuid, uuid)', 'EXECUTE'),
  'user_scope_check et user_reactivate : EXECUTE à cashless_app');
SELECT is((SELECT count(*)::int FROM pg_proc p
            WHERE p.proname IN ('user_scope_check', 'user_reactivate', 'active_operator_admins',
                                'retire_out_of_rule_roles', 'fill_merchant_parents')
              AND has_function_privilege('public', p.oid, 'EXECUTE')), 0, 'rien à PUBLIC');
SELECT is((SELECT count(*)::int FROM pg_proc p
            WHERE p.proname IN ('active_operator_admins', 'retire_out_of_rule_roles',
              'fill_merchant_parents')
              AND has_function_privilege('cashless_app', p.oid, 'EXECUTE')), 0,
  'fonctions d''appui et de migration : EXECUTE à personne d''autre');

-- 2. user_scope_check : table de interfaces.md §2 (session du prestataire A)
SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true);
-- ------------------------------------------------------------------
SELECT is(pg_temp.sc('oa1', 'oa2'), 'MANAGES', 'OPERATOR_ADMIN gère un autre OPERATOR_ADMIN');
SELECT is(pg_temp.sc('oa1', 'oa1'), 'READS', 'jamais MANAGES pour soi-même (invariant 4)');
SELECT is(pg_temp.sc('oa1', 'og1'), 'MANAGES', 'OPERATOR_ADMIN gère ORGANIZER_ADMIN');
SELECT is(pg_temp.sc('oa1', 'sup'), 'READS', 'OPERATOR_ADMIN lit SUPERVISOR (perd la gestion)');
SELECT is(pg_temp.sc('oa1', 'cas'), 'READS', 'OPERATOR_ADMIN lit CASHIER');
SELECT is(pg_temp.sc('oa1', 'ma'), 'READS', 'OPERATOR_ADMIN lit MERCHANT_ADMIN');
SELECT is(pg_temp.sc('oa1', 'nobody'), 'READS', 'personne sans rôle créée par l''appelant : lue');
SELECT is(pg_temp.sc('oa1', 'ob'), 'NONE', 'autre prestataire : hors périmètre');
SELECT is(pg_temp.sc('oa1', 'pa'), 'NONE', 'PLATFORM_ADMIN : invisible pour OPERATOR_ADMIN');
SELECT is(pg_temp.sc('pa', 'oa1'), 'NONE',
  'session de prestataire : un PLATFORM_ADMIN n''y agit pas');
SELECT set_config('app.operator_id', '', true);
SELECT is(pg_temp.sc('pa', 'oa1'), 'MANAGES', 'PLATFORM_ADMIN gère OPERATOR_ADMIN');
SELECT is(pg_temp.sc('pa', 'og1'), 'READS', 'PLATFORM_ADMIN lit ORGANIZER_ADMIN');
SELECT is(pg_temp.sc('oa1', 'oa2'), 'NONE',
  'session sans prestataire : appelant de prestataire refusé');
SELECT set_config('app.operator_id', pg_temp.id('a2')::text, true);
SELECT is(pg_temp.sc('oa1', 'oa2'), 'NONE',
  'session de B : appelant et cible de A, hors périmètre');
SELECT is(pg_temp.sc('oa1', 'ob'), 'NONE', 'session de B : appelant de A refusé');
SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true);
SELECT is(pg_temp.sc('og1', 'sup'), 'MANAGES', 'ORGANIZER_ADMIN gère SUPERVISOR de son événement');
SELECT is(pg_temp.sc('og1', 'cas'), 'MANAGES', 'ORGANIZER_ADMIN gère CASHIER de son événement');
SELECT is(pg_temp.sc('og1', 'cas2'), 'NONE',
  'CASHIER d''un événement d''un autre organisateur : hors périmètre');
SELECT is(pg_temp.sc('og1', 'ma'), 'MANAGES',
  'ORGANIZER_ADMIN gère MERCHANT_ADMIN de son commerçant');
SELECT is(pg_temp.sc('og1', 'og1'), 'READS', 'ORGANIZER_ADMIN : soi-même en lecture');
SELECT is(pg_temp.sc('og1', 'og2'), 'NONE', 'autre organisateur : hors périmètre');
SELECT is(pg_temp.sc('og1', 'oa1'), 'NONE', 'ORGANIZER_ADMIN ne voit pas OPERATOR_ADMIN');
SELECT is(pg_temp.sc('ma', 'ma2'), 'MANAGES',
  'MERCHANT_ADMIN gère un autre MERCHANT_ADMIN de son commerçant');
SELECT is(pg_temp.sc('ma', 'cas'), 'NONE', 'MERCHANT_ADMIN ne voit pas un CASHIER');
SELECT is(pg_temp.sc('sup', 'cas'), 'NONE',
  'SUPERVISOR : aucune gestion (débloquer seulement, par l''API)');
SELECT is(pg_temp.sc('cas', 'sup'), 'NONE', 'CASHIER : aucune portée');
SELECT is(pg_temp.sc('oa1', 'nobody-inconnu'), 'NONE', 'cible inconnue : NONE');
SELECT is(user_scope_check(pg_temp.id('oa1'), gen_random_uuid()), 'NONE',
  'cible inconnue (uuid) : NONE');
SELECT is(user_scope_check(NULL, pg_temp.id('oa1')), 'NONE', 'appelant absent : NONE');
SELECT is(user_scope_check(gen_random_uuid(), pg_temp.id('oa1')), 'NONE',
  'appelant inconnu : NONE');
SELECT is(pg_temp.sc('oa1', 'oa2'), pg_temp.sc('oa1', 'oa2'), 'résultat stable');

-- 3. CL089 et CL092
-- -----------------------------------------------------------------------------------------------
SELECT is(pg_temp.code($$INSERT INTO role_assignment (user_id, role, scope_type, scope_id,
  granted_by)
  VALUES (pg_temp.id('sup'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og1'))$$), 'CL089',
  'SUPERVISOR qui reçoit CASHIER du même événement : CL089');
SELECT is(pg_temp.code($$INSERT INTO role_assignment (user_id, role, scope_type, scope_id,
  granted_by)
  VALUES (pg_temp.id('cas'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('og1'))$$),
    'CL089',
  'CASHIER qui reçoit SUPERVISOR du même événement : CL089');
SELECT is(pg_temp.code($$INSERT INTO role_assignment (user_id, role, scope_type, scope_id,
  granted_by)
  VALUES (pg_temp.id('cas'), 'SUPERVISOR', 'EVENT', pg_temp.id('e2'), pg_temp.id('og2'))$$), NULL,
  'CASHIER d''un événement, SUPERVISOR d''un autre : accepté');

-- 4. Fin des rôles à CLOSED (et CL092 ensuite)
-- --------------------------------------------------------------------
SELECT pg_temp.close_event(pg_temp.id('e3'));
SELECT is((SELECT count(*)::int FROM role_assignment WHERE scope_id = pg_temp.id('e3') AND
  revoked_at IS NULL), 0,
  'clôture : SUPERVISOR et CASHIER de l''événement retirés');
SELECT is((SELECT count(*)::int FROM role_assignment WHERE scope_id = pg_temp.id('e3')
              AND revoked_by = user_id AND revoked_at IS NOT NULL), 2,
                'revoked_by = la personne elle-même');
SELECT is((SELECT count(*)::int FROM audit_log WHERE action = 'ROLE_REVOKED' AND origin =
  'EVENT_CLOSED'
              AND actor_id IS NULL AND after ->> 'reason' = 'EVENT_CLOSED'), 2,
                'une ligne d''audit par retrait');
SELECT is((SELECT count(*)::int FROM role_assignment WHERE scope_id = pg_temp.id('e1') AND
  revoked_at IS NULL), 2,
  'autre événement : rôles intacts');
SELECT is((SELECT count(*)::int FROM role_assignment WHERE user_id = pg_temp.id('og1') AND
  revoked_at IS NULL), 1,
  'ORGANIZER_ADMIN : attribution intacte');
SELECT is(pg_temp.code($$INSERT INTO role_assignment (user_id, role, scope_type, scope_id,
  granted_by)
  VALUES (pg_temp.id('sup'), 'SUPERVISOR', 'EVENT', pg_temp.id('e3'), pg_temp.id('og1'))$$),
    'CL092',
  'SUPERVISOR sur événement CLOSED : CL092');
SELECT is(pg_temp.code($$INSERT INTO role_assignment (user_id, role, scope_type, scope_id,
  granted_by)
  VALUES (pg_temp.id('cas'), 'CASHIER', 'EVENT', pg_temp.id('e3'), pg_temp.id('og1'))$$), 'CL092',
  'CASHIER sur événement CLOSED : CL092');
SELECT is(pg_temp.code($$INSERT INTO role_assignment (user_id, role, scope_type, scope_id,
  granted_by)
  VALUES (pg_temp.id('nobody'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('c2'),
    pg_temp.id('og1'))$$), NULL,
  'rôle non lié à l''événement : accepté');

-- 5. CL086 : dernier OPERATOR_ADMIN actif
-- -------------------------------------------------------------------------
SELECT is(pg_temp.code($$UPDATE role_assignment SET revoked_at = now(), revoked_by =
  pg_temp.id('oa1')
  WHERE user_id = pg_temp.id('ob') AND role = 'OPERATOR_ADMIN'$$), 'CL086',
    'retrait du dernier OPERATOR_ADMIN : CL086');
SELECT is(pg_temp.code($$UPDATE app_user SET status = 'DISABLED', disabled_at = now()
  WHERE id = pg_temp.id('ob')$$), 'CL086', 'désactivation du dernier OPERATOR_ADMIN : CL086');
SELECT is(pg_temp.code($$UPDATE app_user SET status = 'DISABLED', disabled_at = now()
  WHERE id = pg_temp.id('oa2')$$), NULL, 'désactivation de l''un des deux : acceptée');
SELECT is(pg_temp.code($$UPDATE role_assignment SET revoked_at = now(), revoked_by =
  pg_temp.id('oa1')
  WHERE user_id = pg_temp.id('oa1') AND role = 'OPERATOR_ADMIN'$$), 'CL086',
  'oa2 désactivé : oa1 est le dernier actif, retrait refusé');
SELECT is(pg_temp.code($$UPDATE app_user SET status = 'DISABLED', disabled_at = now()
  WHERE id = pg_temp.id('oa1')$$), 'CL086', 'désactivation du dernier actif : CL086');

-- 6. Réactivation ---------------------------------------------------------------------------------
-- -----------------
-- Contournement : sous cashless_app, ni l'UPDATE direct ni set_config ne réactivent.
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$UPDATE app_user SET status = 'ACTIVE', disabled_at = NULL
  WHERE id = pg_temp.id('oa2')$$), 'CL001',
    'cashless_app : UPDATE direct DISABLED -> ACTIVE : CL001');
SELECT set_config('app.reactivating', pg_temp.id('oa2')::text, true);
SELECT is(pg_temp.code($$UPDATE app_user SET status = 'ACTIVE', disabled_at = NULL
  WHERE id = pg_temp.id('oa2')$$), 'CL001',
  'cashless_app : set_config(app.reactivating) puis UPDATE : CL001');
RESET ROLE;
SELECT is((SELECT status FROM app_user WHERE id = pg_temp.id('oa2')), 'DISABLED',
  'oa2 : toujours DISABLED');
SELECT set_config('app.reactivating', '', true);
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa2'), pg_temp.id('oa2'))$$), 'CL001',
  'soi-même : CL001');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa2'), pg_temp.id('og1'))$$), 'CL001',
  'acteur qui ne gère pas la cible : CL001');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa2'), pg_temp.id('ob'))$$), 'CL001',
  'OPERATOR_ADMIN d''un autre prestataire : CL001');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa1'), pg_temp.id('oa2'))$$), 'CL001',
  'cible déjà ACTIVE : CL001');
-- Cible d'un autre prestataire : même refus que pour une cible inconnue (session de A).
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('xb'), pg_temp.id('ob'))$$), 'CL001',
  'session de A, cible et acteur de B : CL001');
SELECT is(pg_temp.msg($$SELECT user_reactivate(pg_temp.id('xb'), pg_temp.id('ob'))$$),
  pg_temp.msg($$SELECT user_reactivate(gen_random_uuid(), pg_temp.id('oa1'))$$),
  'même message que pour une cible inconnue (sans oracle)');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('xb'), pg_temp.id('oa1'))$$), 'CL001',
  'session de A, cible de B, acteur de A : CL001');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa2'), NULL)$$), 'CL001',
  'acteur absent : CL001');
SELECT is(pg_temp.code($$SELECT user_reactivate(gen_random_uuid(), pg_temp.id('oa1'))$$), 'CL001',
  'cible inconnue : CL001');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('oa2'), pg_temp.id('oa1'))$$), NULL,
  'OPERATOR_ADMIN du prestataire : accepté');
RESET ROLE;
SELECT is((SELECT status FROM app_user WHERE id = pg_temp.id('xb')), 'DISABLED',
  'xb (B) : intacte');
SELECT set_config('app.operator_id', pg_temp.id('a2')::text, true);
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('xb'), pg_temp.id('ob'))$$), NULL,
  'session de B : OPERATOR_ADMIN de B réactive xb');
RESET ROLE;
SELECT set_config('app.operator_id', pg_temp.id('a1')::text, true);
SELECT is((SELECT status || coalesce(disabled_at::text, '-') FROM app_user WHERE id =
  pg_temp.id('oa2')), 'ACTIVE-',
  'oa2 : ACTIVE, disabled_at vidé');
-- Un rôle retiré n'est pas rendu ; la variable est remise à zéro.
UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('og1')
 WHERE user_id = pg_temp.id('cas2');
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('cas2');
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('cas2'), pg_temp.id('og2'))$$), 'CL001',
  'personne sans rôle actif : un ORGANIZER_ADMIN ne la gère pas');
SELECT is(pg_temp.code($$SELECT user_reactivate(pg_temp.id('cas2'), pg_temp.id('oa1'))$$), NULL,
  'OPERATOR_ADMIN du prestataire : accepté');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM role_assignment WHERE user_id = pg_temp.id('cas2') AND
  revoked_at IS NULL
              AND role = 'CASHIER'), 0, 'réactivation : le rôle retiré n''est pas rendu');
SELECT is(pg_temp.code($$UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id =
  pg_temp.id('cas2')$$),
  NULL, 'cas2 : redésactivé');
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$UPDATE app_user SET status = 'ACTIVE', disabled_at = NULL WHERE id =
  pg_temp.id('cas2')$$),
  'CL001', 'après une réactivation, l''UPDATE direct reste refusé');
RESET ROLE;

-- 7. party.parent_id (fill_merchant_parents)
-- ------------------------------------------------------------------------
-- Données héritées : des commerçants SANS organisateur parent, que `fill_merchant_parents()` (0128) a pour
-- objet de traiter. Depuis 0131 le CHECK `party_merchant_has_parent` les interdit : il est retiré le temps de
-- cette section (la transaction de la suite est annulée à la fin, rien n'est conservé ; la présence de la
-- contrainte est prouvée par `tests_platform_reactivate.sql`).
ALTER TABLE party DROP CONSTRAINT party_merchant_has_parent;
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('f0'), 'MERCHANT', pg_temp.id('a1'), 'Sans organisateur'),
 (pg_temp.id('f1'), 'MERCHANT', pg_temp.id('a1'), 'Un organisateur'),
 (pg_temp.id('f2'), 'MERCHANT', pg_temp.id('a1'), 'Deux organisateurs');
INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
  VALUES
 (pg_temp.id('f101'), pg_temp.id('a1'), pg_temp.id('e1'), pg_temp.id('f1'), 'INTERNAL',
   pg_temp.id('b1')),
 (pg_temp.id('f102'), pg_temp.id('a1'), pg_temp.id('e1'), pg_temp.id('f2'), 'INTERNAL',
   pg_temp.id('b1')),
 (pg_temp.id('f103'), pg_temp.id('a1'), pg_temp.id('e2'), pg_temp.id('f2'), 'INTERNAL',
   pg_temp.id('b2'));
SELECT is(pg_temp.code('SELECT fill_merchant_parents()'), 'P0001',
  'commerçant sans ou avec deux organisateurs : P0001');
SELECT ok(pg_temp.msg('SELECT fill_merchant_parents()') LIKE '%Sans organisateur%'
      AND pg_temp.msg('SELECT fill_merchant_parents()') LIKE '%Deux organisateurs%'
      AND pg_temp.msg('SELECT fill_merchant_parents()') NOT LIKE '%Un organisateur%',
  'le message nomme les commerçants en défaut, seulement eux');
SELECT is((SELECT parent_id FROM party WHERE id = pg_temp.id('f1')), NULL,
  'échec : rien n''est rempli');
DELETE FROM merchant_participation WHERE id IN (pg_temp.id('f103'));
DELETE FROM party WHERE id = pg_temp.id('f0');
SELECT is(fill_merchant_parents(), 2, 'sans défaut : deux commerçants remplis');
SELECT is((SELECT parent_id FROM party WHERE id = pg_temp.id('f1')), pg_temp.id('b1'),
  'parent_id = l''organisateur');
SELECT is(fill_merchant_parents(), 0, 'rejouable : plus rien à remplir');
SELECT ok(EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'party' AND indexname =
  'party_parent_idx'),
  'index party (parent_id)');

-- 8. vendor_admin_allowed
-- -----------------------------------------------------------------------------------------
SELECT is(vendor_admin_allowed(pg_temp.id('a1'), pg_temp.id('c1'), pg_temp.id('oa1')), false,
  'OPERATOR_ADMIN : plus de gestion des vendeurs');
SELECT is(vendor_admin_allowed(pg_temp.id('a1'), pg_temp.id('c1'), pg_temp.id('ma')), true,
  'MERCHANT_ADMIN du commerçant');
SELECT is(vendor_admin_allowed(pg_temp.id('a1'), pg_temp.id('c2'), pg_temp.id('ma')), false,
  'MERCHANT_ADMIN d''un autre');
SELECT is(vendor_admin_allowed(pg_temp.id('a1'), pg_temp.id('c1'), pg_temp.id('og1')), true,
  'ORGANIZER_ADMIN du parent, commerçant interne');
SELECT is(vendor_admin_allowed(pg_temp.id('a1'), pg_temp.id('c1'), pg_temp.id('og2')), false,
  'ORGANIZER_ADMIN d''un autre organisateur');
INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
  VALUES
 (pg_temp.id('f104'), pg_temp.id('a1'), pg_temp.id('e1'), pg_temp.id('c2'), 'EXTERNAL',
   pg_temp.id('c2'));
SELECT is(vendor_admin_allowed(pg_temp.id('a1'), pg_temp.id('c2'), pg_temp.id('og1')), false,
  'commerçant externe (participation EXTERNAL) : ORGANIZER_ADMIN refusé');
SELECT is(vendor_admin_allowed(pg_temp.id('a1'), NULL, pg_temp.id('og1')), false,
  'commerçant absent : refusé');

-- 9. retire_out_of_rule_roles
-- ---------------------------------------------------------------------------------------
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id('a1'), 'https://idp.test', 's128' || u, u || '@test', 'Personne '
  || u
  FROM (VALUES ('rs'), ('rc'), ('rn'), ('ro'), ('rm'), ('rm2')) v(u);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('rs'), 'SUPERVISOR', 'EVENT', pg_temp.id('e1'), pg_temp.id('oa1')),
 (pg_temp.id('rc'), 'CASHIER', 'EVENT', pg_temp.id('e1'), pg_temp.id('og1')),
 (pg_temp.id('rn'), 'CASHIER', 'EVENT', pg_temp.id('e1'), NULL),
 (pg_temp.id('ro'), 'SUPERVISOR', 'ORGANIZER', pg_temp.id('b1'), pg_temp.id('og1')),
 (pg_temp.id('rm'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('c1'), pg_temp.id('oa1')),
 (pg_temp.id('rm2'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('c1'), pg_temp.id('og1'));
CREATE TEMP TABLE before_audit AS SELECT count(*) AS n FROM audit_log WHERE origin =
  'MIGRATION_0128';
CREATE TEMP TABLE keep AS SELECT id FROM role_assignment WHERE revoked_at IS NULL
  AND user_id NOT IN (pg_temp.id('rs'), pg_temp.id('ro'), pg_temp.id('rm'));
SELECT is(retire_out_of_rule_roles(), 3, 'trois rôles hors règle retirés (auteur OPERATOR_ADMIN, '
  'portée ORGANIZER)');
SELECT is((SELECT count(*)::int FROM role_assignment WHERE user_id IN (pg_temp.id('rs'),
  pg_temp.id('ro'), pg_temp.id('rm'))
              AND revoked_at IS NOT NULL AND revoked_by = user_id), 3,
                'retirés, revoked_by = la personne');
SELECT is((SELECT count(*)::int FROM role_assignment r JOIN keep k ON k.id = r.id WHERE
  r.revoked_at IS NULL),
  (SELECT count(*)::int FROM keep), 'SC-002 : toute attribution conforme intacte');
SELECT is((SELECT count(*)::int FROM audit_log WHERE origin = 'MIGRATION_0128' AND action =
  'ROLE_REVOKED'
              AND actor_id IS NULL AND after ->> 'reason' = 'MIGRATION_0128_HORS_REGLE') - (SELECT
                n FROM before_audit)::int,
  3, 'nombre retiré = nombre de lignes d''audit');
SELECT is(retire_out_of_rule_roles(), 0, 'rejouable : plus rien à retirer');
SELECT is((SELECT count(*)::int FROM verify_audit_chain(pg_temp.id('a1'))), 0,
  'chaîne d''audit du prestataire intacte');

SELECT * FROM finish();
ROLLBACK;
