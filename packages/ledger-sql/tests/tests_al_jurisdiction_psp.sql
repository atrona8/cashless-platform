-- Profil jamais rétroactif et sens des comptes PSP (mission AL, WP06, migration 0153 ; FR-009,
-- FR-010 ; SPEC §4.1, §5.2) — écrit à la main. Lancer depuis packages/ledger-sql :
-- pg_prove -d <base> tests/tests_al_jurisdiction_psp.sql
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(17);
\set migration `cat migrations/0153_jurisdiction_and_psp_side.sql`

\ir _platform_party.sql
CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.utc_day(p int DEFAULT 0) RETURNS date LANGUAGE sql AS
  $$ SELECT (now() AT TIME ZONE 'UTC')::date + p $$;
CREATE FUNCTION pg_temp.profile(p_version int, p_from date) RETURNS void LANGUAGE sql AS
  $$ INSERT INTO jurisdiction_profile (country_code, version, valid_from, breakage_destination)
     VALUES ('SN', p_version, p_from, 'ORGANIZER') $$;

-- 1. Profil : aucune version datée d'avant son jour de création (rôle de l'API) -------------------
-- Le propriétaire (migrations, reprise, jeux d'essai) n'est pas visé : les profils déjà écrits
-- restent valables.
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('153c01'), 'SN', 15301, '2026-01-01', 'ORGANIZER');
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pg_temp TO PUBLIC;
SET ROLE cashless_platform;
SELECT throws_ok($$ SELECT pg_temp.profile(15302, pg_temp.utc_day(-1)) $$, 'CL001',
  'Profil de législation : la date d''effet ne peut pas précéder le jour de création',
  'profil daté d''hier : refusé par la base');
SELECT lives_ok($$ SELECT pg_temp.profile(15303, pg_temp.utc_day()) $$, 'daté du jour : accepté');
SELECT lives_ok($$ SELECT pg_temp.profile(15304, pg_temp.utc_day(30)) $$, 'futur : accepté');
-- Le fuseau de la session ne déplace pas le jour : c'est la date UTC.
SET LOCAL timezone = 'Pacific/Kiritimati';
SELECT lives_ok($$ SELECT pg_temp.profile(15305, pg_temp.utc_day()) $$,
  'fuseau en avance : le jour UTC reste accepté');
SET LOCAL timezone = 'Etc/GMT+12';
SELECT throws_ok($$ SELECT pg_temp.profile(15306, pg_temp.utc_day(-1)) $$, 'CL001', NULL,
  'fuseau en retard : hier (UTC) reste refusé');
SET LOCAL timezone = 'UTC';
RESET ROLE;
SELECT is((SELECT count(*)::int FROM jurisdiction_profile WHERE id = pg_temp.id('153c01')), 1,
  'le profil antérieur reste en place');

-- 2. Comptes PSP ---------------------------------------------------------------------------------
SET app.operator_id = '00000000-0000-0000-0000-000000153001';
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('153001'), 'OPERATOR', 'Prestataire', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('153011'), 'ORGANIZER', pg_temp.id('153001'), 'Organisateur', 'SN');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder)
VALUES (pg_temp.id('153061'), pg_temp.id('153001'), pg_temp.id('153011'), 'Événement', 'XOF',
        'Africa/Dakar', pg_temp.id('153c01'), 'ORGANIZER');
SELECT open_event_ledger(pg_temp.id('153061'));
CREATE FUNCTION pg_temp.lg() RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_id = pg_temp.id('153061') $$;
CREATE FUNCTION pg_temp.acc(p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg() AND code = p_code $$;
SELECT open_psp_accounts(pg_temp.lg());
SELECT results_eq(
  $$ SELECT code, hot, allow_negative FROM account WHERE ledger_id = pg_temp.lg()
      AND purpose = 'PSP' ORDER BY code $$,
  $$ VALUES ('A-PSP-CARTE', true, false), ('A-PSP-OM', true, false),
            ('A-PSP-WAVE', true, false) $$,
  'à la création : comptes PSP chauds, sans négatif');

CREATE FUNCTION pg_temp.post(p_type text, p_key text, p_debit text, p_credit text, p_amount bigint)
RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(), p_type, p_key, clock_timestamp(), 'PSP_WEBHOOK',
    jsonb_build_array(
      jsonb_build_object('account_id', pg_temp.acc(p_debit), 'amount', p_amount),
      jsonb_build_object('account_id', pg_temp.acc(p_credit), 'amount', -p_amount)))
$$;
CREATE FUNCTION pg_temp.alertes() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(code || ':' || signed_balance, ',' ORDER BY code), '')
    FROM hot_account_side_check WHERE ledger_id = pg_temp.lg() AND code LIKE 'A-PSP-%'
$$;
SELECT pg_temp.post('TOPUP_CASH', 'psp:in', 'A-PSP-CARTE', 'L-ORG-PLACE', 100);
SELECT is(pg_temp.alertes(), '', 'compte du bon côté : aucune alerte');
SELECT pg_temp.post('PSP_SETTLEMENT', 'psp:virement', 'A-BANQUE', 'A-PSP-CARTE', 100);
SELECT is(pg_temp.alertes(), '', 'compte vidé par le virement : aucune alerte');
-- Contestation après virement : l'écriture passe (compte chaud), l'alerte le dit.
SELECT lives_ok($$ SELECT pg_temp.post('CHARGEBACK', 'psp:conteste', 'L-ORG-PERTES',
  'A-PSP-CARTE', 30) $$, 'compte inversé : écriture acceptée, aucun refus');
SELECT is(pg_temp.alertes(), 'A-PSP-CARTE:-30', 'compte inversé : signalé avec son solde');
SELECT is((SELECT detail_count::int FROM ops_ledger_controls('SLOW')
            WHERE ledger_id = pg_temp.lg() AND control = 'HOT_ACCOUNT_SIDE'), 1,
  'compte inversé : remonté par le contrôle périodique (HOT_ACCOUNT_SIDE)');

-- 3. Base existante : la migration rejouée corrige les comptes, même sous la RLS ------------------
DROP TRIGGER jurisdiction_profile_not_retroactive ON jurisdiction_profile;
DROP FUNCTION jurisdiction_profile_not_retroactive();
UPDATE account SET allow_negative = true WHERE purpose = 'PSP';
SELECT is(pg_temp.alertes(), '', 'avant la mise à jour : l''inversion ne se voit pas');
CREATE TEMP TABLE m (sql text);
INSERT INTO m VALUES (:'migration');
GRANT SELECT ON m TO PUBLIC;
CREATE ROLE al06_proprietaire NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE, CREATE ON SCHEMA public TO al06_proprietaire;
ALTER TABLE account OWNER TO al06_proprietaire;
ALTER TABLE jurisdiction_profile OWNER TO al06_proprietaire;
ALTER FUNCTION open_psp_accounts(uuid) OWNER TO al06_proprietaire;
SET app.operator_id = '00000000-0000-0000-0000-000000000000';
SET LOCAL ROLE al06_proprietaire;
DO $$ BEGIN EXECUTE (SELECT sql FROM m); END $$;
SELECT is((SELECT count(*)::int FROM account), 0,
  'le propriétaire reste soumis à la RLS après la migration');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM account WHERE purpose = 'PSP' AND allow_negative), 0,
  'sur l''existant : aucun compte PSP ne garde le négatif permis, tous prestataires');
SELECT is((SELECT relforcerowsecurity FROM pg_class WHERE oid = 'account'::regclass), true,
  'RLS forcée rétablie sur les comptes');
SELECT is(pg_temp.alertes(), 'A-PSP-CARTE:-30', 'après la mise à jour : l''inversion se voit');

SELECT * FROM finish();
ROLLBACK;
