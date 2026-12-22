-- Versement unique préparé par le système, validé par la plateforme (migration 0140, mission RS,
-- lot WP14 ; SPEC §11.4 ; ADR-397, ADR-413, ADR-411) — pgTAP, écrit à la main.
-- Tests de borne de l'écart accepté OP-N378 (ADR-413) : validation refusée à toute personne qui
-- n'est pas PLATFORM_ADMIN et au-delà du justificatif ; préparation refusée à toute personne ;
-- résultat jamais validé par la personne qui l'a saisi.
-- A FAIRE RELIRE PAR UNE PERSONNE : les droits attendus sont la source de vérité de la mission.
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
CREATE ROLE t140_app IN ROLE cashless_app;
CREATE ROLE t140_maint IN ROLE cashless_maint;
CREATE ROLE t140_plat IN ROLE cashless_platform;

-- 1. Données --------------------------------------------------------------------------------------
INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code) VALUES
  (pg_temp.id('14a01'), 'OPERATOR', 'Prestataire A 0140', 'SN'),
  (pg_temp.id('14a02'), 'OPERATOR', 'Prestataire B 0140', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
  (pg_temp.id('14b01'), 'ORGANIZER', pg_temp.id('14a01'), 'Organisateur A', 'SN'),
  (pg_temp.id('14b02'), 'ORGANIZER', pg_temp.id('14a02'), 'Organisateur B', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('14d01'), 'SN', 140001, '2026-01-01', 'ORGANIZER');
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(o), 'https://idp.test', 's' || u, u || '@test', u
  FROM (VALUES ('14c01', NULL), ('14c02', NULL), ('14c03', NULL), ('14c04', '14a01'),
               ('14c05', '14a01')) v(u, o);
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
  (pg_temp.id('14c01'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
  (pg_temp.id('14c02'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
  (pg_temp.id('14c03'), 'PLATFORM_ADMIN', 'PLATFORM', NULL, NULL),
  (pg_temp.id('14c04'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('14a01'), NULL),
  (pg_temp.id('14c05'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('14b01'), NULL);
SELECT set_config('app.operator_id', pg_temp.id('14a01')::text, true);
INSERT INTO contract (id, operator_id, kind, counterparty_id, valid_from, offline_loss_bearer,
                      cash_diff_bearer, breakage_organizer_bps, payout_delay, payout_day_type)
VALUES (pg_temp.id('14f01'), pg_temp.id('14a01'), 'OPERATOR_ORGANIZER', pg_temp.id('14b01'),
        '2026-01-01', 'OPERATOR', 'OPERATOR', 5000, 1, 'CALENDAR');
SELECT is(pg_temp.code($$INSERT INTO contract (operator_id, kind, counterparty_id, version,
    valid_from, offline_loss_bearer, cash_diff_bearer, breakage_organizer_bps, payout_delay)
  VALUES (pg_temp.id('14a01'), 'OPERATOR_ORGANIZER', pg_temp.id('14b01'), 2, '2026-01-02',
          'OPERATOR', 'OPERATOR', 5000, 31)$$), 'CL001',
  'délai au-delà de payout_delay_max (30) refusé');
SELECT is((SELECT default_payout_delay || '|' || default_payout_day_type || '|' || payout_delay_max
             FROM jurisdiction_profile WHERE id = pg_temp.id('14d01')), '3|BUSINESS|30',
  'profil : 3 jours ouvrés, 30 au plus par défaut');

ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- fixtures (annulé par ROLLBACK)
-- e01 défaut du profil ; e02 contrat (1 jour calendaire) ; e03 réglé tard ; e04 LEGACY ;
-- e05 pas encore réglé ; e06 pas encore dû ; e07 droits nuls ; e08 droits négatifs ;
-- e09 (prestataire B) ; e10 redevance.
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status, funds_model, ends_at, contract_id)
SELECT pg_temp.id(e), pg_temp.id(o), pg_temp.id(g), 'Événement ' || e, 'XOF', 'Africa/Dakar',
       pg_temp.id('14d01'), 'ORGANIZER', 'ORGANIZER', s::event_status, m, t::timestamptz,
       pg_temp.id(c)
  FROM (VALUES
   ('14e01', '14a01', '14b01', 'SETTLING', 'PLATFORM', '2026-01-02 22:00+00', NULL),
   ('14e02', '14a01', '14b01', 'SETTLING', 'PLATFORM', '2026-01-02 22:00+00', '14f01'),
   ('14e03', '14a01', '14b01', 'SETTLING', 'PLATFORM', '2026-01-02 22:00+00', NULL),
   ('14e04', '14a01', '14b01', 'SETTLING', 'LEGACY',   '2026-01-02 22:00+00', NULL),
   ('14e05', '14a01', '14b01', 'LIVE',     'PLATFORM', '2026-01-02 22:00+00', NULL),
   ('14e06', '14a01', '14b01', 'SETTLING', 'PLATFORM', '2099-01-02 22:00+00', NULL),
   ('14e07', '14a01', '14b01', 'SETTLING', 'PLATFORM', '2026-01-02 22:00+00', NULL),
   ('14e08', '14a01', '14b01', 'SETTLING', 'PLATFORM', '2026-01-02 22:00+00', NULL),
   ('14e09', '14a02', '14b02', 'SETTLING', 'PLATFORM', '2026-01-02 22:00+00', NULL),
   ('14e10', '14a01', '14b01', 'SETTLING', 'PLATFORM', '2026-01-02 22:00+00', NULL),
   ('14e11', '14a01', '14b01', 'SETTLING', 'PLATFORM', '2026-01-02 22:00+00', NULL),
   ('14e12', '14a01', '14b01', 'SETTLING', 'PLATFORM', '2026-01-02 22:00+00', NULL))
   v(e, o, g, s, m, t, c);
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('14d02'), 'SN', 140002, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status, funds_model, ends_at)
VALUES (pg_temp.id('14e15'), pg_temp.id('14a01'), pg_temp.id('14b01'), 'Événement 14e15', 'XOF',
        'Africa/Dakar', pg_temp.id('14d02'), 'ORGANIZER', 'ORGANIZER', 'LIVE', 'PLATFORM',
        '2026-01-02 22:00+00');
-- Les six étapes de clôture (SPEC §12.1) ; e11 et e12 : PLATFORM_FEE manque.
CREATE FUNCTION pg_temp.steps(p text, p_step text[]) RETURNS void LANGUAGE sql AS $$
  INSERT INTO closing_step (operator_id, event_id, step, status, done_by)
  SELECT e.operator_id, e.id, x, 'NOT_APPLICABLE', pg_temp.id('14c04')
    FROM event e, unnest(p_step) x WHERE e.id = pg_temp.id(p)
$$;
SELECT pg_temp.steps(e, ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES',
    'OPERATOR_FEE']) FROM unnest(ARRAY['14e01', '14e02', '14e03', '14e04', '14e05', '14e06',
    '14e07', '14e08', '14e09', '14e10', '14e11', '14e12']) e;
SELECT pg_temp.steps(e, ARRAY['PLATFORM_FEE']) FROM unnest(ARRAY['14e01', '14e02', '14e03',
    '14e04', '14e05', '14e06', '14e07', '14e08', '14e09', '14e10']) e;
INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id,
                                  changed_at)
SELECT e.operator_id, e.id, 'RECONCILING', 'SETTLING', pg_temp.id('14c04'),
       CASE e.id WHEN pg_temp.id('14e03') THEN '2026-01-20 10:00+00'::timestamptz
                 ELSE '2026-01-02 23:00+00' END
  FROM event e WHERE e.status = 'SETTLING' AND e.name LIKE 'Événement 14e%';

CREATE FUNCTION pg_temp.lg(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p) $$;
CREATE FUNCTION pg_temp.acc(p text, p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg(p) AND code = p_code $$;
-- Ajustement à deux personnes : p_code est crédité de p_amount (droit), contre S-ATTENTE.
CREATE FUNCTION pg_temp.fund(p text, p_code text, p_amount bigint, p_key text) RETURNS void
LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(p), 'ADJUSTMENT', p_key, clock_timestamp(), 'BACKOFFICE',
    jsonb_build_array(
      jsonb_build_object('account_id', pg_temp.acc(p, 'S-ATTENTE'), 'amount', p_amount),
      jsonb_build_object('account_id', pg_temp.acc(p, p_code), 'amount', -p_amount)),
    pg_temp.id(p), NULL, pg_temp.id('14c04'), pg_temp.id('14c05'))
$$;
SELECT open_event_ledger(pg_temp.id(e)) FROM unnest(ARRAY['14e01', '14e02', '14e03', '14e04',
  '14e05', '14e06', '14e07', '14e08', '14e10', '14e11', '14e12', '14e15']) e;
SELECT set_config('app.operator_id', pg_temp.id('14a02')::text, true);
SELECT open_event_ledger(pg_temp.id('14e09'));
SELECT pg_temp.fund('14e09', 'L-OPE-CASSE', 90, 'f9');
SELECT set_config('app.operator_id', pg_temp.id('14a01')::text, true);
SELECT pg_temp.fund(e, 'L-OPE-CASSE', 700, 'f1') FROM unnest(ARRAY['14e02', '14e03', '14e04',
  '14e05', '14e06']) e;
SELECT pg_temp.fund('14e01', 'L-OPE-CASSE', 700, 'f1');
SELECT pg_temp.fund('14e01', 'L-ORG-PLACE', 300, 'f2');
SELECT pg_temp.fund('14e01', 'L-PLT-REDEV', 50, 'f3');
SELECT pg_temp.fund('14e07', 'L-PLT-REDEV', 50, 'f3');
SELECT pg_temp.fund('14e08', 'L-ORG-PROMO', -40, 'f1');
SELECT pg_temp.fund('14e10', 'L-PLT-REDEV', 118, 'f1');
SELECT pg_temp.fund(e, 'L-OPE-CASSE', 700, 'f1') FROM unnest(ARRAY['14e11', '14e12']) e;
SELECT pg_temp.fund('14e15', 'L-LEGAL-CASSE', 90, 'f1');
SELECT pg_temp.fund(e, 'A-BANQUE', -20000, 'bank')
  FROM unnest(ARRAY['14e01', '14e03', '14e07', '14e10', '14e15']) e;

-- 2. Jours fermés et date due ---------------------------------------------------------------------
INSERT INTO closed_day (id, country_code, kind, weekday, label, created_by) VALUES
  (pg_temp.id('14901'), 'SN', 'WEEKLY', 6, 'Samedi', pg_temp.id('14c01')),
  (pg_temp.id('14902'), 'SN', 'WEEKLY', 7, 'Dimanche', pg_temp.id('14c01'));
SELECT is(payout_due_date(pg_temp.id('14e01')), '2026-01-07'::date,
  'fin un vendredi, 3 jours ouvrés, week-end fermé : mercredi');
SELECT is(payout_due_date(pg_temp.id('14e02')), '2026-01-03'::date,
  'jours calendaires (contrat) tombant un jour fermé : ce jour-là');
SELECT is(payout_due_date(pg_temp.id('14e03')), '2026-01-20'::date,
  'règlement plus tardif : date du règlement');
INSERT INTO closed_day (id, country_code, kind, on_date, label, created_by, operator_id) VALUES
  (pg_temp.id('14903'), 'SN', 'DATED', '2026-01-06', 'Fête maison', pg_temp.id('14c04'),
   pg_temp.id('14a01'));
SELECT is(payout_due_date(pg_temp.id('14e01')), '2026-01-08'::date,
  'un jour fermé du prestataire dans l''intervalle : jeudi');
SELECT is(payout_due_date(pg_temp.id('14e09')), '2026-01-07'::date,
  'le jour fermé d''un prestataire ne touche pas les autres');

-- 3. Préparation ----------------------------------------------------------------------------------
CREATE TEMP TABLE before AS
  SELECT (SELECT count(*) FROM posting) AS p, (SELECT count(*) FROM journal_transaction) AS j;
CREATE FUNCTION pg_temp.po(p text) RETURNS payout LANGUAGE sql AS
  $$ SELECT x FROM payout x WHERE ledger_id = pg_temp.lg(p) ORDER BY prepared_at DESC LIMIT 1 $$;
SET LOCAL SESSION AUTHORIZATION t140_maint;
SELECT is(pg_typeof(ops_prepare_due_payouts('2026-01-03 00:00+00'))::text, 'integer',
  'ops_prepare_due_payouts ne rend qu''un entier');
RESET SESSION AUTHORIZATION;
SELECT is((SELECT count(*)::int FROM payout WHERE ledger_id = pg_temp.lg('14e01')), 0,
  'rien avant la date due');
SELECT is((SELECT count(*)::int FROM payout WHERE ledger_id = pg_temp.lg('14e02')), 1,
  'e02 préparé à sa date');
SET LOCAL SESSION AUTHORIZATION t140_maint;
SELECT ok(ops_prepare_due_payouts(NULL) > 0, 'préparation à l''heure du serveur');
SELECT is(ops_prepare_due_payouts(NULL), 0, 'second appel : rien de plus');
SELECT is(ops_prepare_due_payouts('2100-01-01 00:00+00'), 0,
  'une date future est ramenée à l''heure du serveur (e06 non préparé)');
SELECT is(pg_temp.code($$SELECT amount FROM payout$$), '42501',
  'cashless_maint ne lit aucun montant');
SELECT is(pg_temp.code($$SELECT * FROM operator_payout_justification$$), '42501',
  'cashless_maint ne lit pas le justificatif');
SELECT is(pg_temp.code($$SELECT validate_payout(gen_random_uuid(), gen_random_uuid())$$), '42501',
  'cashless_maint ne valide pas');
RESET SESSION AUTHORIZATION;
SELECT is((SELECT count(*)::int FROM payout WHERE ledger_id = pg_temp.lg('14e01')), 1,
  'deux appels : un seul versement');
SELECT is((SELECT status || '|' || amount || '|' || (beneficiary_id = pg_temp.id('14a01'))::text
              || '|' || due_date || '|' || method || '|' || coalesce(approved_by::text, '-')
              || '|' || prepared_by_system FROM pg_temp.po('14e01')),
  'PREPARED|1000|true|2026-01-08|BANK_TRANSFER|-|true',
  'PREPARED, bénéficiaire prestataire, montant = droits hors plateforme, date due');
SELECT is((SELECT string_agg(e, ' ' ORDER BY e) FROM unnest(ARRAY['14e04', '14e05', '14e06',
            '14e07', '14e08']) e
            WHERE EXISTS (SELECT 1 FROM payout WHERE ledger_id = pg_temp.lg(e))), NULL,
  'rien pour LEGACY, avant SETTLING, avant la date, pour un montant nul ou négatif');
SELECT is((SELECT p || '|' || j FROM before),
  (SELECT count(*) || '|' || (SELECT count(*) FROM journal_transaction) FROM posting),
  'la préparation n''écrit rien au grand livre');
SELECT is((SELECT count(*)::int FROM operator_payout_justification
            WHERE payout_id = (pg_temp.po('14e01')).id), 2,
  'justificatif d''un versement préparé : un compte par droit');
SELECT is(pg_temp.code($$INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method,
    status, initiated_by, due_date, prepared_at, prepared_by_system)
  SELECT operator_id, ledger_id, beneficiary_id, 1, method, 'PREPARED', initiated_by, due_date,
         prepared_at, true FROM pg_temp.po('14e01')$$), '23505',
  'un seul versement ouvert par événement et bénéficiaire');

-- Personne d'autre que le système ne prépare.
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is(pg_temp.code($$SELECT ops_prepare_due_payouts(now())$$), '42501',
  'cashless_app ne prépare pas');
RESET SESSION AUTHORIZATION;
SET LOCAL SESSION AUTHORIZATION t140_plat;
SELECT is(pg_temp.code($$SELECT ops_prepare_due_payouts(now())$$), '42501',
  'cashless_platform ne prépare pas');
RESET SESSION AUTHORIZATION;

-- Le montant préparé est relu quand le justificatif change.
SELECT pg_temp.fund('14e02', 'L-ORG-PLACE', 25, 'f4');
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is(pg_temp.code(format($$SELECT validate_payout(%L, %L)$$, (SELECT id FROM payout
    WHERE ledger_id = pg_temp.lg('14e02')), pg_temp.id('14c01'))), 'CL055',
  'justificatif différent du montant préparé : validation refusée');
RESET SESSION AUTHORIZATION;
SELECT pg_temp.fund('14e02', 'L-ORG-PROMO', -100, 'f5');
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is(pg_temp.code(format($$SELECT validate_payout(%L, %L)$$, (SELECT id FROM payout
    WHERE ledger_id = pg_temp.lg('14e02')), pg_temp.id('14c01'))), 'CL055',
  'montant supérieur au justificatif : refusé');
RESET SESSION AUTHORIZATION;
SELECT is(ops_prepare_due_payouts(NULL), 1, 'le passage suivant relit le montant');
SELECT is((pg_temp.po('14e02')).amount, 625::bigint, 'montant relu : 625');

-- Les six étapes de clôture, à la préparation puis à la validation.
SELECT is((SELECT count(*)::int FROM payout
            WHERE ledger_id IN (pg_temp.lg('14e11'), pg_temp.lg('14e12'))), 0,
  'étape de clôture manquante : rien n''est préparé');
SELECT pg_temp.steps('14e11', ARRAY['PLATFORM_FEE']);
SELECT is(ops_prepare_due_payouts(NULL), 1, 'la sixième étape faite : préparé');
SELECT is((pg_temp.po('14e11')).amount, 700::bigint, 'e11 préparé pour 700');
-- Ligne PREPARED posée à la main sur un événement sans ses six étapes, montant exact.
INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status, initiated_by,
                    initiated_at, origin_account_id, due_date, prepared_at, prepared_by_system)
SELECT operator_id, pg_temp.lg('14e12'), beneficiary_id, 700, method, 'PREPARED', initiated_by,
       initiated_at, pg_temp.acc('14e12', 'L-OPE-VERS'), due_date, prepared_at, true
  FROM pg_temp.po('14e11');
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is(pg_temp.code(format($$SELECT validate_payout(%L, %L)$$, (SELECT id FROM payout
    WHERE ledger_id = pg_temp.lg('14e12')), pg_temp.id('14c01'))), 'CL098',
  'étape de clôture manquante : validation refusée');
RESET SESSION AUTHORIZATION;
SELECT pg_temp.steps('14e12', ARRAY['PLATFORM_FEE']);
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is(pg_temp.code(format($$SELECT validate_payout(%L, %L)$$, (SELECT id FROM payout
    WHERE ledger_id = pg_temp.lg('14e12')), pg_temp.id('14c01'))), NULL,
  'les six étapes faites : validé');
RESET SESSION AUTHORIZATION;

-- 4. Validation, blocage --------------------------------------------------------------------------
CREATE TEMP TABLE ids AS SELECT e, (pg_temp.po(e)).id FROM unnest(ARRAY['14e01', '14e02', '14e03',
  '14e09']) e;
GRANT SELECT ON ids TO PUBLIC;
CREATE FUNCTION pg_temp.pid(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ids WHERE e = p $$;
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is(pg_temp.code($$SELECT validate_payout(pg_temp.pid('14e01'), pg_temp.id('14c04'))$$),
  'CL041', 'OP-N378 : OPERATOR_ADMIN ne valide pas');
SELECT is(pg_temp.code($$SELECT validate_payout(pg_temp.pid('14e01'), pg_temp.id('14c05'))$$),
  'CL041', 'OP-N378 : ORGANIZER_ADMIN ne valide pas');
SELECT is(pg_temp.code($$SELECT validate_payout(pg_temp.pid('14e01'), payout_system_actor())$$),
  '42501', 'le calcul interne n''est pas exécutable');
SELECT is(pg_temp.code($$SELECT validate_payout(pg_temp.pid('14e01'),
  '00000000-0000-0000-0000-000000000000')$$), 'CL041', 'OP-N378 : le système ne valide pas');
SELECT is(pg_temp.code($$SELECT validate_payout(pg_temp.pid('14e01'), NULL)$$), 'CL041',
  'OP-N378 : auteur requis');
SELECT is(pg_temp.code($$SELECT validate_payout(pg_temp.pid('14e09'), pg_temp.id('14c01'))$$),
  'P0002', 'validation hors du prestataire de la transaction : introuvable');
SELECT is(pg_temp.code($$SELECT block_payout(pg_temp.pid('14e01'), 'x', pg_temp.id('14c04'))$$),
  'CL041', 'le prestataire ne bloque pas');
SELECT is(pg_temp.code($$SELECT block_payout(pg_temp.pid('14e01'), '  ', pg_temp.id('14c01'))$$),
  'CL001', 'blocage : motif obligatoire');
SELECT is(pg_temp.code($$SELECT block_payout(pg_temp.pid('14e01'), repeat('m', 501),
  pg_temp.id('14c01'))$$), 'CL001', 'blocage : 500 caractères au plus');
SELECT is(pg_temp.code($$SELECT unblock_payout(pg_temp.pid('14e01'), pg_temp.id('14c01'))$$),
  'CL098', 'débloquer un versement non bloqué : refusé');
SELECT is((SELECT status || '|' || blocked_reason FROM block_payout(pg_temp.pid('14e01'),
  ' litige en cours ', pg_temp.id('14c01'))), 'BLOCKED|litige en cours', 'bloqué avec son motif');
SELECT is(pg_temp.code($$SELECT validate_payout(pg_temp.pid('14e01'), pg_temp.id('14c01'))$$),
  'CL098', 'un versement bloqué n''est pas validable');
SELECT is(pg_temp.code($$SELECT unblock_payout(pg_temp.pid('14e01'), pg_temp.id('14c04'))$$),
  'CL041', 'le prestataire ne débloque pas');
SELECT is((SELECT status || '|' || coalesce(blocked_reason, '-')
             FROM unblock_payout(pg_temp.pid('14e01'), pg_temp.id('14c02'))), 'PREPARED|-',
  'débloqué : retour à PREPARED');
SELECT is(pg_temp.code($$SELECT enter_payout_result(pg_temp.pid('14e01'), 'CONFIRMED', 'R', NULL,
  pg_temp.id('14c01'))$$), 'CL098', 'pas de résultat avant la validation');
SELECT is((SELECT status || '|' || amount || '|' || approved_by
             FROM validate_payout(pg_temp.pid('14e01'), pg_temp.id('14c01'))),
  'INITIATED|1000|' || pg_temp.id('14c01'), 'un PLATFORM_ADMIN valide : INITIATED');
SELECT is(pg_temp.code($$SELECT validate_payout(pg_temp.pid('14e01'), pg_temp.id('14c02'))$$),
  'CL098', 'validé une seule fois');
SELECT is(pg_temp.code($$SELECT block_payout(pg_temp.pid('14e01'), 'x', pg_temp.id('14c01'))$$),
  'CL098', 'un versement initié ne se bloque pas');
RESET SESSION AUTHORIZATION;
SELECT is((SELECT t.type || '|' || t.source || '|' || t.created_by || '|' || t.approved_by
             FROM payout p JOIN journal_transaction t ON t.id = p.initiated_tx_id
            WHERE p.id = pg_temp.pid('14e01')),
  'PAYOUT_INITIATED|BACKOFFICE|00000000-0000-0000-0000-000000000000|' || pg_temp.id('14c01'),
  'PAYOUT_INITIATED écrit : auteur système, valideur de la plateforme');
SELECT is((SELECT coalesce(-sum(amount), 0)::bigint FROM posting
            WHERE account_id = pg_temp.acc('14e01', 'L-VERS-ENCOURS')), 1000::bigint,
  'montant gelé dans L-VERS-ENCOURS');
SELECT is(ops_prepare_due_payouts(NULL), 0, 'rien de plus pendant qu''un versement est initié');

-- 5. Résultat à deux personnes --------------------------------------------------------------------
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is(pg_temp.code($$SELECT settle_payout(pg_temp.pid('14e01'), 'CONFIRMED', 'R', NULL,
  pg_temp.id('14c04'))$$), 'CL098', 'settle_payout à une personne refusé en PLATFORM');
SELECT is(pg_temp.code($$SELECT settle_payout_core(pg_temp.pid('14e01'), 'CONFIRMED', 'R', NULL,
  pg_temp.id('14c04'))$$), '42501', 'le noyau n''est pas exécutable');
SELECT is(pg_temp.code($$SELECT enter_payout_result(pg_temp.pid('14e01'), 'CONFIRMED', 'REF-1',
  NULL, pg_temp.id('14c04'))$$), 'CL041', 'le prestataire ne saisit pas');
SELECT is(pg_temp.code($$SELECT enter_payout_result(pg_temp.pid('14e01'), 'CONFIRMED', ' ', NULL,
  pg_temp.id('14c01'))$$), 'CL001', 'référence requise');
SELECT is(pg_temp.code($$SELECT validate_payout_result(pg_temp.pid('14e01'),
  1, pg_temp.id('14c02'))$$), 'CL098', 'aucun résultat saisi : rien à valider');
-- Refus d'une saisie (ADR-418).
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e01'), 'x',
  1, pg_temp.id('14c01'))$$), 'CL098', 'rien de saisi : rien à refuser');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e02'), 'x',
  1, pg_temp.id('14c01'))$$), 'CL098', 'pas de refus avant la validation du versement');
SELECT is(pg_temp.code($$SELECT enter_payout_result(pg_temp.pid('14e01'), 'FAILED', NULL,
  'saisie erronée', pg_temp.id('14c03'))$$), NULL, 'résultat saisi à tort');
SELECT is((SELECT result_entry_no FROM payout WHERE id = pg_temp.pid('14e01')), 1,
  'première saisie : numéro 1');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e01'), 'erreur',
  1, pg_temp.id('14c04'))$$), 'CL041', 'le prestataire ne refuse pas');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e01'), '  ',
  1, pg_temp.id('14c01'))$$), 'CL001', 'refus : motif obligatoire');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e01'), NULL, 1,
  pg_temp.id('14c01'))$$), 'CL001', 'refus : motif NULL');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e01'), repeat('m', 501),
  1, pg_temp.id('14c01'))$$), 'CL001', 'refus : 500 caractères au plus');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e09'), 'x',
  1, pg_temp.id('14c01'))$$), 'P0002', 'refus hors du prestataire de la transaction : introuvable');
RESET SESSION AUTHORIZATION;
CREATE TEMP TABLE avant_refus AS
  SELECT (SELECT count(*) FROM posting) AS p, (SELECT count(*) FROM journal_transaction) AS j;
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is((SELECT status || '|' || coalesce(result_kind, '-') || '|'
              || coalesce(result_entered_by::text, '-') || '|' || coalesce(result_reason, '-')
             FROM reject_payout_result(pg_temp.pid('14e01'), ' erreur de saisie ',
                                       1, pg_temp.id('14c01'))),
  'INITIATED|-|-|-', 'refus : saisie effacée, toujours INITIATED');
SELECT is(pg_temp.code($$SELECT validate_payout_result(pg_temp.pid('14e01'),
  1, pg_temp.id('14c02'))$$), 'CL098', 'rien à valider après un refus');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e01'), 'x',
  1, pg_temp.id('14c01'))$$), 'CL098', 'refusé une seule fois');
RESET SESSION AUTHORIZATION;
SELECT is((SELECT p || '|' || j FROM avant_refus),
  (SELECT count(*) || '|' || (SELECT count(*) FROM journal_transaction) FROM posting),
  'le refus n''écrit rien au grand livre');
SELECT is((SELECT actor_id || '|' || actor_role || '|' || (before ->> 'result_kind') || '|'
              || (before ->> 'result_reason') || '|' || (before ->> 'result_entered_by') || '|'
              || (after ->> 'reason') || '|'
              || (before ->> 'result_entry_no')
             FROM audit_log WHERE action = 'PAYOUT_RESULT_REJECTED'
              AND object_id = pg_temp.pid('14e01')::text),
  pg_temp.id('14c01') || '|PLATFORM_ADMIN|FAILED|saisie erronée|' || pg_temp.id('14c03')
    || '|erreur de saisie|1', 'la trace garde la saisie refusée, son auteur et le motif');
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is((SELECT status || '|' || result_kind || '|' || result_entered_by
             FROM enter_payout_result(pg_temp.pid('14e01'), 'CONFIRMED', 'REF-1', NULL,
                                      pg_temp.id('14c02'))),
  'INITIATED|CONFIRMED|' || pg_temp.id('14c02'), 'la saisie ne règle pas le versement');
SELECT is((SELECT result_entry_no FROM payout WHERE id = pg_temp.pid('14e01')), 2,
  'seconde saisie : numéro 2');
SELECT is(pg_temp.code($$SELECT enter_payout_result(pg_temp.pid('14e01'), 'CONFIRMED', 'REF-1',
  NULL, pg_temp.id('14c02'))$$), NULL, 'rejeu identique de la saisie');
SELECT is((SELECT result_entry_no FROM payout WHERE id = pg_temp.pid('14e01')), 2,
  'rejeu : même numéro ; le numéro refusé n''est pas réutilisé');
-- La décision porte sur la saisie lue : un numéro périmé ou absent est refusé, rien n'est écrit.
SELECT is(pg_temp.code($$SELECT validate_payout_result(pg_temp.pid('14e01'), 1,
  pg_temp.id('14c01'))$$), 'CL098', 'validation avec le numéro de la saisie refusée');
SELECT is(pg_temp.code($$SELECT validate_payout_result(pg_temp.pid('14e01'), NULL,
  pg_temp.id('14c01'))$$), 'CL098', 'validation sans numéro');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e01'), 'x', 1,
  pg_temp.id('14c01'))$$), 'CL098', 'refus avec le numéro de la saisie refusée');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e01'), 'x', NULL,
  pg_temp.id('14c01'))$$), 'CL098', 'refus sans numéro');
SELECT is((SELECT status || '|' || result_kind || '|' || result_entry_no FROM payout
            WHERE id = pg_temp.pid('14e01')), 'INITIATED|CONFIRMED|2', 'rien n''est écrit');
SELECT is((SELECT status || '|' || result_entry_no
             FROM reject_payout_result(pg_temp.pid('14e01'), 'à ressaisir', 2,
                                       pg_temp.id('14c01'))),
  'INITIATED|2', 'refus avec le numéro courant : accepté, numéro conservé');
SELECT is(pg_temp.code($$SELECT enter_payout_result(pg_temp.pid('14e01'), 'CONFIRMED', 'REF-1',
  NULL, pg_temp.id('14c02'))$$), NULL, 'troisième saisie');
SELECT is(pg_temp.code($$SELECT validate_payout_result(pg_temp.pid('14e01'), 2,
  pg_temp.id('14c01'))$$), 'CL098', 'validation avec l''avant-dernier numéro');
SELECT is(pg_temp.code($$SELECT enter_payout_result(pg_temp.pid('14e01'), 'FAILED', NULL, 'non',
  pg_temp.id('14c03'))$$), 'CL098', 'une saisie ne se remplace pas');
SELECT is(pg_temp.code($$SELECT validate_payout_result(pg_temp.pid('14e01'),
  3, pg_temp.id('14c02'))$$), 'CL099', 'la personne qui a saisi ne valide pas');
SELECT is(pg_temp.code($$SELECT validate_payout_result(pg_temp.pid('14e01'),
  3, pg_temp.id('14c04'))$$), 'CL041', 'le prestataire ne valide pas');
SELECT is((SELECT status || '|' || external_ref || '|' || confirmed_by
             FROM validate_payout_result(pg_temp.pid('14e01'), 3, pg_temp.id('14c01'))),
  'CONFIRMED|REF-1|' || pg_temp.id('14c01'),
  'une autre personne valide (y compris celle qui a validé le versement, payé)');
SELECT is(pg_temp.code($$SELECT validate_payout_result(pg_temp.pid('14e01'),
  3, pg_temp.id('14c03'))$$), 'CL098', 'validé une seule fois');
SELECT is(pg_temp.code($$SELECT reject_payout_result(pg_temp.pid('14e01'), 'x',
  3, pg_temp.id('14c03'))$$), 'CL098', 'un résultat validé ne se refuse pas');
-- Échec : le valideur est aussi distinct de celui qui a validé le versement (ADR-214).
SELECT is(pg_temp.code($$SELECT validate_payout(pg_temp.pid('14e03'), pg_temp.id('14c01'))$$), NULL,
  'e03 validé');
SELECT is(pg_temp.code($$SELECT enter_payout_result(pg_temp.pid('14e03'), 'FAILED', NULL,
  'compte fermé', pg_temp.id('14c02'))$$), NULL, 'échec saisi');
SELECT is(pg_temp.code($$SELECT validate_payout_result(pg_temp.pid('14e03'),
  1, pg_temp.id('14c01'))$$), 'CL041', 'échec : pas par celui qui a validé le versement');
SELECT is((SELECT status || '|' || failure_reason
             FROM validate_payout_result(pg_temp.pid('14e03'), 1, pg_temp.id('14c03'))),
  'FAILED|compte fermé', 'échec validé par un tiers');
RESET SESSION AUTHORIZATION;
SELECT is(ops_prepare_due_payouts(NULL), 1, 'après un échec, un nouvel ordre est préparé');
SELECT is((pg_temp.po('14e03')).amount || '|' || (pg_temp.po('14e03')).status, '700|PREPARED',
  'même montant, recrédité');
SELECT is(pg_temp.code($$UPDATE payout SET status = 'CONFIRMED'
  WHERE id = (pg_temp.po('14e03')).id$$), 'CL098',
  'garde : PREPARED ne passe pas directement CONFIRMED');
SELECT is(pg_temp.code($$UPDATE payout SET result_entry_no = 9
  WHERE id = (pg_temp.po('14e03')).id$$), 'CL001', 'garde : numéro de saisie figé');
SELECT is(pg_temp.code($$UPDATE payout SET approved_by = gen_random_uuid()
  WHERE id = (pg_temp.po('14e03')).id$$), 'CL001', 'garde : colonnes figées');
SELECT is(pg_temp.code($$UPDATE payout SET amount = 1 WHERE id = pg_temp.pid('14e01')$$), 'CL029',
  'garde : un versement réglé est immuable');

-- Alerte 48 h (FR-307) : préparé ou initié.
SELECT ok(EXISTS (SELECT 1 FROM ops_overdue_payouts(interval '-1 minute') o
                   WHERE o.payout_id = pg_temp.pid('14e02')),
  'un versement préparé entre dans l''alerte des versements en attente');

-- 6. Lot manuel -----------------------------------------------------------------------------------
INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
SELECT pg_temp.id(r), pg_temp.id('14a01'), 'PAYOUT', pg_temp.lg(e), '{}', pg_temp.id('14c04')
  FROM (VALUES ('14101', '14e06'), ('14102', '14e10'), ('14103', '14e04'), ('14104', '14e15'),
               ('14105', '14e07')) v(r, e);
UPDATE approval_request SET status = 'APPROVED', decided_by = pg_temp.id('14c05'), decided_at =
  now()
 WHERE id IN (pg_temp.id('14101'), pg_temp.id('14102'), pg_temp.id('14103'), pg_temp.id('14104'),
              pg_temp.id('14105'));
CREATE FUNCTION pg_temp.batch(p text, p_req text, p_ben text, p_party text, p_amount bigint)
RETURNS jsonb LANGUAGE sql AS $$
  SELECT create_payout_batch(pg_temp.lg(p), pg_temp.id(p_req), jsonb_build_array(
    jsonb_build_object('beneficiary', p_ben, 'beneficiary_id', (CASE p_party WHEN 'PLT'
        THEN (SELECT id FROM party WHERE kind = 'PLATFORM' ORDER BY created_at, id LIMIT 1)
        ELSE pg_temp.id(p_party) END), 'amount', p_amount, 'method', 'BANK_TRANSFER',
      'iban', 'enc:v1:k1:AAAAAAAAAAAAAAAA')), pg_temp.id('14c04'), pg_temp.id('14c05'))
$$;
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is(pg_temp.code($$SELECT pg_temp.batch('14e06', '14101', 'OPERATOR', '14a01', 700)$$),
  'CL098', 'requestPayoutBatch : le versement unique d''un grand livre PLATFORM est refusé');
SELECT is(pg_temp.code($$SELECT pg_temp.batch('14e04', '14103', 'OPERATOR', '14a01', 700)$$), NULL,
  'LEGACY inchangé');
SELECT is(pg_temp.code($$SELECT pg_temp.batch('14e10', '14102', 'PLATFORM', 'PLT', 118)$$), NULL,
  'PLATFORM : la redevance reste payée par le lot à deux personnes');
SELECT is(pg_temp.code($$SELECT pg_temp.batch('14e15', '14104', 'LEGAL', '14a01', 90)$$), NULL,
  'PLATFORM : la casse du compte légal reste demandée à deux');
SELECT is(pg_temp.code($$SELECT pg_temp.batch('14e07', '14105', 'PLATFORM', 'PLT', 50)$$), NULL,
  'e07 : redevance de 50 demandée');
SELECT is(pg_temp.code($$SELECT create_payout_batch_core(pg_temp.lg('14e06'), pg_temp.id('14101'),
  '[]', pg_temp.id('14c04'), pg_temp.id('14c05'))$$), '42501', 'le noyau n''est pas exécutable');
RESET SESSION AUTHORIZATION;

-- 7. Redevance liée -------------------------------------------------------------------------------
INSERT INTO royalty_line (id, operator_id, event_id, event_name, operator_name, currency,
                          amount_ttc, amount_ht, amount_tax, status)
SELECT pg_temp.id(l), pg_temp.id('14a01'), pg_temp.id(e), 'x', 'x', 'XOF', a, a, 0, 'TO_PAY'
  FROM (VALUES ('14201', '14e10', 118), ('14202', '14e07', 118), ('14203', '14e06', 118),
               ('14204', '14e01', 1000), ('14205', '14e04', 118)) v(l, e, a);
CREATE TEMP TABLE plt7 AS SELECT id FROM payout WHERE ledger_id = pg_temp.lg('14e07');
GRANT SELECT ON plt7 TO PUBLIC;
CREATE TEMP TABLE plt AS SELECT id FROM payout WHERE ledger_id = pg_temp.lg('14e10');
GRANT SELECT ON plt TO PUBLIC;
CREATE FUNCTION pg_temp.pay(p_line text, p_payout uuid) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM royalty_line_transition(pg_temp.id(p_line), 'CONFIRM_PAYMENT', pg_temp.id('14c04'), NULL,
    current_date, 'REF', p_payout);
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('14201'), 'CONFIRM_PAYMENT',
  pg_temp.id('14c04'), NULL, current_date, 'REF')$$), 'CL101', 'paiement sans versement : CL101');
SELECT is(pg_temp.pay('14201', (SELECT id FROM plt)), 'CL101', 'versement pas encore confirmé');
SELECT is(pg_temp.pay('14201', pg_temp.pid('14e01')), 'CL101',
  'versement au prestataire ou d''un autre événement refusé');
SELECT is(pg_temp.code($$SELECT enter_payout_result((SELECT id FROM plt), 'CONFIRMED', 'R-PLT',
  NULL, pg_temp.id('14c01'))$$), NULL, 'résultat de la redevance saisi');
SELECT is(pg_temp.code($$SELECT validate_payout_result((SELECT id FROM plt),
  1, pg_temp.id('14c02'))$$), NULL, 'résultat de la redevance validé');
SELECT is(pg_temp.pay('14202', (SELECT id FROM plt)), 'CL101', 'autre événement, même montant');
SELECT is(pg_temp.code($$SELECT enter_payout_result((SELECT id FROM plt7), 'CONFIRMED', 'R7',
  NULL, pg_temp.id('14c01'))$$), NULL, 'e07 : résultat saisi');
SELECT is(pg_temp.code($$SELECT validate_payout_result((SELECT id FROM plt7),
  1, pg_temp.id('14c02'))$$), NULL, 'e07 : résultat validé');
SELECT is(pg_temp.pay('14202', (SELECT id FROM plt7)), 'CL101',
  'versement confirmé à la plateforme, même événement, montant différent');
SELECT is(pg_temp.pay('14204', pg_temp.pid('14e01')), 'CL101',
  'versement confirmé au prestataire, même événement, même montant');
SELECT is(pg_temp.pay('14205', (SELECT id FROM plt)), 'CL101',
  'LEGACY : aucun versement lié à la ligne');
SELECT is(pg_temp.pay('14205', NULL), NULL, 'LEGACY : paiement sans versement inchangé');
SELECT is(pg_temp.pay('14201', (SELECT id FROM plt)), NULL, 'ligne payée avec son versement');
RESET SESSION AUTHORIZATION;
SELECT is((SELECT status || '|' || (payout_id = (SELECT id FROM plt))::text FROM royalty_line
            WHERE id = pg_temp.id('14201')), 'PAID|true', 'la ligne porte son versement');
SELECT is(pg_temp.code($$UPDATE royalty_line SET payout_id = NULL WHERE id = pg_temp.id('14201')$$),
  'CL101', 'le lien ne se retire pas');
SELECT is(pg_temp.code($$UPDATE royalty_line SET status = 'PAID', paid_on = current_date,
  payment_reference = 'R', paid_by = pg_temp.id('14c04'), payout_id = (SELECT id FROM plt)
  WHERE id = pg_temp.id('14203')$$), 'CL101', 'garde : un versement ne paie pas une autre ligne');
SELECT ok(EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'royalty_line_payout'
                   AND indexdef LIKE 'CREATE UNIQUE%'), 'un versement, une ligne (unicité)');
SELECT is(pg_temp.code($$UPDATE royalty_line SET status = 'PAID', paid_on = current_date,
  payment_reference = 'R', paid_by = pg_temp.id('14c04') WHERE id = pg_temp.id('14202')$$), 'CL101',
  'garde : PAID sans versement refusé même hors fonction');

-- 8. Jours fermés : retrait et cloisonnement ------------------------------------------------------
SET LOCAL SESSION AUTHORIZATION t140_app;
SELECT set_config('app.operator_id', pg_temp.id('14a01')::text, true);
SELECT is((SELECT count(*)::int FROM closed_day WHERE country_code = 'SN'), 3,
  'le prestataire lit le pays et les siens');
SELECT set_config('app.operator_id', pg_temp.id('14a02')::text, true);
SELECT is((SELECT count(*)::int FROM closed_day WHERE operator_id IS NOT NULL), 0,
  'les jours d''un autre prestataire sont invisibles');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by,
  operator_id) VALUES ('SN', 'WEEKLY', 1, 'x', gen_random_uuid(), pg_temp.id('14a01'))$$), '42501',
  'un prestataire n''écrit pas pour un autre');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
  VALUES ('SN', 'WEEKLY', 1, 'x', gen_random_uuid())$$), '42501',
  'un prestataire n''écrit pas un jour du pays');
WITH d AS (DELETE FROM closed_day WHERE id IN (pg_temp.id('14901'), pg_temp.id('14903'))
           RETURNING 1) SELECT is(count(*)::int, 0,
  'ni ne retire ceux du pays ou d''un autre') FROM d;
SELECT set_config('app.operator_id', pg_temp.id('14a01')::text, true);
SELECT is(pg_temp.code($$DELETE FROM closed_day WHERE id = pg_temp.id('14903')$$), 'CL100',
  'jour passé : retrait refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (id, country_code, kind, on_date, label, created_by,
  operator_id) VALUES (pg_temp.id('14905'), 'SN', 'DATED', '2025-05-01', 'passé',
  gen_random_uuid(), pg_temp.id('14a01'))$$), NULL, 'jour passé qui n''a rien daté');
SELECT is(pg_temp.code($$DELETE FROM closed_day WHERE id = pg_temp.id('14905')$$), 'CL100',
  'jour passé, même inutilisé : retrait refusé');
SELECT is(pg_temp.code($$INSERT INTO closed_day (id, country_code, kind, on_date, label, created_by,
  operator_id) VALUES (pg_temp.id('14904'), 'SN', 'DATED', '2099-03-01', 'futur',
  gen_random_uuid(), pg_temp.id('14a01'))$$), NULL, 'le prestataire ajoute les siens');
SELECT is(pg_temp.code($$DELETE FROM closed_day WHERE id = pg_temp.id('14904')$$), NULL,
  'un jour futur inutilisé se retire');
RESET SESSION AUTHORIZATION;
SET LOCAL SESSION AUTHORIZATION t140_plat;
SELECT is((SELECT count(*)::int FROM closed_day WHERE operator_id IS NOT NULL), 0,
  'la plateforme ne lit que les jours du pays');
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by,
  operator_id) VALUES ('SN', 'WEEKLY', 1, 'x', gen_random_uuid(), pg_temp.id('14a01'))$$), '42501',
  'la plateforme n''écrit pas le jour d''un prestataire');
-- Samedi (récurrent) a daté un versement encore préparé (e02 calendaire : non ; e03 : oui).
SELECT is(pg_temp.code($$DELETE FROM closed_day WHERE id = pg_temp.id('14901')$$), 'CL100',
  'jour ayant daté un versement préparé : retrait refusé');
SELECT is(pg_temp.code($$SELECT * FROM payout$$), '42501',
  'la plateforme n''a aucun droit sur payout');
SELECT is(pg_temp.code($$SELECT * FROM operator_payout_justification$$), '42501',
  'ni sur la vue du justificatif');
SELECT is((SELECT count(*)::int || '|' || sum(amount)
             FROM operator_payout_justification_for_platform(pg_temp.id('14a01'),
                                                             pg_temp.id('14e02'))), '3|625',
  'justificatif lu par la plateforme (versement préparé)');
SELECT is((SELECT count(*)::int FROM operator_payout_justification_for_platform(pg_temp.id('14a01'),
  pg_temp.id('14e01'))), 2, 'justificatif lu par la plateforme (versement validé)');
SELECT is((SELECT count(*)::int FROM operator_payout_justification_for_platform(pg_temp.id('14a02'),
  pg_temp.id('14e01'))), 0, 'jamais les lignes d''un autre prestataire');
RESET SESSION AUTHORIZATION;

-- 9. Droits ---------------------------------------------------------------------------------------
CREATE FUNCTION pg_temp.who(p_fn text) RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(r, ' ' ORDER BY r), '-') FROM unnest(ARRAY['cashless_app',
    'cashless_maint', 'cashless_platform']) r WHERE has_function_privilege(r, p_fn, 'EXECUTE')
$$;
SELECT is(pg_temp.who(f), w, f) FROM (VALUES
  ('ops_prepare_due_payouts(timestamptz)', 'cashless_maint'),
  ('validate_payout(uuid,uuid)', 'cashless_app'),
  ('block_payout(uuid,text,uuid)', 'cashless_app'),
  ('unblock_payout(uuid,uuid)', 'cashless_app'),
  ('enter_payout_result(uuid,text,text,text,uuid)', 'cashless_app'),
  ('validate_payout_result(uuid,integer,uuid)', 'cashless_app'),
  ('reject_payout_result(uuid,text,integer,uuid,text,uuid)', 'cashless_app'),
  ('payout_closing_done(uuid)', '-'),
  ('operator_payout_justification_for_platform(uuid,uuid)', 'cashless_platform'),
  ('settle_payout_core(uuid,text,text,text,uuid)', '-'),
  ('create_payout_batch_core(uuid,uuid,jsonb,uuid,uuid)', '-'),
  ('payout_schedule(uuid)', '-'), ('payout_due_date(uuid)', '-'),
  ('payout_operator_entitlement(uuid)', '-'), ('payout_require_platform_admin(uuid)', '-'),
  ('royalty_payout_link_guard()', '-'), ('closed_day_remove_guard()', '-')) v(f, w);

SELECT * FROM finish();
ROLLBACK;
