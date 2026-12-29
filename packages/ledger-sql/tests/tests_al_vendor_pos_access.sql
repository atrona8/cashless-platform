-- Habilitation des vendeurs par point de vente (mission AL, WP10, migration 0155 ; FR-013, FR-014,
-- ADR-277), pgTAP, écrit à la main. Lancer depuis packages/ledger-sql, base créée par les
-- migrations, roles.sql et post-roles.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.ph() RETURNS text LANGUAGE sql IMMUTABLE AS
  $$ SELECT '$argon2id$v=19$m=19456,t=2,p=1$c2VsMDE1NQ$dkI'::text $$;
CREATE FUNCTION pg_temp.st(q text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN EXECUTE q; RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;

-- Données (propriétaire) --------------------------------------------------------------------------
-- A : commerçant M1 (points de vente f101 et f102), commerçant M2 (f103). B : commerçant MB (f111).
INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('55a001'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('55a002'), 'OPERATOR', 'Prestataire B', 'CI');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('55b001'), 'ORGANIZER', pg_temp.id('55a001'), 'Organisateur A'),
 (pg_temp.id('55b011'), 'ORGANIZER', pg_temp.id('55a002'), 'Organisateur B');
INSERT INTO party (id, kind, operator_id, parent_id, legal_name) VALUES
 (pg_temp.id('55b101'), 'MERCHANT', pg_temp.id('55a001'), pg_temp.id('55b001'), 'Commerçant M1'),
 (pg_temp.id('55b102'), 'MERCHANT', pg_temp.id('55a001'), pg_temp.id('55b001'), 'Commerçant M2'),
 (pg_temp.id('55b111'), 'MERCHANT', pg_temp.id('55a002'), pg_temp.id('55b011'), 'Commerçant MB');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('55c001'), 'SN', 550155, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder) VALUES
 (pg_temp.id('55d001'), pg_temp.id('55a001'), pg_temp.id('55b001'), 'Événement A', 'XOF',
  'Africa/Dakar', pg_temp.id('55c001'), 'ORGANIZER'),
 (pg_temp.id('55d011'), pg_temp.id('55a002'), pg_temp.id('55b011'), 'Événement B', 'XOF',
  'Africa/Dakar', pg_temp.id('55c001'), 'ORGANIZER');
INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
VALUES
 (pg_temp.id('55f001'), pg_temp.id('55a001'), pg_temp.id('55d001'), pg_temp.id('55b101'),
  'INTERNAL', pg_temp.id('55b001')),
 (pg_temp.id('55f002'), pg_temp.id('55a001'), pg_temp.id('55d001'), pg_temp.id('55b102'),
  'INTERNAL', pg_temp.id('55b001')),
 (pg_temp.id('55f011'), pg_temp.id('55a002'), pg_temp.id('55d011'), pg_temp.id('55b111'),
  'INTERNAL', pg_temp.id('55b011'));
INSERT INTO point_of_sale (id, operator_id, participation_id, name) VALUES
 (pg_temp.id('55f101'), pg_temp.id('55a001'), pg_temp.id('55f001'), 'Bar M1'),
 (pg_temp.id('55f102'), pg_temp.id('55a001'), pg_temp.id('55f001'), 'Terrasse M1'),
 (pg_temp.id('55f103'), pg_temp.id('55a001'), pg_temp.id('55f002'), 'Bar M2'),
 (pg_temp.id('55f111'), pg_temp.id('55a002'), pg_temp.id('55f011'), 'Bar MB');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(o), 'https://idp.test', 's0155' || u, u || '@test', 'P ' || u
  FROM (VALUES ('55e001', '55a001'), ('55e002', '55a001'), ('55e003', '55a001'),
               ('55e011', '55a002')) AS v(u, o);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('55e001'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('55b101'), NULL),
 (pg_temp.id('55e002'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('55a001'), NULL),
 (pg_temp.id('55e003'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('55b102'), NULL),
 (pg_temp.id('55e011'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('55b111'), NULL);
INSERT INTO device (id, operator_id, kind, app_mode, event_id, pos_id, serial) VALUES
 (pg_temp.id('55aa01'), pg_temp.id('55a001'), 'POS', 'CATALOG_POS', pg_temp.id('55d001'),
  pg_temp.id('55f101'), 'V55-AA01'),
 (pg_temp.id('55aa02'), pg_temp.id('55a001'), 'POS', 'CATALOG_POS', pg_temp.id('55d001'),
  pg_temp.id('55f102'), 'V55-AA02');
INSERT INTO vendor (id, operator_id, merchant_id, display_name, pin_hash, created_by) VALUES
 (pg_temp.id('55ff01'), pg_temp.id('55a001'), pg_temp.id('55b101'), 'Awa', pg_temp.ph(),
  pg_temp.id('55e001')),
 (pg_temp.id('55ff02'), pg_temp.id('55a001'), pg_temp.id('55b101'), 'Binta', pg_temp.ph(),
  pg_temp.id('55e001'));

-- Habilitations du seul prestataire de ce jeu.
CREATE TEMP VIEW t_auth AS
  SELECT * FROM vendor_pos_authorization WHERE operator_id = pg_temp.id('55a001');

-- Fonctions d'aide --------------------------------------------------------------------------------
SELECT set_config('app.operator_id', pg_temp.id('55a001')::text, true);
CREATE FUNCTION pg_temp.ok(p_vendor text, p_pos text, p_at timestamptz DEFAULT 'infinity')
RETURNS boolean LANGUAGE sql AS
  $$ SELECT vendor_allowed_at_pos(pg_temp.id(p_vendor), pg_temp.id(p_pos), p_at) $$;
CREATE FUNCTION pg_temp.set_access(p_access text, p_pos text[], p_actor text DEFAULT '55e001',
                                   p_vendor text DEFAULT '55ff01') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.st(format('SELECT set_vendor_pos_access(%L, %L, %L::uuid[], %L)',
    pg_temp.id(p_vendor), p_access,
    (SELECT array_agg(pg_temp.id(x)) FROM unnest(p_pos) x), pg_temp.id(p_actor))) $$;
CREATE FUNCTION pg_temp.login(p_device text, p_vendor text DEFAULT '55ff01') RETURNS uuid
LANGUAGE sql AS $$
  SELECT vendor_session_id FROM open_vendor_session(
    (SELECT check_id FROM begin_vendor_pin_check(pg_temp.id(p_vendor), pg_temp.id(p_device))),
    pg_temp.id(p_device)) $$;

-- 1. Existants : ALL, tous les points de vente de SON commerçant
-- -----------------------------------
SELECT is((SELECT string_agg(DISTINCT pos_access, ',') FROM vendor
            WHERE operator_id = pg_temp.id('55a001')), 'ALL',
  'vendeurs existants : ALL');
SELECT ok(pg_temp.ok('55ff01', '55f101') AND pg_temp.ok('55ff01', '55f102'),
  'ALL : les deux points de vente du commerçant');
SELECT ok(NOT pg_temp.ok('55ff01', '55f103'), 'ALL : pas le point de vente d''un autre commerçant');
SELECT ok(NOT pg_temp.ok('55ff01', '55f111'), 'ALL : pas celui d''un autre prestataire');
SELECT ok(NOT pg_temp.ok('55ff01', '55f101', NULL), 'heure absente : refus');

-- 2. Écriture : bornes ----------------------------------------------------------------------------
SELECT is(pg_temp.set_access('SELECTED', ARRAY['55f103']), 'CL001',
  'point de vente d''un autre commerçant : refusé');
SELECT is(pg_temp.set_access('SELECTED', ARRAY['55f101', '55f111']), 'CL001',
  'point de vente d''un autre prestataire : refusé');
SELECT is(pg_temp.set_access('SELECTED', ARRAY[]::text[]), 'CL001', 'liste vide : refusée');
SELECT is(pg_temp.set_access('SELECTED', NULL), 'CL001', 'liste absente : refusée');
SELECT is(pg_temp.set_access('SELECTED', ARRAY['55f101', '55f101']), 'CL001', 'doublon : refusé');
SELECT is(pg_temp.set_access('ALL', ARRAY['55f101']), 'CL001', 'ALL avec liste : refusé');
SELECT is(pg_temp.set_access('NONE', NULL), 'CL001', 'accès inconnu : refusé');
SELECT is(pg_temp.set_access('SELECTED', ARRAY['55f101'], '55e002'), 'P0002',
  'OPERATOR_ADMIN : ne gère pas l''habilitation');
SELECT is(pg_temp.set_access('SELECTED', ARRAY['55f101'], '55e003'), 'P0002',
  'administrateur d''un autre commerçant : introuvable');
SELECT is(pg_temp.set_access('SELECTED', ARRAY['55f101'], '55e011'), 'P0002',
  'personne d''un autre prestataire : introuvable');
SELECT is((SELECT count(*)::int FROM t_auth), 0, 'refus : rien d''écrit');

-- 3. SELECTED, sessions, retrait ------------------------------------------------------------------
CREATE TEMP TABLE t_s (name text PRIMARY KEY, id uuid, at timestamptz);
INSERT INTO t_s VALUES ('avant', NULL, clock_timestamp());
INSERT INTO t_s VALUES ('all', pg_temp.login('55aa01'), clock_timestamp());
SELECT is(assert_vendor_session(pg_temp.id('55aa01'), (SELECT id FROM t_s WHERE name = 'all')),
  pg_temp.id('55ff01'), 'ALL : session acceptée');
SELECT is(pg_temp.set_access('SELECTED', ARRAY['55f101', '55f102']), 'OK', 'SELECTED deux points');
SELECT is((SELECT pos_access FROM vendor WHERE id = pg_temp.id('55ff01')), 'SELECTED',
  'pos_access posé');
SELECT is(pg_temp.set_access('SELECTED', ARRAY['55f102']), 'OK', 'retrait de f101');
SELECT is((SELECT count(*)::int FROM t_auth), 2,
  'le retrait garde la ligne (historique), la ligne gardée n''est pas réécrite');
SELECT is((SELECT revoked_by FROM t_auth WHERE revoked_at IS NOT NULL),
  pg_temp.id('55e001'), 'auteur du retrait gardé');
SELECT throws_ok(format('SELECT assert_vendor_session(%L, %L)', pg_temp.id('55aa01'),
  (SELECT id FROM t_s WHERE name = 'all')), 'CL162', NULL,
  'retrait : la session ouverte est refusée à la requête suivante');
SELECT is(assert_vendor_session_at(pg_temp.id('55aa01'), (SELECT id FROM t_s WHERE name = 'all'),
  clock_timestamp()), pg_temp.id('55ff01'),
  'hors ligne : jugé à l''ouverture de la session, retrait postérieur sans effet');
SELECT ok(pg_temp.ok('55ff01', '55f101', (SELECT at FROM t_s WHERE name = 'avant')),
  'historique : avant tout réglage, ALL');
SELECT ok(NOT pg_temp.ok('55ff01', '55f101'), 'maintenant : f101 refusé');
SELECT is((SELECT count(*)::int FROM begin_vendor_pin_check(pg_temp.id('55ff01'),
  pg_temp.id('55aa01'))), 0, 'non habilité : aucun essai de PIN');
SELECT throws_ok($$SELECT pg_temp.login('55aa01')$$, 'CL033', NULL,
  'non habilité : aucune session ouverte');
SELECT is((SELECT failed_attempts FROM vendor WHERE id = pg_temp.id('55ff01')), 0,
  'non habilité : aucun essai compté (un terminal ailleurs ne bloque pas le vendeur)');

-- Session ouverte sans habilitation (posée à la main) : refusée hors ligne aussi.
INSERT INTO t_s VALUES ('forgee', pg_temp.id('55cc01'), clock_timestamp());
INSERT INTO vendor_session (id, operator_id, vendor_id, device_id, opened_at, expires_at)
VALUES (pg_temp.id('55cc02'), pg_temp.id('55a001'), pg_temp.id('55ff01'), pg_temp.id('55aa02'),
        now(), now() + interval '12 hours');
SELECT is(assert_vendor_session(pg_temp.id('55aa02'), pg_temp.id('55cc02')), pg_temp.id('55ff01'),
  'habilité sur f102 : accepté');
UPDATE device SET pos_id = pg_temp.id('55f101') WHERE id = pg_temp.id('55aa02');
SELECT throws_ok(format('SELECT assert_vendor_session(%L, %L)', pg_temp.id('55aa02'),
  pg_temp.id('55cc02')), 'CL162', NULL, 'terminal déplacé, session ouverte : refusé');
UPDATE device SET pos_id = pg_temp.id('55f103') WHERE id = pg_temp.id('55aa02');
SELECT throws_ok(format('SELECT assert_vendor_session(%L, %L)', pg_temp.id('55aa02'),
  pg_temp.id('55cc02')), 'CL162', NULL, 'terminal chez un autre commerçant : refusé');
UPDATE device SET pos_id = NULL WHERE id = pg_temp.id('55aa02');
SELECT throws_ok(format('SELECT assert_vendor_session(%L, %L)', pg_temp.id('55aa02'),
  pg_temp.id('55cc02')), 'CL162', NULL, 'terminal sans point de vente : refusé');
UPDATE device SET pos_id = pg_temp.id('55f102') WHERE id = pg_temp.id('55aa02');
SELECT is(pg_temp.set_access('SELECTED', ARRAY['55f101']), 'OK', 'f102 retiré');
UPDATE vendor_session s SET opened_at = x.t, expires_at = x.t + interval '12 hours'
  FROM (SELECT clock_timestamp() AS t) x WHERE s.id = pg_temp.id('55cc02');
SELECT throws_ok(format('SELECT assert_vendor_session_at(%L, %L, %L)', pg_temp.id('55aa02'),
  pg_temp.id('55cc02'), clock_timestamp()), 'CL162', NULL,
  'hors ligne : session ouverte sans habilitation refusée');
SELECT is(pg_temp.set_access('ALL', NULL), 'OK', 'retour à ALL');
SELECT is((SELECT count(*)::int FROM t_auth WHERE revoked_at IS NULL), 0,
  'ALL : plus aucune ligne ouverte');
SELECT ok(pg_temp.ok('55ff01', '55f101') AND pg_temp.ok('55ff01', '55f102'), 'ALL rétabli');
SELECT ok(pg_temp.ok('55ff02', '55f101'), 'l''autre vendeur n''a jamais été touché');

-- 4. Historique et cohérence tenus par la base ----------------------------------------------------
SELECT is(pg_temp.st('DELETE FROM vendor_pos_authorization'), '42501', 'aucune suppression');
SELECT is(pg_temp.st('UPDATE vendor_pos_authorization SET revoked_at = NULL, revoked_by = NULL'),
  '42501', 'un retrait ne s''efface pas');
SELECT is(pg_temp.st('UPDATE vendor_pos_authorization SET granted_at = now()'), '42501',
  'une habilitation ne se réécrit pas');
SET CONSTRAINTS ALL IMMEDIATE;
SELECT is(pg_temp.st(format('UPDATE vendor SET pos_access = ''SELECTED'' WHERE id = %L',
  pg_temp.id('55ff02'))), '23514', 'SELECTED sans point de vente : refusé par la base');
SELECT is(pg_temp.st(format(
  'INSERT INTO vendor_pos_authorization (operator_id, vendor_id, pos_id, granted_by)'
  || ' VALUES (%L, %L, %L, %L)', pg_temp.id('55a001'), pg_temp.id('55ff02'),
  pg_temp.id('55f101'), pg_temp.id('55e001'))), '23514',
  'ligne ouverte sur un vendeur ALL : refusée par la base');
SET CONSTRAINTS ALL DEFERRED;

-- 5. Droits ---------------------------------------------------------------------------------------
CREATE TEMP VIEW t_roles AS
  SELECT rolname::text AS r FROM pg_roles WHERE rolname LIKE 'cashless\_%';
SELECT is((SELECT coalesce(string_agg(r || ':' || p, ' ' ORDER BY r, p), '') FROM t_roles,
             unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p
            WHERE has_table_privilege(r, 'public.vendor_pos_authorization', p)),
  'cashless_app:SELECT', 'habilitation : cashless_app la lit, personne ne l''écrit');
SELECT ok(c.relrowsecurity AND c.relforcerowsecurity, 'habilitation : RLS activée et forcée')
  FROM pg_class c WHERE c.oid = 'public.vendor_pos_authorization'::regclass;
SELECT is((SELECT string_agg(a.attname, ',' ORDER BY a.attname) FROM pg_attribute a
            WHERE a.attrelid = 'public.vendor'::regclass AND a.attnum > 0 AND NOT a.attisdropped
              AND has_column_privilege('cashless_app', a.attrelid, a.attnum, 'SELECT')),
  'created_at,created_by,display_name,id,locked,merchant_id,operator_id,pin_set,pos_access,'
  || 'status,updated_at', 'vendor : colonnes lisibles par cashless_app, liste exacte');
SELECT is((SELECT string_agg(r, ' ' ORDER BY r) FROM t_roles
            WHERE has_function_privilege(r,
              'set_vendor_pos_access(uuid,text,uuid[],uuid)', 'EXECUTE')),
  'cashless_app', 'écriture : cashless_app seul');
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('55a002')::text, true);
SELECT is((SELECT count(*)::int FROM vendor_pos_authorization), 0,
  'autre prestataire : aucune ligne lisible');
SELECT is(vendor_allowed_at_pos(pg_temp.id('55ff01'), pg_temp.id('55f101'), 'infinity'), false,
  'autre prestataire : la fonction refuse');
SELECT set_config('app.operator_id', pg_temp.id('55a001')::text, true);
SELECT is(vendor_allowed_at_pos(pg_temp.id('55ff01'), pg_temp.id('55f101'), 'infinity'), true,
  'cashless_app : la fonction répond');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
