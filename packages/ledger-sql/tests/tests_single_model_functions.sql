-- Modèle unique, fonctions et vues sans double cas (migration 0147, mission MU, lot WP07 ;
-- FR-003, FR-004, C-001, C-002 ; ADR-407, ADR-397) — pgTAP, écrit à la main.
-- A FAIRE RELIRE PAR UNE PERSONNE : droits d'appel du versement.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
\ir _platform_party.sql
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE ROLE t147_app IN ROLE cashless_app;

-- 1. Plus rien ne lit le modèle des fonds.
SELECT is((SELECT string_agg(p.proname, ', ' ORDER BY p.proname) FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.prokind IN ('f', 'p')
              AND pg_get_functiondef(p.oid) ~ 'funds_model|LEGACY'),
  NULL, 'aucune fonction ne cite funds_model ni LEGACY');
SELECT is((SELECT string_agg(viewname, ', ' ORDER BY viewname) FROM pg_views
            WHERE schemaname = 'public' AND definition ~ 'funds_model|LEGACY'),
  NULL, 'aucune vue ne cite funds_model ni LEGACY');
SELECT is((SELECT count(*)::int FROM pg_class
            WHERE relname IN ('platform_cash_position', 'desk_debt', 'issuance_coverage',
                              'operator_payout_justification',
                              'operator_payout_justification_detail')
              AND reloptions @> ARRAY['security_invoker=true']), 5,
  'les cinq vues sont security_invoker');

-- 2. Données : un événement réglé (versement unique préparé) et un grand livre de facturation.
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('147a01'), 'OPERATOR', 'Prestataire 0147', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('147b01'), 'ORGANIZER', pg_temp.id('147a01'), 'Organisateur 0147', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('147d01'), 'SN', 147001, '2026-01-01', 'ORGANIZER');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(o), 'https://idp.test', 's' || u, u || '@test', u
  FROM (VALUES ('147c01', NULL), ('147c02', NULL), ('147c04', '147a01'),
               ('147c05', '147a01')) v(u, o);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
  (pg_temp.id('147c01'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
  (pg_temp.id('147c02'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
  (pg_temp.id('147c04'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('147a01'), NULL),
  (pg_temp.id('147c05'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('147b01'), NULL);
SELECT set_config('app.operator_id', pg_temp.id('147a01')::text, true);
ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- montage (annulé par ROLLBACK)
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status, ends_at)
VALUES (pg_temp.id('147e01'), pg_temp.id('147a01'), pg_temp.id('147b01'), 'Événement 0147', 'XOF',
        'Africa/Dakar', pg_temp.id('147d01'), 'ORGANIZER', 'SETTLING',
        '2026-01-02 22:00+00');
INSERT INTO closing_step (operator_id, event_id, step, status, done_by)
SELECT pg_temp.id('147a01'), pg_temp.id('147e01'), x, 'NOT_APPLICABLE', pg_temp.id('147c04')
  FROM unnest(ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES', 'OPERATOR_FEE',
                    'PLATFORM_FEE']) x;
INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id,
                                  changed_at)
VALUES (pg_temp.id('147a01'), pg_temp.id('147e01'), 'RECONCILING', 'SETTLING',
        pg_temp.id('147c04'), '2026-01-02 23:00+00');
SELECT open_event_ledger(pg_temp.id('147e01'));
CREATE FUNCTION pg_temp.lg() RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id('147e01') $$;
CREATE FUNCTION pg_temp.acc(p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg() AND code = p_code $$;
SELECT post_transaction(pg_temp.lg(), 'ADJUSTMENT', 'f1', clock_timestamp(), 'BACKOFFICE',
  jsonb_build_array(
    jsonb_build_object('account_id', pg_temp.acc('S-ATTENTE'), 'amount', 700),
    jsonb_build_object('account_id', pg_temp.acc('L-OPE-CASSE'), 'amount', -700)),
  pg_temp.id('147e01'), NULL, pg_temp.id('147c04'), pg_temp.id('147c05'));
SELECT ops_prepare_due_payouts(NULL);

-- Grand livre de facturation : argent au nom du prestataire, une écriture et un versement préparé.
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
VALUES (pg_temp.id('147f01'), pg_temp.id('147a01'), 'OPERATOR_BILLING', pg_temp.id('147a01'),
        'XOF', pg_temp.id('147a01'), pg_temp.id('147a01'));
INSERT INTO account (id, operator_id, ledger_id, code, family, purpose, owner_party_id,
                     normal_side, allow_negative, hot)
SELECT pg_temp.id(i), pg_temp.id('147a01'), pg_temp.id('147f01'), c, f::account_family, p,
       pg_temp.id('147a01'), s, true, false
  FROM (VALUES ('147f11', 'A-BANQUE', 'ASSET', 'BANK', 'D'),
               ('147f12', 'L-OPE-VERS', 'CLAIM', 'OPE_VERS', 'D')) v(i, c, f, p, s);
SELECT post_transaction(pg_temp.id('147f01'), 'ADJUSTMENT', 'b1', clock_timestamp(), 'BACKOFFICE',
  jsonb_build_array(
    jsonb_build_object('account_id', pg_temp.id('147f11'), 'amount', 50),
    jsonb_build_object('account_id', pg_temp.id('147f12'), 'amount', -50)),
  NULL, NULL, pg_temp.id('147c04'), pg_temp.id('147c05'));
INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status, initiated_by,
                    initiated_at, origin_account_id, due_date, prepared_at, prepared_by_system)
VALUES (pg_temp.id('147a01'), pg_temp.id('147f01'), pg_temp.id('147a01'), 50, 'BANK_TRANSFER',
        'PREPARED', pg_temp.id('147c04'), clock_timestamp(), pg_temp.id('147f12'), current_date,
        clock_timestamp(), true);
-- Un échec de facturation ne doit pas non plus entrer dans le justificatif détaillé.
INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status, initiated_by,
                    approved_by, initiated_at, initiated_tx_id, settled_tx_id, settled_at,
                    origin_account_id, failure_reason, confirmed_by, confirmed_at, due_date,
                    prepared_at, prepared_by_system)
SELECT y.operator_id, y.ledger_id, y.beneficiary_id, 50, y.method, 'FAILED', y.initiated_by,
       pg_temp.id('147c05'), y.initiated_at, t.id, t.id, clock_timestamp(), y.origin_account_id,
       'm', pg_temp.id('147c05'), clock_timestamp(), y.due_date, y.prepared_at, true
  FROM payout y, journal_transaction t
 WHERE y.ledger_id = pg_temp.id('147f01') AND t.ledger_id = y.ledger_id;

SELECT set_eq(
  $$ SELECT 'position' v, ledger_id FROM platform_cash_position
     UNION SELECT 'dette', ledger_id FROM desk_debt
     UNION SELECT 'couverture', ledger_id FROM issuance_coverage
     UNION SELECT 'justificatif', ledger_id FROM operator_payout_justification
     UNION SELECT 'detail', ledger_id FROM operator_payout_justification_detail $$,
  $$ SELECT v, pg_temp.lg()
       FROM unnest(ARRAY['position', 'dette', 'couverture', 'justificatif', 'detail']) v $$,
  'les cinq vues montrent l''événement, jamais le grand livre OPERATOR_BILLING');

-- 3. FR-004 : depuis cashless_app, une personne seule ne règle aucun versement.
SELECT is((SELECT string_agg(p.proname, ', ' ORDER BY p.proname) FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace
              AND p.prosrc ~ 'settle_payout_core'
              AND has_function_privilege('cashless_app', p.oid, 'EXECUTE')),
  'validate_payout_result', 'une seule fonction ouverte à cashless_app atteint le noyau');
-- Toute fonction ouverte à cashless_app qui nomme le versement est appelée plus bas.
SELECT is((SELECT string_agg(p.proname, ', ' ORDER BY p.proname) FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.prosrc ~* '\mpayout\M'
              AND p.prorettype <> 'trigger'::regtype
              AND has_function_privilege('cashless_app', p.oid, 'EXECUTE')),
  'block_payout, enter_payout_result, import_statement_lines, post_transaction, '
  'reject_payout_result, settle_payout, unblock_payout, validate_payout, validate_payout_result',
  'liste fermée des fonctions ouvertes qui nomment le versement');
-- post_transaction n'entre dans cette liste que par les clés et les types qu'elle nomme : son corps
-- ne lit ni n'écrit aucune table payout ou payout_*.
SELECT is((SELECT bool_or(p.prosrc ~*
              '\m(update|into|from|join)\s+(only\s+)?("?public"?\s*\.\s*)?"?payout(_\w+)?\M')
             FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'post_transaction'),
  false, 'post_transaction ne lit ni n''écrit la table payout');
SELECT ok(NOT has_table_privilege('cashless_app', 'payout', 'INSERT, UPDATE, DELETE'),
  'cashless_app n''écrit pas la table payout');

CREATE TEMP TABLE po AS SELECT id FROM payout WHERE ledger_id = pg_temp.lg();
GRANT SELECT ON po TO PUBLIC;
CREATE FUNCTION pg_temp.pid() RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM po $$;
CREATE FUNCTION pg_temp.solo(p text) RETURNS text LANGUAGE sql AS
  $$ SELECT pg_temp.code('SELECT ' || p) $$;
SET LOCAL SESSION AUTHORIZATION t147_app;
-- Le même administrateur de la plateforme fait tout ce que la base lui laisse faire.
SELECT is(pg_temp.solo($$block_payout(pg_temp.pid(), 'x', pg_temp.id('147c01'))$$), NULL,
  'bloquer : sans effet sur l''argent');
SELECT is(pg_temp.solo($$unblock_payout(pg_temp.pid(), pg_temp.id('147c01'))$$), NULL,
  'débloquer');
SELECT is(pg_temp.solo($$validate_payout(pg_temp.pid(), pg_temp.id('147c01'))$$), NULL,
  'valider : INITIATED, rien n''est réglé');
SELECT is(pg_temp.solo($$settle_payout(pg_temp.pid(), 'CONFIRMED', 'R', NULL,
  pg_temp.id('147c02'))$$), 'CL098', 'settle_payout CONFIRMED refusé');
SELECT is(pg_temp.solo($$settle_payout(pg_temp.pid(), 'FAILED', NULL, 'm',
  pg_temp.id('147c02'))$$), 'CL098', 'settle_payout FAILED refusé');
SELECT is(pg_temp.solo($$validate_payout_result(pg_temp.pid(), 1, pg_temp.id('147c01'))$$),
  'CL098', 'rien de saisi : rien à valider');
SELECT is(pg_temp.solo($$enter_payout_result(pg_temp.pid(), 'CONFIRMED', 'R', NULL,
  pg_temp.id('147c01'))$$), NULL, 'saisir');
SELECT is(pg_temp.solo($$validate_payout_result(pg_temp.pid(), 1, pg_temp.id('147c01'))$$),
  'CL099', 'valider sa propre saisie : refusé');
SELECT is(pg_temp.solo($$reject_payout_result(pg_temp.pid(), 'motif', 1,
  pg_temp.id('147c01'))$$), NULL, 'refuser la saisie : rien n''est réglé');
SELECT is(pg_temp.solo($$import_statement_lines(NULL, NULL)$$) IS NOT NULL, true,
  'import de relevé : ne règle aucun versement');
SELECT is(pg_temp.solo($$settle_payout_core(pg_temp.pid(), 'CONFIRMED', 'R', NULL,
  pg_temp.id('147c01'))$$), '42501', 'le noyau n''est pas exécutable');
-- 0164 (ADR-448) : post_transaction nomme le versement (clés réservées) ; seule, elle n'en solde
-- aucun : écriture sous la clé même du résultat, contrôle au COMMIT forcé.
SELECT is(pg_temp.code($q$DO $d$ BEGIN
    PERFORM post_transaction(pg_temp.lg(), 'PAYOUT_CONFIRMED',
      'payout:' || pg_temp.pid() || ':settle', clock_timestamp(), 'ONLINE',
      (SELECT jsonb_agg(jsonb_build_object('account_id', a.id,
                'amount', CASE a.code WHEN 'L-VERS-ENCOURS' THEN -1 ELSE 1 END))
         FROM account a
        WHERE a.ledger_id = pg_temp.lg() AND a.code IN ('L-VERS-ENCOURS', 'A-BANQUE')));
    SET CONSTRAINTS payout_entry_guard IMMEDIATE; END $d$$q$), 'CL001',
  'post_transaction seule ne solde aucun versement');
RESET SESSION AUTHORIZATION;
SELECT is((SELECT status || '|' || coalesce(settled_tx_id::text, '-') FROM payout
            WHERE id = pg_temp.pid()), 'INITIATED|-', 'le versement n''est pas réglé');
-- Le propriétaire non plus ne passe pas par l'ancien règlement direct.
SELECT is(pg_temp.code($$SELECT settle_payout(pg_temp.pid(), 'CONFIRMED', 'R', NULL,
  pg_temp.id('147c02'))$$), 'CL098', 'settle_payout : refus quel que soit l''appelant');
SELECT is(pg_temp.code($$SELECT settle_payout(pg_temp.id('147fff'), 'CONFIRMED', 'R', NULL,
  pg_temp.id('147c02'))$$), 'P0002', 'versement inconnu : introuvable, comme avant');

SELECT * FROM finish();
ROLLBACK;
