-- Vues qui appliquent les droits du lecteur (mission AL, WP04, migration 0151 ; FR-017, ADR-439),
-- pgTAP, écrit à la main. Lancer depuis packages/ledger-sql, base créée par les migrations,
-- roles.sql et post-roles.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();
SET CONSTRAINTS ALL IMMEDIATE;

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.st(q text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN EXECUTE q; RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
-- Vues (et vues matérialisées, qui ne peuvent pas porter l'option) hors extensions et schémas du
-- système qui ne s'exécutent pas avec les droits du lecteur.
CREATE FUNCTION pg_temp.sans_option() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(n.nspname || '.' || c.relname, ' ' ORDER BY n.nspname, c.relname), '')
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE c.relkind IN ('v', 'm') AND n.nspname NOT IN ('pg_catalog', 'information_schema')
     AND n.nspname NOT LIKE 'pg\_temp%'
     AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass
                        AND d.objid = c.oid AND d.deptype = 'e')
     AND NOT coalesce((SELECT o.option_value::boolean FROM pg_options_to_table(c.reloptions) o
                        WHERE o.option_name = 'security_invoker'), false) $$;

-- 1. Balayage du catalogue ------------------------------------------------------------------------
SELECT is(pg_temp.sans_option(), '',
  'toute vue du schéma s''exécute avec les droits du lecteur, sans exception');
CREATE VIEW public.t_al_vue_future AS SELECT 1 AS n;
SELECT matches(pg_temp.sans_option(), 'public\.t_al_vue_future',
  'contrôle : une vue ajoutée sans l''option est vue par le balayage');
DROP VIEW public.t_al_vue_future;

-- Données (propriétaire) --------------------------------------------------------------------------
INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('151a001'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('151a002'), 'OPERATOR', 'Prestataire B', 'CI');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('151b001'), 'ORGANIZER', pg_temp.id('151a001'), 'Organisateur A'),
 (pg_temp.id('151b002'), 'ORGANIZER', pg_temp.id('151a002'), 'Organisateur B');
INSERT INTO party (id, kind, operator_id, legal_name, parent_id) VALUES
 (pg_temp.id('151c001'), 'MERCHANT', pg_temp.id('151a001'), 'Commerçant A',
  pg_temp.id('151b001')),
 (pg_temp.id('151c002'), 'MERCHANT', pg_temp.id('151a002'), 'Commerçant B',
  pg_temp.id('151b002'));
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(o), 'https://idp.test', 's' || u, u || '@test', 'Personne ' || u
  FROM (VALUES ('151e001', '151a001'), ('151e002', '151a002')) AS v(u, o);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('151e001'), 'MERCHANT_ADMIN', 'MERCHANT', pg_temp.id('151c001'), NULL);
INSERT INTO vendor (id, operator_id, merchant_id, display_name, pin_hash, failed_attempts,
                    locked_at, created_by) VALUES
 (pg_temp.id('151f001'), pg_temp.id('151a001'), pg_temp.id('151c001'), 'Sans code', NULL, 0, NULL,
  pg_temp.id('151e001')),
 (pg_temp.id('151f002'), pg_temp.id('151a001'), pg_temp.id('151c001'), 'Bloqué',
  '$argon2id$v=19$m=19456,t=2,p=1$c2VsMDE1MQ$dkI', 5, now(), pg_temp.id('151e001')),
 (pg_temp.id('151f003'), pg_temp.id('151a002'), pg_temp.id('151c002'), 'Autre prestataire',
  '$argon2id$v=19$m=19456,t=2,p=1$c2VsMDE1MQ$dkI', 0, NULL, pg_temp.id('151e002'));

-- 2. Droits sur vendor, rôle par rôle -------------------------------------------------------------
CREATE TEMP VIEW t_roles AS
  SELECT rolname::text AS r FROM pg_roles WHERE rolname LIKE 'cashless\_%'
  UNION ALL SELECT 'public';
SELECT is((SELECT coalesce(string_agg(r || ':' || c || ':' || p, ' ' ORDER BY r, c, p), '')
             FROM t_roles, unnest(ARRAY['pin_hash', 'failed_attempts', 'locked_at']) c,
                  unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) p
            WHERE has_column_privilege(r, 'public.vendor', c, p)), '',
  'vendor : aucun rôle n''a de droit sur l''empreinte, le compteur ni l''heure de blocage');
SELECT is((SELECT coalesce(string_agg(r, ' ' ORDER BY r), '') FROM t_roles
            WHERE has_table_privilege(r, 'public.vendor', 'SELECT')), '',
  'vendor : aucun SELECT sur la table entière (il annulerait les droits par colonne)');
SELECT is((SELECT string_agg(r, ' ' ORDER BY r) FROM t_roles
            WHERE has_any_column_privilege(r, 'public.vendor', 'SELECT')), 'cashless_app',
  'vendor : cashless_app seul en lit des colonnes');
SELECT is((SELECT string_agg(a.attname, ',' ORDER BY a.attname) FROM pg_attribute a
            WHERE a.attrelid = 'public.vendor'::regclass AND a.attnum > 0 AND NOT a.attisdropped
              AND has_column_privilege('cashless_app', a.attrelid, a.attnum, 'SELECT')),
  'created_at,created_by,display_name,id,locked,merchant_id,operator_id,pin_set,pos_access,status,'
  || 'updated_at',
  'vendor : colonnes lisibles par cashless_app, liste exacte');

-- 3. Lectures réelles sous cashless_app -----------------------------------------------------------
SET LOCAL ROLE cashless_app;
SELECT is((SELECT count(*)::int FROM vendor_public), 0,
  'avant tout choix de prestataire : aucune ligne');
SELECT set_config('app.operator_id', pg_temp.id('151a001')::text, true);
SELECT is(pg_temp.st(q), '42501', 'cashless_app refusé : ' || q)
  FROM unnest(ARRAY[
    'SELECT * FROM vendor', 'SELECT v FROM vendor v', 'SELECT pin_hash FROM vendor',
    'SELECT failed_attempts FROM vendor', 'SELECT locked_at FROM vendor',
    'SELECT id FROM vendor WHERE pin_hash IS NOT NULL',
    'SELECT id FROM vendor ORDER BY pin_hash',
    'SELECT count(*) FROM vendor GROUP BY failed_attempts']) q;
SELECT results_eq(
  $$SELECT display_name, locked, pin_set FROM vendor_public ORDER BY id$$,
  $$VALUES ('Sans code', false, false), ('Bloqué', true, true)$$,
  'vendor_public : les vendeurs du prestataire seul, mêmes valeurs');
SELECT results_eq(
  $$SELECT display_name, locked, pin_set FROM vendor ORDER BY id$$,
  $$VALUES ('Sans code', false, false), ('Bloqué', true, true)$$,
  'vendor : la RLS borne la lecture directe au prestataire');
SELECT set_config('app.operator_id', pg_temp.id('151a002')::text, true);
SELECT results_eq($$SELECT display_name FROM vendor_public$$, $$VALUES ('Autre prestataire')$$,
  'vendor_public : l''autre prestataire ne voit que les siens');
SELECT set_config('app.operator_id', '', true);
SELECT is((SELECT count(*)::int FROM vendor_public), 0, 'prestataire vide : aucune ligne, vue');
SELECT is((SELECT count(*)::int FROM vendor), 0, 'prestataire vide : aucune ligne, table');
-- Création et changement de code par l'API : inchangés.
SELECT set_config('app.operator_id', pg_temp.id('151a001')::text, true);
SELECT set_config('t151.v', create_vendor(pg_temp.id('151c001'), 'Nouveau',
  '$argon2id$v=19$m=19456,t=2,p=1$c2VsMDE1MQ$dkI', pg_temp.id('151e001'))::text, true);
SELECT is(pg_temp.st(format('SELECT set_vendor_pin(%L, %L, %L)', current_setting('t151.v'),
  '$argon2id$v=19$m=19456,t=2,p=1$c2VsMDE1Mg$dkI', pg_temp.id('151e001'))), 'OK',
  'cashless_app : set_vendor_pin passe');
SELECT is((SELECT pin_set FROM vendor_public WHERE id = current_setting('t151.v')::uuid), true,
  'vendeur créé : lu par la vue, code posé');
RESET ROLE;

-- RETURNING : même avec une écriture rendue (annulée par le ROLLBACK), l'empreinte reste fermée.
GRANT INSERT, UPDATE ON vendor TO cashless_app;
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.st(
  'UPDATE vendor SET display_name = display_name RETURNING pin_hash'), '42501',
  'cashless_app : UPDATE ... RETURNING pin_hash refusé');
SELECT is(pg_temp.st(
  'UPDATE vendor SET display_name = display_name RETURNING *'), '42501',
  'cashless_app : UPDATE ... RETURNING * refusé');
SELECT is(pg_temp.st(format(
  'INSERT INTO vendor (operator_id, merchant_id, display_name, created_by)'
  || ' VALUES (%L, %L, ''x'', %L) RETURNING pin_hash',
  pg_temp.id('151a001'), pg_temp.id('151c001'), pg_temp.id('151e001'))), '42501',
  'cashless_app : INSERT ... RETURNING pin_hash refusé');
RESET ROLE;
REVOKE INSERT, UPDATE ON vendor FROM cashless_app;

-- La vue passe bien par la RLS : privée de son filtre, elle reste bornée au prestataire.
CREATE OR REPLACE VIEW vendor_public
  WITH (security_barrier = true, security_invoker = true) AS
  SELECT v.id, v.operator_id, v.merchant_id, v.display_name, v.status, v.locked, v.pin_set,
         v.pos_access
    FROM vendor v;
SET LOCAL ROLE cashless_app;
SELECT results_eq($$SELECT DISTINCT operator_id FROM vendor_public$$,
  format('VALUES (%L::uuid)', pg_temp.id('151a001')),
  'contrôle : sans le filtre de la vue, la RLS du lecteur isole encore');
RESET ROLE;

-- 4. Passerelle : aucune lecture directe (SPEC §13.1, ADR-439) --------------------------------------------------
SET LOCAL ROLE cashless_edge;
SELECT is(pg_temp.st(q), '42501', 'cashless_edge refusé : ' || q)
  FROM unnest(ARRAY['SELECT id FROM device', 'SELECT seq FROM device_seq_registry',
                    'SELECT id FROM edge_gateway', 'SELECT id FROM vendor',
                    'SELECT id FROM vendor_public', 'SELECT * FROM edge_device_seq_acked']) q;
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
