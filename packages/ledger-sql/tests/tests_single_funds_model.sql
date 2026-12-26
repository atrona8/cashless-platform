-- Modèle d'argent unique (mission MU, lots WP02 et WP13 ; migrations 0146 et 0149 ; ADR-407,
-- ADR-313 ; FR-001, FR-002, FR-005) : la colonne du modèle n'existe plus, l'ancien modèle reste
-- refusé, banque et comptes PSP tenus par la seule plateforme — pgTAP, écrit à la main
-- (pas un fichier généré).
-- Lancer : PGDATABASE=<base> bash docs/passation-MU/scripts/pgtap.sh \
--          tests/tests_single_funds_model.sql
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN 'ok'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN 'ok'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM; END $$;
CREATE FUNCTION pg_temp.refus() RETURNS text LANGUAGE sql IMMUTABLE AS
  $$ SELECT 'CL001 Modèle unique : seule la plateforme tient la banque et les comptes PSP' $$;
CREATE FUNCTION pg_temp.op() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('146a01')::text, true) $$;

-- Parties : a00 plateforme (la plus ancienne), a01 prestataire, b01 organisateur, b02 tiers.
INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('146a00'), 'PLATFORM', 'Plateforme 0146', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('146a01'), 'OPERATOR', 'Prestataire 0146', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
 (pg_temp.id('146b01'), 'ORGANIZER', pg_temp.id('146a01'), 'Organisateur 0146', 'SN'),
 (pg_temp.id('146b02'), 'THIRD_PARTY', pg_temp.id('146a01'), 'Tiers 0146', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('146c01'), 'SN', 146001, '2026-01-01', 'LEGAL_ACCOUNT');

-- ===== 1. La colonne est partie ; l'ancien modèle reste refusé ===================================
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status)
SELECT pg_temp.id(e), pg_temp.id('146a01'), pg_temp.id('146b01'), 'Événement ' || e, 'XOF',
       'Africa/Dakar', pg_temp.id('146c01'), 'ORGANIZER', 'ORGANIZER', s::event_status
  FROM (VALUES ('146d01', 'LIVE'), ('146d02', 'DRAFT'), ('146d03', 'DRAFT')) AS v(e, s);
SELECT hasnt_column('public', t::name, 'funds_model'::name, t || ' : colonne funds_model absente')
  FROM (VALUES ('event'), ('ledger')) AS v(t);
SELECT is((SELECT count(*)::int FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
            WHERE a.attname = 'funds_model' AND NOT a.attisdropped
              AND c.relnamespace = 'public'::regnamespace), 0,
  'aucune table ni vue ne porte funds_model');
SELECT hasnt_function('public', 'event_funds_model_frozen', 'fonction de gel du modèle retirée');
SELECT hasnt_trigger('public', 'event', 'event_funds_model_frozen', 'déclencheur de gel retiré');
SELECT is(pg_temp.code(format('UPDATE %I SET funds_model = %L', t, 'LEGACY')), '42703',
          t || ' : le modèle ne s''écrit plus')
  FROM (VALUES ('event'), ('ledger')) AS v(t);
-- L'ancien modèle : l'organisateur émet et tient l'argent. Sans la colonne, le contrôle du
-- titulaire suffit à le refuser.
SELECT is(pg_temp.msg(format($$INSERT INTO ledger (operator_id, scope_type, scope_id, currency,
    issuer_id, funds_holder_id) VALUES (%L, 'EVENT', %L, 'XOF', %L, %L)$$, pg_temp.id('146a01'),
    pg_temp.id('146d03'), pg_temp.id('146b01'), pg_temp.id('146b01'))), pg_temp.refus(),
  'grand livre de l''ancien modèle (émis et tenu par l''organisateur) : refusé');
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
VALUES (pg_temp.id('146101'), pg_temp.id('146a01'), 'ORGANIZER', pg_temp.id('146b01'), 'XOF',
        pg_temp.id('146a00'), pg_temp.id('146a00')),
       (pg_temp.id('146102'), pg_temp.id('146a01'), 'OPERATOR_BILLING', pg_temp.id('146a01'), 'XOF',
        pg_temp.id('146a01'), pg_temp.id('146a01'));

-- ===== 2. Titulaire du grand livre ==============================================================
CREATE FUNCTION pg_temp.new_ledger(p_scope text, p_id uuid, p_holder uuid) RETURNS text
LANGUAGE sql AS $$
  SELECT pg_temp.msg(format($f$INSERT INTO ledger (operator_id, scope_type, scope_id, currency,
      issuer_id, funds_holder_id) VALUES (%L, %L, %L, 'XOF', %L, %L)$f$, pg_temp.id('146a01'),
      p_scope, p_id, pg_temp.id('146a00'), p_holder))
$$;
SELECT is(pg_temp.new_ledger(s, pg_temp.id('146999'), pg_temp.id(h)), pg_temp.refus(),
          'grand livre ' || s || ' tenu par ' || n || ' : refusé')
  FROM (VALUES ('EVENT'), ('ORGANIZER')) AS a(s),
       (VALUES ('146b01', 'l''organisateur'), ('146a01', 'le prestataire'),
               ('146b02', 'un tiers')) AS b(h, n);
SELECT is(pg_temp.new_ledger(s, pg_temp.id('146999'), NULL), pg_temp.refus(),
          'grand livre ' || s || ' sans titulaire : refusé')
  FROM (VALUES ('EVENT'), ('ORGANIZER')) AS a(s);
SELECT is(pg_temp.new_ledger('EVENT', pg_temp.id('146d03'), pg_temp.id('146a00')), 'ok',
  'grand livre d''événement tenu par la plateforme : accepté');
SELECT is(pg_temp.msg(format('UPDATE ledger SET funds_holder_id = %L WHERE id = %L', h,
                             pg_temp.id('146101'))), pg_temp.refus(),
          'changement de titulaire après coup : refusé (' || n || ')')
  FROM (VALUES (pg_temp.id('146b01'), 'organisateur'), (pg_temp.id('146a01'), 'prestataire'),
               (NULL::uuid, 'aucun')) AS v(h, n);
SELECT is(pg_temp.msg(format('UPDATE ledger SET funds_holder_id = %L WHERE id = %L',
                             pg_temp.id('146b01'), pg_temp.id('146102'))), 'ok',
  'grand livre de facturation : non concerné');
SELECT is(pg_temp.msg(format($$UPDATE ledger SET scope_type = 'ORGANIZER', scope_id = %L
    WHERE id = %L$$, pg_temp.id('146b02'), pg_temp.id('146102'))), pg_temp.refus(),
  'facturation requalifiée en grand livre d''organisateur sans la plateforme : refusé');

-- ===== 3. Titulaire de la banque et des comptes PSP =============================================
CREATE FUNCTION pg_temp.new_acc(p_ledger text, p_code text, p_purpose text, p_owner uuid)
RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.msg(format($f$INSERT INTO account (operator_id, ledger_id, code, family, purpose,
      owner_party_id, normal_side) VALUES (%L, %L, %L, 'ASSET', %L, %L, 'D')$f$,
      pg_temp.id('146a01'), pg_temp.id(p_ledger), p_code, p_purpose, p_owner))
$$;
SELECT is(pg_temp.new_acc('146101', c, p, o), pg_temp.refus(),
          c || ' tenu par ' || n || ' : refusé')
  FROM (VALUES ('A-BANQUE', 'BANK'), ('A-PSP-WAVE', 'PSP')) AS a(c, p),
       (VALUES (pg_temp.id('146b01'), 'l''organisateur'), (pg_temp.id('146a01'), 'le prestataire'),
               (pg_temp.id('146b02'), 'un tiers'), (NULL::uuid, 'personne')) AS b(o, n);
SELECT is(pg_temp.new_acc('146101', c, p, pg_temp.id('146b01')), pg_temp.refus(),
          'contournement par ' || n || ' : refusé')
  FROM (VALUES ('A-BANQUE', 'CASH_DESK', 'le purpose de A-BANQUE'),
               ('A-PSP-WAVE', 'CASH_TRANSIT', 'le purpose de A-PSP-WAVE'),
               ('A-AUTRE-BANQUE', 'BANK', 'le code d''un compte BANK'),
               ('A-AUTRE-PSP', 'PSP', 'le code d''un compte PSP')) AS v(c, p, n);
SELECT is(pg_temp.new_acc('146101', c, p, pg_temp.id('146a00')), 'ok', 
          c || ' à la plateforme : accepté')
  FROM (VALUES ('A-BANQUE', 'BANK'), ('A-PSP-WAVE', 'PSP')) AS v(c, p);
SELECT is(pg_temp.new_acc('146101', c, p, pg_temp.id('146b01')), 'ok',
          c || ' au détenteur du guichet : accepté')
  FROM (VALUES ('A-CAISSE-S1', 'CASH_DESK'), ('A-AUTRE-WAVE', 'OTHER_PAYMENT'),
               ('A-TRANSIT', 'CASH_TRANSIT')) AS v(c, p);
SELECT is(pg_temp.msg(format($$UPDATE account SET owner_party_id = %L
    WHERE ledger_id = %L AND code = %L$$, pg_temp.id('146b01'), pg_temp.id('146101'), c)),
  pg_temp.refus(), c || ' : changement de titulaire après coup refusé')
  FROM (VALUES ('A-BANQUE'), ('A-PSP-WAVE')) AS v(c);
SELECT is(pg_temp.msg(format($$UPDATE account SET %s
    WHERE ledger_id = %L AND code = 'A-CAISSE-S1'$$,
    s, pg_temp.id('146101'))), pg_temp.refus(),
  'compte de l''organisateur devenant ' || n || ' : refusé')
  FROM (VALUES ($$purpose = 'PSP'$$, 'PSP par purpose'), ($$code = 'A-PSP-OM'$$, 'PSP par code'))
       AS v(s, n);
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
VALUES (pg_temp.id('146103'), pg_temp.id('146a01'), 'OPERATOR_BILLING', pg_temp.id('146b02'), 'XOF',
        pg_temp.id('146a01'), pg_temp.id('146a01'));
SELECT is(pg_temp.new_acc('146103', 'A-BANQUE', 'BANK', pg_temp.id('146a01')), 'ok',
  'banque d''un grand livre de facturation : non concernée');
SELECT is(pg_temp.msg(format($$UPDATE account SET ledger_id = %L
    WHERE ledger_id = %L AND code = 'A-BANQUE'$$, pg_temp.id('146101'), pg_temp.id('146103'))),
  pg_temp.refus(), 'banque du prestataire déplacée vers un grand livre d''organisateur : refusé');
SELECT is(pg_temp.msg(format($$UPDATE ledger SET scope_type = 'ORGANIZER', funds_holder_id = %L
    WHERE id = %L$$, pg_temp.id('146a00'), pg_temp.id('146103'))), pg_temp.refus(),
  'facturation requalifiée en gardant une banque du prestataire : refusé');

-- ===== 4. Chemins réels sous le rôle applicatif =================================================
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name) VALUES
 (pg_temp.id('146e01'), pg_temp.id('146a01'), 'https://idp.test', 's146e01', 'c@test', 'Caissier'),
 (pg_temp.id('146e02'), pg_temp.id('146a01'), 'https://idp.test', 's146e02', 'o@test', 'Admin'),
 (pg_temp.id('146e03'), pg_temp.id('146a01'), 'https://idp.test', 's146e03', 'v@test', 'Valideur');
INSERT INTO role_assignment (user_id, operator_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('146e01'), pg_temp.id('146a01'), 'CASHIER', 'EVENT', pg_temp.id('146d01'), NULL),
 (pg_temp.id('146e02'), pg_temp.id('146a01'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('146b01'),
  NULL);
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
VALUES (pg_temp.id('146f01'), pg_temp.id('146a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('146d01'),
        'C0146-01');
INSERT INTO psp_configuration (psp_configuration_id, operator_id, organizer_id, method, provider,
  holder_party_id, secret_ref, compliance_ref, status, valid_from, created_by, approved_by,
  activated_at)
VALUES (pg_temp.id('146701'), pg_temp.id('146a01'), pg_temp.id('146b01'), 'WAVE', 'WAVE',
  pg_temp.id('146a00'), 'psp/' || pg_temp.id('146a00') || '/cfg', 'AVIS-146', 'ACTIVE',
  now() - interval '1 hour', pg_temp.id('146e02'), pg_temp.id('146e03'), now());

CREATE FUNCTION pg_temp.lg(p_event text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p_event) $$;
SELECT pg_temp.op();
SET LOCAL ROLE cashless_app;
SELECT is(current_user::text, 'cashless_app', 'chemins suivants joués sous cashless_app');
SELECT lives_ok(format('SELECT open_event_ledger(%L)', pg_temp.id(e)),
                'cashless_app : ouverture du grand livre ' || e)
  FROM (VALUES ('146d01'), ('146d02')) AS v(e);
SELECT is((SELECT owner_party_id FROM account WHERE ledger_id = pg_temp.lg('146d01')
              AND code = 'A-BANQUE'), pg_temp.id('146a00'), 'A-BANQUE ouverte à la plateforme');
SELECT lives_ok(format('SELECT open_cash_session(%L, %L)', pg_temp.id('146f01'),
                       pg_temp.id('146e01')), 'cashless_app : ouverture d''une caisse');
SELECT is((SELECT owner_party_id FROM account WHERE ledger_id = pg_temp.lg('146d01')
              AND code = 'A-CAISSE-C0146-01'), pg_temp.id('146b01'),
  'caisse ouverte au détenteur du guichet');
SELECT lives_ok(format($$SELECT set_event_psp_selection(%L, 'WAVE', %L, %L)$$, pg_temp.id('146d02'),
    pg_temp.id('146701'), pg_temp.id('146e02')), 'cashless_app : choix d''une configuration PSP');
SELECT is((SELECT row(count(*), bool_and(owner_party_id = pg_temp.id('146a00')))::text FROM account
            WHERE ledger_id = pg_temp.lg('146d02') AND purpose = 'PSP'), '(3,t)',
  'le choix PSP ouvre les trois comptes à la plateforme');
SELECT is(pg_temp.new_ledger('ORGANIZER', pg_temp.id('146b02'), pg_temp.id('146b01')),
  pg_temp.refus(), 'cashless_app : grand livre tenu par l''organisateur refusé');
SELECT is(pg_temp.new_ledger('ORGANIZER', pg_temp.id('146b02'), pg_temp.id('146a00')), 'ok',
  'cashless_app : la partie plateforme est lisible sous RLS (grand livre accepté)');
SELECT is(pg_temp.msg(format($$INSERT INTO account (operator_id, ledger_id, code, family, purpose,
    owner_party_id, normal_side) VALUES (%L, %L, 'A-BANQUE-2', 'ASSET', 'BANK', %L, 'D')$$,
    pg_temp.id('146a01'), pg_temp.lg('146d01'), pg_temp.id('146b01'))), pg_temp.refus(),
  'cashless_app : banque au nom de l''organisateur refusée');
SELECT is(pg_temp.code(format('UPDATE ledger SET funds_holder_id = %L WHERE id = %L',
    pg_temp.id('146b01'), pg_temp.lg('146d01'))), '42501',
  'cashless_app : changer le titulaire du grand livre refusé');
SELECT is(pg_temp.code(format($$UPDATE account SET owner_party_id = %L
    WHERE ledger_id = %L AND code = %L$$, pg_temp.id('146b01'), pg_temp.lg(e), c)), '42501',
  'cashless_app : changer le titulaire de ' || c || ' refusé')
  FROM (VALUES ('146d01', 'A-BANQUE'), ('146d02', 'A-PSP-WAVE')) AS v(e, c);
SELECT is(pg_temp.code($$INSERT INTO party (kind, legal_name)
    VALUES ('PLATFORM', 'Fausse')$$),
  '42501', 'cashless_app : impossible de se fabriquer une partie plateforme');
RESET ROLE;

SELECT is((SELECT prosecdef FROM pg_proc WHERE proname = f), false, f || ' : SECURITY INVOKER')
  FROM (VALUES ('ledger_platform_holder_guard'), ('account_platform_holder_guard')) AS v(f);
SELECT is((SELECT proconfig::text FROM pg_proc WHERE proname = f),
          '{"search_path=public, pg_temp"}', f || ' : search_path fixé')
  FROM (VALUES ('ledger_platform_holder_guard'), ('account_platform_holder_guard')) AS v(f);

SELECT * FROM finish();
ROLLBACK;
