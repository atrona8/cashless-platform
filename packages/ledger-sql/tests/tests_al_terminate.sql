-- Mission AL, lot WP15 (migration 0158, post-roles.sql § 37 ; ADR-436, FR-026) : coupure des
-- transactions de plus de 60 s — pgTAP.
-- TEST DE LIMITE de l'ADR-436 : la liste des rôles coupables est comparée aux rôles qui ont
-- transaction_timeout = 60s ET à sa valeur attendue. Il échoue si elle s'élargit. A FAIRE RELIRE
-- PAR UNE PERSONNE : la liste et les droits ci-dessous font foi.
-- Les coupures réelles (sessions de plus de 60 s) sont prouvées par
-- apps/api/test/integration/controls/controls-terminate*.spec.ts.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE TEMP TABLE liste (r text PRIMARY KEY);
INSERT INTO liste VALUES ('cashless_app'), ('cashless_claimadmin'), ('cashless_edge'),
  ('cashless_edgeadmin'), ('cashless_keyadmin'), ('cashless_maint'), ('cashless_notifier'),
  ('cashless_perso'), ('cashless_pin'), ('cashless_platform'), ('cashless_snapcontent'),
  ('cashless_snapsign'), ('cashless_tagcheck'), ('cashless_tagkeys');

-- 1. Liste fixe -----------------------------------------------------------------------------------
SELECT set_eq('SELECT unnest(long_transaction_cut_roles())', 'SELECT r FROM liste',
  'liste des rôles coupables : exactement les quatorze rôles applicatifs');
SELECT set_eq('SELECT unnest(long_transaction_cut_roles())',
  $$SELECT r.rolname::text FROM pg_db_role_setting s JOIN pg_roles r ON r.oid = s.setrole
     WHERE s.setdatabase = 0 AND 'transaction_timeout=60s' = ANY (s.setconfig)$$,
  'liste des rôles coupables = les rôles qui ont transaction_timeout = 60s');

-- 2. Forme et droits ------------------------------------------------------------------------------
SELECT is((SELECT pronargs::int FROM pg_proc
            WHERE oid = 'ops_terminate_long_transactions()'::regprocedure), 0,
  'aucun paramètre : ni la durée ni la liste ne se règlent par l''appelant');
SELECT is((SELECT count(*) FROM pg_proc WHERE proname = 'ops_terminate_long_transactions'),
  1::bigint, 'aucune autre signature');
SELECT ok((SELECT prosecdef AND 'search_path=public, pg_temp' = ANY (proconfig) FROM pg_proc
            WHERE oid = 'ops_terminate_long_transactions()'::regprocedure),
  'SECURITY DEFINER, search_path fixé');
SELECT is((SELECT count(*) FROM pg_proc
            WHERE oid IN ('long_transaction_cut_roles()'::regprocedure,
                          'long_transaction_candidates()'::regprocedure,
                          'cut_long_transaction(integer,timestamptz,timestamptz)'::regprocedure)
              AND NOT prosecdef AND 'search_path=public, pg_temp' = ANY (proconfig)), 3::bigint,
  'fonctions internes : SECURITY INVOKER, search_path fixé');
SELECT is((SELECT coalesce(string_agg(p.proname || ':' || coalesce(g.rolname, 'PUBLIC'), ' '
                                      ORDER BY p.proname, g.rolname), '')
             FROM pg_proc p
            CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
             LEFT JOIN pg_roles g ON g.oid = a.grantee
            WHERE p.proname IN ('long_transaction_cut_roles', 'long_transaction_candidates',
                                'cut_long_transaction', 'ops_terminate_long_transactions')
              AND a.grantee <> p.proowner),
  'long_transaction_cut_roles:ledger_tx_cutter ops_terminate_long_transactions:cashless_maint',
  'droits accordés : la coupure à la surveillance, la liste au rôle de coupure, rien d''autre');

-- 3. Inventaire exact du rôle dédié --------------------------------------------------------------
SELECT ok((SELECT NOT (rolcanlogin OR rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole
                       OR rolreplication) FROM pg_roles WHERE rolname = 'ledger_tx_cutter'),
  'rôle de coupure : sans connexion, sans aucun attribut de pouvoir');
SELECT set_eq($$SELECT g.rolname::text FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid
                 WHERE m.member = 'ledger_tx_cutter'::regrole$$, 'SELECT r FROM liste',
  'membre des quatorze rôles, et d''aucun autre (ni pg_signal_backend ni pg_read_all_stats)');
SELECT is((SELECT count(*) FROM pg_auth_members WHERE member = 'ledger_tx_cutter'::regrole
              AND NOT (inherit_option AND NOT set_option AND NOT admin_option)), 0::bigint,
  'appartenances : héritage seul, ni SET ni ADMIN');
SELECT is((SELECT count(*) FROM pg_auth_members WHERE roleid = 'ledger_tx_cutter'::regrole),
  0::bigint, 'aucun membre du rôle de coupure (exécutant superutilisateur : aucune ligne)');
SELECT set_eq($$SELECT d.classid::regclass::text || ':' || d.objid::regprocedure::text
                  FROM pg_shdepend d
                 WHERE d.refclassid = 'pg_authid'::regclass AND d.deptype = 'o'
                   AND d.refobjid = 'ledger_tx_cutter'::regrole
                   -- pg_shdepend est commun au serveur : une autre base portant 0158 n'est pas lue.
                   AND d.dbid IN (0, (SELECT oid FROM pg_database
                                       WHERE datname = current_database()))$$,
  $$VALUES ('pg_proc:long_transaction_candidates()'),
           ('pg_proc:cut_long_transaction(integer,timestamp with time zone,timestamp with time zone)'),
           ('pg_proc:ops_terminate_long_transactions()')$$,
  'propriétaire des trois fonctions de coupure, et de rien d''autre');
SELECT set_eq($$
  SELECT 'routine:' || p.proname FROM pg_proc p, aclexplode(p.proacl) a
   WHERE a.grantee = 'ledger_tx_cutter'::regrole AND p.proowner <> a.grantee
  UNION ALL SELECT 'relation:' || c.relname FROM pg_class c, aclexplode(c.relacl) a
   WHERE a.grantee = 'ledger_tx_cutter'::regrole
  UNION ALL SELECT 'colonne:' || t.attname FROM pg_attribute t, aclexplode(t.attacl) a
   WHERE a.grantee = 'ledger_tx_cutter'::regrole
  UNION ALL SELECT 'schema:' || n.nspname || ':' || a.privilege_type
    FROM pg_namespace n, aclexplode(n.nspacl) a WHERE a.grantee = 'ledger_tx_cutter'::regrole$$,
  $$VALUES ('routine:long_transaction_cut_roles'), ('schema:public:USAGE')$$,
  'droits directs : lire la liste et USAGE du schéma (pas CREATE)');
SELECT is((SELECT count(*) FROM liste WHERE pg_has_role(r, 'ledger_tx_cutter', 'MEMBER')),
  0::bigint, 'ni la surveillance ni l''API ne sont membres du rôle de coupure');
SELECT is((SELECT count(*) FROM liste a, liste b
            WHERE a.r <> b.r AND pg_has_role(a.r, b.r, 'MEMBER')), 0::bigint,
  'aucun rôle de la liste ne reçoit le droit d''un autre');

-- 4. La garde : un cas, un réglage faux, aucune coupure -------------------------------------------
-- Tout est annulé par le ROLLBACK, réglages du rôle dédié compris.
CREATE FUNCTION pg_temp.config() RETURNS text LANGUAGE sql AS
  $$ SELECT coalesce(string_agg(coalesce(pid::text, 'nul') || '|' || usename || '|'
                     || application_name || '|' || outcome, ' '), '')
       FROM ops_terminate_long_transactions() $$;
CREATE FUNCTION pg_temp.tous() RETURNS text LANGUAGE sql AS
  $$ SELECT string_agg(r, ',' ORDER BY r) FROM liste $$;
CREATE FUNCTION pg_temp.attendu(p text) RETURNS text LANGUAGE sql AS
  $$ SELECT 'nul|?config|' || p || '|CONFIG' $$;

SELECT is(pg_temp.config(), '',
  'réglage posé : aucune alerte, et rien à couper (aucune transaction de plus de 60 s)');

ALTER ROLE ledger_tx_cutter SUPERUSER;
SELECT alike(pg_temp.config(), pg_temp.attendu('owner:superuser%'),
  'propriétaire superutilisateur : configuration');
ALTER ROLE ledger_tx_cutter NOSUPERUSER;

ALTER ROLE ledger_tx_cutter BYPASSRLS;
SELECT is(pg_temp.config(), pg_temp.attendu('owner:bypassrls'),
  'propriétaire BYPASSRLS : configuration');
ALTER ROLE ledger_tx_cutter NOBYPASSRLS;

GRANT pg_signal_backend TO ledger_tx_cutter;
SELECT is(pg_temp.config(), pg_temp.attendu('owner:pg_signal_backend'),
  'pg_signal_backend accordé directement : configuration');
REVOKE pg_signal_backend FROM ledger_tx_cutter;

CREATE ROLE al15t_mid NOLOGIN;
GRANT pg_signal_backend TO al15t_mid;
GRANT al15t_mid TO ledger_tx_cutter WITH INHERIT FALSE;
SELECT is(pg_temp.config(), pg_temp.attendu('owner:pg_signal_backend'),
  'pg_signal_backend reçu par un autre rôle, même sans héritage : configuration');
REVOKE al15t_mid FROM ledger_tx_cutter;

CREATE TABLE al15t_table (x int);
ALTER TABLE al15t_table OWNER TO ledger_tx_cutter;
SELECT is(pg_temp.config(), pg_temp.attendu('owner:tables'),
  'propriétaire d''une table : configuration');
ALTER TABLE al15t_table OWNER TO cashless_app;
SELECT is(pg_temp.config(), pg_temp.attendu('owner:tables'),
  'table d''un rôle dont il est membre : configuration');
DROP TABLE al15t_table;

REVOKE cashless_tagkeys FROM ledger_tx_cutter;
SELECT is(pg_temp.config(), pg_temp.attendu('membership:cashless_tagkeys'),
  'réglage incomplet : configuration qui nomme le rôle manquant');
GRANT cashless_tagkeys TO ledger_tx_cutter WITH INHERIT FALSE, SET FALSE;
SELECT is(pg_temp.config(), pg_temp.attendu('membership:cashless_tagkeys'),
  'INHERIT FALSE : membre, mais sans le droit de couper : configuration');
GRANT cashless_tagkeys TO ledger_tx_cutter WITH INHERIT TRUE, SET FALSE;

-- Une migration qui recrée la fonction la rend au propriétaire du schéma : refusé, pas en silence.
ALTER FUNCTION ops_terminate_long_transactions() OWNER TO CURRENT_USER;
SELECT alike(pg_temp.config(), pg_temp.attendu('owner:superuser%'),
  'fonction rendue au propriétaire du schéma superutilisateur : configuration');
CREATE ROLE al15t_schema NOSUPERUSER NOBYPASSRLS;
CREATE TABLE al15t_table (x int);
ALTER TABLE al15t_table OWNER TO al15t_schema;
GRANT EXECUTE ON FUNCTION long_transaction_cut_roles() TO al15t_schema;
ALTER FUNCTION ops_terminate_long_transactions() OWNER TO al15t_schema;
SELECT is(pg_temp.config(), pg_temp.attendu('owner:tables;membership:' || pg_temp.tous()),
  'fonction rendue à un propriétaire du schéma sans pouvoir : configuration');
ALTER FUNCTION ops_terminate_long_transactions() OWNER TO ledger_tx_cutter;

-- Liste vide (post-roles.sql non rejoué) : rien n'est coupé, et cela se voit.
CREATE OR REPLACE FUNCTION long_transaction_cut_roles() RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$ SELECT ARRAY[]::text[] $$;
SELECT is(pg_temp.config(), pg_temp.attendu('membership:long_transaction_cut_roles'),
  'liste vide : configuration');

SELECT * FROM finish();
ROLLBACK;
