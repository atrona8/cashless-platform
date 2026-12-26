-- Redevance de la plateforme (migration 0113, mission 14i, lot WP02 ; ADR-328) — pgTAP, écrit à la main.
-- Naissance de la ligne au passage CLOSED (une fois, montant = écritures, aucune ligne si somme nulle ou négative),
-- aucune écriture au grand livre, montants non modifiables, toutes les transitions et leurs refus, échéance de
-- contestation, délai par prestataire, droits exacts et bornés de cashless_app et de cashless_platform.
-- Les rôles de session (session_user) sont simulés par SET SESSION AUTHORIZATION d'un rôle membre de cashless_app ou
-- de cashless_platform : platform_session() lit session_user.
-- A FAIRE RELIRE PAR UNE PERSONNE : les listes de droits attendues sont la source de vérité de la mission.
-- 0140 (ADR-411, ADR-413, ADR-407) : PAID exige le versement lié (CL101). Le paiement nominal pose ce versement
-- directement ; son cycle et ses refus sont dans tests_payout_schedule.sql.
-- Lancer : pg_prove -d <base> tests/tests_14i_royalty.sql (base migrée, roles.sql et post-roles.sql rejoués).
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
CREATE ROLE t14i_app IN ROLE cashless_app;
CREATE ROLE t14i_plat IN ROLE cashless_platform;

-- 1. Données (propriétaire) --------------------------------------------------------------------------------------------
INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
 WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM');
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('1a01'), 'OPERATOR', 'Prestataire A', 'SN'), (pg_temp.id('1a02'), 'OPERATOR', 'Prestataire B', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('1b01'), 'ORGANIZER', pg_temp.id('1a01'), 'Organisateur A'),
 (pg_temp.id('1b02'), 'ORGANIZER', pg_temp.id('1a02'), 'Organisateur B');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('1d01'), 'SN', 140015, '2026-01-01', 'ORGANIZER');
ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- fixtures : statuts posés directement (annulé par ROLLBACK)

-- Événement avec grand livre ; p_redev et p_tax : écritures (crédit de la créance = montant négatif) ; 0 : aucune écriture.
CREATE FUNCTION pg_temp.mkev(p_n text, p_op text, p_redev bigint, p_tax bigint) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE e uuid := pg_temp.id('1e' || p_n); lg uuid; t uuid := gen_random_uuid(); op uuid := pg_temp.id(p_op);
BEGIN
  INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status)
  VALUES (e, op, pg_temp.id(CASE p_op WHEN '1a01' THEN '1b01' ELSE '1b02' END), 'Événement ' || p_n, 'XOF',
          'Africa/Dakar', pg_temp.id('1d01'), 'ORGANIZER', 'REFUND_WINDOW');
  PERFORM set_config('app.operator_id', op::text, true);
  lg := open_event_ledger(e);
  IF p_redev <> 0 OR p_tax <> 0 THEN
    SET LOCAL session_replication_role = replica;
    INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash, occurred_at, source)
    VALUES (t, op, lg, e, 'PLATFORM_FEE', 'k-' || p_n, 'h', now(), 'BATCH');
    IF p_redev <> 0 THEN
      INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
      VALUES (op, lg, t, 1, (SELECT id FROM account WHERE ledger_id = lg AND purpose = 'PLT_REDEV'), -p_redev);
    END IF;
    IF p_tax <> 0 THEN
      INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
      VALUES (op, lg, t, 2, (SELECT id FROM account WHERE ledger_id = lg AND purpose = 'PLT_TAX'), -p_tax);
    END IF;
    SET LOCAL session_replication_role = DEFAULT;
  END IF;
  RETURN e;
END $$;
SELECT pg_temp.mkev('01', '1a01', 1000, 180), pg_temp.mkev('02', '1a01', 0, 0), pg_temp.mkev('03', '1a01', 500, -500),
       pg_temp.mkev('04', '1a01', -300, 0), pg_temp.mkev('05', '1a02', 2000, 360);
SELECT is((SELECT count(*)::int FROM royalty_line), 0, 'aucune ligne avant la clôture des événements');

-- 2. Naissance de la ligne ------------------------------------------------------------------------------------------------
CREATE TEMP TABLE before AS SELECT (SELECT count(*) FROM posting) AS p, (SELECT count(*) FROM journal_transaction) AS j;
UPDATE event SET status = 'CLOSED' WHERE id IN (SELECT pg_temp.id('1e0' || n) FROM generate_series(1, 5) n);
SELECT is((SELECT amount_ht || '|' || amount_tax || '|' || amount_ttc || '|' || status || '|' || event_name || '|' ||
                  operator_name || '|' || currency FROM royalty_line WHERE event_id = pg_temp.id('1e01')),
          '1000|180|1180|TO_VALIDATE|Événement 01|Prestataire A|XOF', 'naissance au CLOSED : montants = écritures, noms copiés');
SELECT is((SELECT count(*)::int FROM royalty_line WHERE event_id = pg_temp.id('1e02')), 0, 'aucune ligne sans écriture');
SELECT is((SELECT count(*)::int FROM royalty_line WHERE event_id = pg_temp.id('1e03')), 0, 'aucune ligne si la somme est nulle');
SELECT is((SELECT count(*)::int FROM royalty_line WHERE event_id = pg_temp.id('1e04')), 0, 'aucune ligne si la somme est négative');
SELECT is((SELECT amount_ttc FROM royalty_line WHERE event_id = pg_temp.id('1e05')), 2360::bigint, 'ligne du prestataire B');
SELECT is((SELECT p || '|' || j FROM before), (SELECT count(*) || '|' || (SELECT count(*) FROM journal_transaction) FROM posting),
          'aucune écriture au grand livre (posting, journal_transaction inchangés)');
-- Une seule fois : rouvrir puis reclore l'événement après une écriture de plus ne change pas la ligne.
UPDATE event SET status = 'REFUND_WINDOW' WHERE id = pg_temp.id('1e01');
UPDATE event SET status = 'CLOSED' WHERE id = pg_temp.id('1e01');
SELECT is((SELECT count(*)::int FROM royalty_line WHERE event_id = pg_temp.id('1e01')), 1, 'une seule ligne par événement');
-- Pas de naissance sans passage CLOSED.
UPDATE event SET status = 'SETTLING' WHERE id = pg_temp.id('1e02');
SELECT is((SELECT count(*)::int FROM royalty_line WHERE event_id = pg_temp.id('1e02')), 0, 'pas de ligne hors passage CLOSED');

-- 3. Montants non modifiables, même pour le propriétaire ----------------------------------------------------------------
SELECT is(pg_temp.code($$UPDATE royalty_line SET amount_ttc = 1, amount_ht = 1, amount_tax = 0$$), 'CL001', 'montants figés');
SELECT is(pg_temp.code($$UPDATE royalty_line SET event_id = pg_temp.id('1e02')$$), 'CL001', 'rattachement à l''événement figé');
SELECT is(pg_temp.code($$UPDATE royalty_line SET operator_id = pg_temp.id('1a02')$$), 'CL001', 'prestataire figé');
SELECT is(pg_temp.code($$UPDATE royalty_line SET event_name = 'autre'$$), 'CL001', 'noms copiés figés');
SELECT is(pg_temp.code($$DELETE FROM royalty_line$$), 'CL001', 'suppression interdite');
SELECT is(pg_temp.code($$UPDATE royalty_line SET status = 'TO_VALIDATE'$$), NULL, 'contrôle positif : le statut peut changer (par le propriétaire)');

-- 4. Lignes de test pour les transitions (propriétaire) -------------------------------------------------------------------
-- p_n : suffixe ; p_status : état de départ ; p_exp : contestation échue (CONTESTED) ou en cours.
CREATE FUNCTION pg_temp.mkline(p_n text, p_op text, p_status text, p_exp boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE e uuid := pg_temp.id('1e9' || p_n); l uuid := pg_temp.id('1f9' || p_n);
BEGIN
  INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status)
  VALUES (e, pg_temp.id(p_op), pg_temp.id(CASE p_op WHEN '1a01' THEN '1b01' ELSE '1b02' END), 'Événement 9' || p_n, 'XOF',
          'Africa/Dakar', pg_temp.id('1d01'), 'ORGANIZER', 'CLOSED');
  INSERT INTO royalty_line (id, operator_id, event_id, event_name, operator_name, currency, amount_ttc, amount_ht, amount_tax,
                            status, status_before_block, block_reason, contest_reason, contested_at, contest_deadline,
                            paid_on, payment_reference, paid_by)
  VALUES (l, pg_temp.id(p_op), e, 'Événement 9' || p_n, 'Prestataire', 'XOF', 118, 100, 18, p_status,
          CASE WHEN p_status = 'BLOCKED' THEN 'TO_PAY' END,
          CASE WHEN p_status = 'BLOCKED' THEN 'motif de blocage' END,
          CASE WHEN p_status = 'CONTESTED' THEN 'motif de contestation' END,
          CASE WHEN p_status = 'CONTESTED' THEN now() - interval '20 days' END,
          CASE WHEN p_status = 'CONTESTED' THEN CASE WHEN p_exp THEN now() - interval '5 days' ELSE now() + interval '5 days' END END,
          CASE WHEN p_status = 'PAID' THEN current_date END, CASE WHEN p_status = 'PAID' THEN 'REF-0' END,
          CASE WHEN p_status = 'PAID' THEN pg_temp.id('1b00a01') END);
  RETURN l;
END $$;
SELECT pg_temp.mkline('01', '1a01', 'TO_VALIDATE'), pg_temp.mkline('02', '1a01', 'TO_PAY'), pg_temp.mkline('03', '1a01', 'PAID'),
       pg_temp.mkline('04', '1a01', 'BLOCKED'), pg_temp.mkline('05', '1a01', 'CONTESTED'),
       pg_temp.mkline('06', '1a01', 'CONTESTED', true), pg_temp.mkline('07', '1a01', 'CONTESTED', true),
       pg_temp.mkline('08', '1a01', 'CONTESTED', true), pg_temp.mkline('09', '1a01', 'TO_VALIDATE'),
       pg_temp.mkline('0a', '1a01', 'TO_PAY'), pg_temp.mkline('0b', '1a01', 'TO_VALIDATE'),
       pg_temp.mkline('0c', '1a01', 'TO_VALIDATE');

-- 5. Droits exacts ----------------------------------------------------------------------------------------------------------
SELECT is((SELECT coalesce(string_agg(grantee || ':' || privilege_type, ' ' ORDER BY grantee, privilege_type), '')
             FROM information_schema.role_table_grants
            WHERE table_schema = 'public' AND table_name = 'royalty_line'
              AND grantee <> (SELECT tableowner FROM pg_tables WHERE schemaname = 'public' AND tablename = 'royalty_line')),
          'cashless_app:SELECT cashless_platform:SELECT', 'royalty_line : lecture seule pour cashless_app et cashless_platform');
SELECT is((SELECT coalesce(string_agg(grantee || ':' || privilege_type, ' ' ORDER BY grantee, privilege_type), '')
             FROM information_schema.role_table_grants
            WHERE table_schema = 'public' AND table_name = 'royalty_contest_delay'
              AND grantee <> (SELECT tableowner FROM pg_tables WHERE schemaname = 'public' AND tablename = 'royalty_contest_delay')),
          'cashless_app:SELECT cashless_platform:INSERT cashless_platform:SELECT',
          'royalty_contest_delay : lecture pour cashless_app ; lecture et insertion pour la plateforme (ADR-328)');
SELECT is((SELECT string_agg(column_name::text, ' ' ORDER BY column_name) FROM information_schema.column_privileges
            WHERE table_name = 'royalty_contest_delay' AND grantee = 'cashless_platform' AND privilege_type = 'UPDATE'),
          'days updated_at updated_by', 'royalty_contest_delay : la plateforme ne modifie que days, updated_by, updated_at');
SELECT ok((SELECT bool_and(relrowsecurity AND relforcerowsecurity) FROM pg_class
            WHERE oid IN ('public.royalty_line'::regclass, 'public.royalty_contest_delay'::regclass)), 'RLS activée et forcée');
SELECT policies_are('public', 'royalty_line', ARRAY['tenant_isolation', 'platform_read', 'platform_read_bound'],
                    'royalty_line : politiques nominatives, lecture seule');
SELECT policies_are('public', 'royalty_contest_delay',
  ARRAY['tenant_isolation', 'platform_read', 'platform_read_bound', 'platform_insert', 'platform_insert_bound',
        'platform_update', 'platform_update_bound'], 'royalty_contest_delay : politiques de la plateforme');
SELECT is((SELECT count(*)::int FROM pg_proc p, aclexplode(p.proacl) a
            WHERE p.proname = 'royalty_line_transition' AND a.grantee = 0), 0, 'royalty_line_transition non exécutable par PUBLIC');
SELECT ok(has_function_privilege('cashless_app', 'royalty_line_transition(uuid,text,uuid,text,date,text)', 'EXECUTE')
          AND has_function_privilege('cashless_platform', 'royalty_line_transition(uuid,text,uuid,text,date,text)', 'EXECUTE'),
          'royalty_line_transition exécutable par cashless_app et cashless_platform');
SELECT ok(NOT has_function_privilege('cashless_app', 'event_closed_royalty_line()', 'EXECUTE')
          AND NOT has_function_privilege('cashless_platform', 'event_closed_royalty_line()', 'EXECUTE'),
          'la fonction du déclencheur n''est exécutable par aucun rôle de l''application');
-- Aucune lecture élargie de la plateforme.
SELECT is((SELECT count(*)::int FROM unnest(ARRAY['event', 'ledger', 'account', 'posting', 'journal_transaction',
                                                   'stand_call']) t
            WHERE has_table_privilege('cashless_platform', t, 'SELECT')), 0,
          'cashless_platform ne lit ni event, ni ledger, ni account, ni posting, ni journal_transaction, ni stand_call');

-- 6. Prestataire A (session : rôle membre de cashless_app) --------------------------------------------------------------------
SET LOCAL SESSION AUTHORIZATION t14i_app;
SELECT set_config('app.operator_id', pg_temp.id('1a01')::text, true);
SELECT is((SELECT count(*)::int FROM royalty_line WHERE operator_id = pg_temp.id('1a02')), 0, 'A ne lit pas les lignes de B');
SELECT ok((SELECT count(*) FROM royalty_line) >= 13, 'A lit ses lignes');
SELECT is(pg_temp.code($$UPDATE royalty_line SET status = 'PAID'$$), '42501', 'mise à jour directe refusée à cashless_app');
SELECT is(pg_temp.code($$INSERT INTO royalty_line (operator_id, event_id, event_name, operator_name, currency, amount_ttc, amount_ht, amount_tax)
          VALUES (pg_temp.id('1a01'), pg_temp.id('1e02'), 'x', 'x', 'XOF', 1, 1, 0)$$), '42501', 'insertion directe refusée');
SELECT is(pg_temp.code($$DELETE FROM royalty_line$$), '42501', 'suppression directe refusée');
SELECT is(pg_temp.code($$INSERT INTO royalty_contest_delay (operator_id, days, updated_by) VALUES (pg_temp.id('1a01'), 5, pg_temp.id('1b00a01'))$$),
          '42501', 'le prestataire n''écrit pas son délai de contestation');
-- 0140 (SPEC §11.4, ADR-411, ADR-413) : le prestataire lit désormais les jours fermés ; il n'écrit pas ceux du pays.
SELECT is(pg_temp.code($$INSERT INTO closed_day (country_code, kind, weekday, label, created_by)
          VALUES ('SN', 'WEEKLY', 2, 'x', gen_random_uuid())$$), '42501', 'le prestataire n''écrit pas un jour du pays');
-- Actions de la plateforme refusées au prestataire.
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f901'), 'VALIDATE', pg_temp.id('1b00a01'), NULL, NULL, NULL)$$), 'P0002',
          'VALIDATE refusé à une session du prestataire');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f901'), 'BLOCK', pg_temp.id('1b00a01'), 'motif de blocage', NULL, NULL)$$), 'P0002',
          'BLOCK refusé à une session du prestataire');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f904'), 'UNBLOCK', pg_temp.id('1b00a01'), NULL, NULL, NULL)$$), 'P0002',
          'UNBLOCK refusé à une session du prestataire');
-- Contestation.
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f901'), 'CONTEST', pg_temp.id('1b00a01'), 'court', NULL, NULL)$$), 'CL001', 'motif trop court : CL001');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f901'), 'CONTEST', pg_temp.id('1b00a01'), NULL, NULL, NULL)$$), 'CL001', 'motif absent : CL001');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f901'), 'CONTEST', pg_temp.id('1b00a01'), repeat('x', 501), NULL, NULL)$$), 'CL001', 'motif trop long : CL001');
SELECT is((SELECT status || '|' || contest_reason || '|' || (contest_deadline - contested_at)::text
             FROM royalty_line_transition(pg_temp.id('1f901'), 'CONTEST', pg_temp.id('1b00a01'), 'facture contestée par A', NULL, NULL)),
          'CONTESTED|facture contestée par A|15 days', 'CONTEST depuis TO_VALIDATE : échéance = délai par défaut (15 jours)');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f901'), 'CONTEST', pg_temp.id('1b00a01'), 'une deuxième contestation', NULL, NULL)$$), 'CL029',
          'contester une ligne déjà contestée : CL029');
SELECT is((SELECT status FROM royalty_line_transition(pg_temp.id('1f902'), 'CONTEST', pg_temp.id('1b00a01'), 'contestation après validation', NULL, NULL)),
          'CONTESTED', 'CONTEST depuis TO_PAY');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f903'), 'CONTEST', pg_temp.id('1b00a01'), 'ligne déjà payée ici', NULL, NULL)$$), 'CL029', 'CONTEST depuis PAID : CL029');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f904'), 'CONTEST', pg_temp.id('1b00a01'), 'ligne bloquée ici', NULL, NULL)$$), 'CL029', 'CONTEST depuis BLOCKED : CL029');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f905'), 'CONTEST', pg_temp.id('1b00a01'), 'ligne déjà contestée', NULL, NULL)$$), 'CL029', 'CONTEST depuis CONTESTED en cours : CL029');
-- Échéance échue : la ligne redevient TO_VALIDATE avant l'action, et peut être contestée de nouveau.
SELECT is((SELECT status || '|' || (contest_deadline > clock_timestamp())::text
             FROM royalty_line_transition(pg_temp.id('1f906'), 'CONTEST', pg_temp.id('1b00a01'), 'nouvelle contestation après échéance', NULL, NULL)),
          'CONTESTED|true', 'CONTESTED échue : remise TO_VALIDATE puis nouvelle contestation avec nouvelle échéance');
-- Confirmation du paiement.
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f901'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a01'), NULL, current_date, 'REF-1')$$), 'CL029', 'paiement d''une ligne contestée : CL029');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f909'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a01'), NULL, current_date, 'REF-1')$$), 'CL029', 'paiement d''une ligne TO_VALIDATE : CL029');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90a'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a01'), NULL, NULL, 'REF-1')$$), 'CL001', 'date de paiement absente : CL001');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90a'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a01'), NULL, current_date, '  ')$$), 'CL001', 'référence vide : CL001');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90a'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a01'), NULL, current_date, repeat('r', 65))$$), 'CL001', 'référence de plus de 64 caractères : CL001');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90a'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a01'), NULL, current_date, 'REF-9')$$),
          'CL101', 'CONFIRM_PAYMENT sans versement : refusé (CL101)');
-- Versement confirmé à la plateforme (même événement, même montant), posé par le propriétaire.
RESET SESSION AUTHORIZATION;
SELECT set_config('app.operator_id', pg_temp.id('1a01')::text, true);
SELECT open_event_ledger(pg_temp.id('1e90a'));
SET LOCAL session_replication_role = replica;
INSERT INTO payout (id, operator_id, ledger_id, beneficiary_id, amount, method, status, initiated_by, approved_by,
  confirmed_by, confirmed_at, external_ref, prepared_by_system, initiated_tx_id, settled_tx_id)
SELECT pg_temp.id('1aa90a'), pg_temp.id('1a01'), l.id, (SELECT id FROM party WHERE kind = 'PLATFORM' ORDER BY created_at, id LIMIT 1),
       118, 'BANK_TRANSFER', 'CONFIRMED', pg_temp.id('1ca01'), pg_temp.id('1ca02'),
       pg_temp.id('1ca02'), now(), 'REF-V', true, gen_random_uuid(), gen_random_uuid()
  FROM ledger l WHERE l.scope_id = pg_temp.id('1e90a');
SET LOCAL session_replication_role = DEFAULT;
SET LOCAL SESSION AUTHORIZATION t14i_app;
SELECT is((SELECT status || '|' || payment_reference || '|' || paid_by::text || '|' || paid_on::text
             FROM royalty_line_transition(pg_temp.id('1f90a'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a01'), NULL, current_date, ' REF-9 ', pg_temp.id('1aa90a'))),
          'PAID|REF-9|' || pg_temp.id('1b00a01') || '|' || current_date::text, 'CONFIRM_PAYMENT depuis TO_PAY : PAID, auteur et référence');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90a'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a01'), NULL, current_date, 'REF-9')$$), 'CL029', 'paiement confirmé deux fois : CL029');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90a'), 'ARCHIVE', pg_temp.id('1b00a01'), NULL, NULL, NULL)$$), 'CL001', 'action inconnue : CL001');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90a'), 'CONTEST', NULL, 'contestation sans auteur', NULL, NULL)$$), 'CL001', 'auteur absent : CL001');
-- Autre prestataire.
SELECT set_config('app.operator_id', pg_temp.id('1a02')::text, true);
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90b'), 'CONTEST', pg_temp.id('1b00a02'), 'contestation par un autre', NULL, NULL)$$), 'P0002',
          'B ne conteste pas une ligne de A');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f902'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a02'), NULL, current_date, 'R')$$), 'P0002',
          'B ne confirme pas le paiement d''une ligne de A');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1fffff'), 'CONTEST', pg_temp.id('1b00a02'), 'ligne qui n''existe pas', NULL, NULL)$$), 'P0002', 'ligne inconnue : introuvable');
SELECT is((SELECT count(*)::int FROM royalty_line), 1, 'B ne voit que sa ligne');
RESET SESSION AUTHORIZATION;

-- 7. Plateforme (session : rôle membre de cashless_platform) ------------------------------------------------------------------------
SET LOCAL SESSION AUTHORIZATION t14i_plat;
SELECT set_config('app.operator_id', pg_temp.id('1a01')::text, true);   -- la plateforme pose elle-même app.operator_id
SELECT ok((SELECT count(DISTINCT operator_id) FROM royalty_line) = 2, 'la plateforme lit les lignes de tous les prestataires');
SELECT is(pg_temp.code($$UPDATE royalty_line SET status = 'PAID'$$), '42501', 'mise à jour directe refusée à cashless_platform');
SELECT is(pg_temp.code($$DELETE FROM royalty_line$$), '42501', 'suppression directe refusée à cashless_platform');
SELECT is(pg_temp.code($$SELECT * FROM event$$), '42501', 'la plateforme ne lit pas event');
SELECT is(pg_temp.code($$SELECT * FROM posting$$), '42501', 'la plateforme ne lit pas posting');
-- Actions du prestataire refusées à la plateforme, même avec app.operator_id du prestataire.
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90c'), 'CONTEST', pg_temp.id('1b00a01'), 'contestation par la plateforme', NULL, NULL)$$), 'P0002',
          'la plateforme ne conteste pas au nom du prestataire');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f902'), 'CONFIRM_PAYMENT', pg_temp.id('1b00a01'), NULL, current_date, 'REF')$$), 'P0002',
          'la plateforme ne confirme pas le paiement au nom du prestataire');
-- Validation.
SELECT is((SELECT status || '|' || coalesce(validation_note, 'NULL') FROM royalty_line_transition(pg_temp.id('1f90c'), 'VALIDATE', pg_temp.id('1ca01'), NULL, NULL, NULL)),
          'TO_PAY|NULL', 'VALIDATE depuis TO_VALIDATE : TO_PAY, note facultative');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f90c'), 'VALIDATE', pg_temp.id('1ca01'), NULL, NULL, NULL)$$), 'CL029', 'VALIDATE depuis TO_PAY : CL029');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f903'), 'VALIDATE', pg_temp.id('1ca01'), NULL, NULL, NULL)$$), 'CL029', 'VALIDATE depuis PAID : CL029');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f904'), 'VALIDATE', pg_temp.id('1ca01'), NULL, NULL, NULL)$$), 'CL029', 'VALIDATE depuis BLOCKED : CL029');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f905'), 'VALIDATE', pg_temp.id('1ca01'), NULL, NULL, NULL)$$), 'CL001', 'VALIDATE d''une ligne contestée sans note : CL001');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f905'), 'VALIDATE', pg_temp.id('1ca01'), 'court', NULL, NULL)$$), 'CL001', 'note de moins de 10 caractères : CL001');
SELECT is((SELECT status || '|' || validation_note FROM royalty_line_transition(pg_temp.id('1f905'), 'VALIDATE', pg_temp.id('1ca01'), 'contestation écartée après examen', NULL, NULL)),
          'TO_PAY|contestation écartée après examen', 'VALIDATE d''une ligne contestée avec note : TO_PAY');
SELECT is((SELECT status FROM royalty_line_transition(pg_temp.id('1f907'), 'VALIDATE', pg_temp.id('1ca01'), NULL, NULL, NULL)),
          'TO_PAY', 'VALIDATE d''une contestation échue : traitée comme TO_VALIDATE, sans note');
-- Blocage et déblocage.
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f909'), 'BLOCK', pg_temp.id('1ca01'), NULL, NULL, NULL)$$), 'CL001', 'BLOCK sans motif : CL001');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f909'), 'BLOCK', pg_temp.id('1ca01'), 'court', NULL, NULL)$$), 'CL001', 'BLOCK, motif trop court : CL001');
SELECT is((SELECT status || '|' || status_before_block || '|' || block_reason
             FROM royalty_line_transition(pg_temp.id('1f909'), 'BLOCK', pg_temp.id('1ca01'), 'rapprochement en cours', NULL, NULL)),
          'BLOCKED|TO_VALIDATE|rapprochement en cours', 'BLOCK depuis TO_VALIDATE : état d''avant conservé');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f909'), 'BLOCK', pg_temp.id('1ca01'), 'second blocage inutile', NULL, NULL)$$), 'CL029', 'BLOCK depuis BLOCKED : CL029');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f903'), 'BLOCK', pg_temp.id('1ca01'), 'ligne déjà payée ici', NULL, NULL)$$), 'CL029', 'BLOCK depuis PAID : CL029');
SELECT is((SELECT status_before_block FROM royalty_line_transition(pg_temp.id('1f908'), 'BLOCK', pg_temp.id('1ca01'), 'blocage d''une contestation échue', NULL, NULL)),
          'TO_VALIDATE', 'BLOCK d''une contestation échue : état d''avant = TO_VALIDATE');
SELECT is((SELECT status FROM royalty_line_transition(pg_temp.id('1f909'), 'UNBLOCK', pg_temp.id('1ca01'), NULL, NULL, NULL)),
          'TO_VALIDATE', 'UNBLOCK : retour à l''état d''avant');
SELECT is((SELECT status FROM royalty_line_transition(pg_temp.id('1f904'), 'UNBLOCK', pg_temp.id('1ca01'), NULL, NULL, NULL)),
          'TO_PAY', 'UNBLOCK : retour à TO_PAY');
SELECT is(pg_temp.code($$SELECT royalty_line_transition(pg_temp.id('1f909'), 'UNBLOCK', pg_temp.id('1ca01'), NULL, NULL, NULL)$$), 'CL029', 'UNBLOCK d''une ligne non bloquée : CL029');
SELECT is((SELECT status FROM royalty_line_transition(pg_temp.id('1f905'), 'BLOCK', pg_temp.id('1ca01'), 'blocage après validation', NULL, NULL)),
          'BLOCKED', 'BLOCK depuis TO_PAY');
-- Délai de contestation (écrit par la plateforme seule).
SELECT is(pg_temp.code($$INSERT INTO royalty_contest_delay (operator_id, days, updated_by) VALUES (pg_temp.id('1a01'), 0, pg_temp.id('1ca01'))$$), '23514', 'délai 0 refusé');
SELECT is(pg_temp.code($$INSERT INTO royalty_contest_delay (operator_id, days, updated_by) VALUES (pg_temp.id('1a01'), 91, pg_temp.id('1ca01'))$$), '23514', 'délai 91 refusé');
SELECT is(pg_temp.code($$INSERT INTO royalty_contest_delay (operator_id, days, updated_by) VALUES (pg_temp.id('1a01'), 5, pg_temp.id('1ca01'))$$), NULL, 'la plateforme fixe le délai d''un prestataire');
SELECT is(pg_temp.code($$UPDATE royalty_contest_delay SET days = 90, updated_by = pg_temp.id('1ca01'), updated_at = now() WHERE operator_id = pg_temp.id('1a01')$$), NULL,
          'la plateforme modifie le délai');
SELECT is(pg_temp.code($$UPDATE royalty_contest_delay SET days = 5, updated_by = pg_temp.id('1ca01') WHERE operator_id = pg_temp.id('1a01')$$), NULL, 'délai remis à 5');
SELECT is(pg_temp.code($$DELETE FROM royalty_contest_delay$$), '42501', 'la plateforme ne supprime pas un délai');
RESET SESSION AUTHORIZATION;

-- 8. Le délai du prestataire s'applique aux nouvelles contestations ------------------------------------------------------------------
SET LOCAL SESSION AUTHORIZATION t14i_app;
SELECT set_config('app.operator_id', pg_temp.id('1a01')::text, true);
SELECT is((SELECT days FROM royalty_contest_delay), 5, 'A lit son délai');
SELECT is((SELECT (contest_deadline - contested_at)::text FROM royalty_line_transition(pg_temp.id('1f90b'), 'CONTEST', pg_temp.id('1b00a01'), 'contestation avec délai réglé', NULL, NULL)),
          '5 days', 'échéance = délai réglé par la plateforme (5 jours)');
SELECT set_config('app.operator_id', pg_temp.id('1a02')::text, true);
SELECT is((SELECT count(*)::int FROM royalty_contest_delay), 0, 'B ne lit pas le délai de A');
RESET SESSION AUTHORIZATION;

-- 9. Aucune écriture au grand livre pendant les transitions --------------------------------------------------------------------------
SELECT is((SELECT p || '|' || j FROM before), (SELECT count(*) || '|' || (SELECT count(*) FROM journal_transaction) FROM posting),
          'transitions comprises : posting et journal_transaction inchangés');

SELECT * FROM finish();
ROLLBACK;
