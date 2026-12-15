-- Appels des stands (migration 0112, mission 14i, lot WP02 ; ADR-328) — pgTAP, écrit à la main.
-- Un seul appel non clos par terminal ; transitions permises et refusées ; terminal sans point de vente ou non actif ;
-- événement non LIVE / CLOSED ; isolement entre prestataires ; droits exacts de cashless_app (SELECT seulement).
-- A FAIRE RELIRE PAR UNE PERSONNE : la liste des droits attendus est la source de vérité de la table.
-- Lancer : pg_prove -d <base> tests/tests_14i_stand_calls.sql (base migrée, roles.sql et post-roles.sql rejoués).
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

-- 1. Données (propriétaire) --------------------------------------------------------------------------------------------
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('141a01'), 'OPERATOR', 'Prestataire A', 'SN'), (pg_temp.id('141a02'), 'OPERATOR', 'Prestataire B', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, parent_id) VALUES
 (pg_temp.id('141b01'), 'ORGANIZER', pg_temp.id('141a01'), 'Organisateur A', NULL),
 (pg_temp.id('141b02'), 'ORGANIZER', pg_temp.id('141a02'), 'Organisateur B', NULL),
 (pg_temp.id('141c01'), 'MERCHANT', pg_temp.id('141a01'), 'Commerçant A', pg_temp.id('141b01')),
 (pg_temp.id('141c02'), 'MERCHANT', pg_temp.id('141a02'), 'Commerçant B', pg_temp.id('141b02'));
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('141d01'), 'SN', 140014, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status) VALUES
 (pg_temp.id('141e01'), pg_temp.id('141a01'), pg_temp.id('141b01'), 'Événement A live', 'XOF', 'Africa/Dakar', pg_temp.id('141d01'), 'ORGANIZER', 'LIVE'),
 (pg_temp.id('141e02'), pg_temp.id('141a01'), pg_temp.id('141b01'), 'Événement A clos', 'XOF', 'Africa/Dakar', pg_temp.id('141d01'), 'ORGANIZER', 'CLOSED'),
 (pg_temp.id('141e03'), pg_temp.id('141a01'), pg_temp.id('141b01'), 'Événement A en clôture', 'XOF', 'Africa/Dakar', pg_temp.id('141d01'), 'ORGANIZER', 'CLOSING'),
 (pg_temp.id('141e04'), pg_temp.id('141a02'), pg_temp.id('141b02'), 'Événement B live', 'XOF', 'Africa/Dakar', pg_temp.id('141d01'), 'ORGANIZER', 'LIVE');
INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to) VALUES
 (pg_temp.id('141f01'), pg_temp.id('141a01'), pg_temp.id('141e01'), pg_temp.id('141c01'), 'INTERNAL', pg_temp.id('141b01')),
 (pg_temp.id('141f02'), pg_temp.id('141a02'), pg_temp.id('141e04'), pg_temp.id('141c02'), 'INTERNAL', pg_temp.id('141b02'));
INSERT INTO point_of_sale (id, operator_id, participation_id, name) VALUES
 (pg_temp.id('141901'), pg_temp.id('141a01'), pg_temp.id('141f01'), 'Stand A'),
 (pg_temp.id('141902'), pg_temp.id('141a02'), pg_temp.id('141f02'), 'Stand B');
INSERT INTO device (id, operator_id, event_id, pos_id, serial, status) VALUES
 (pg_temp.id('1410d1'), pg_temp.id('141a01'), pg_temp.id('141e01'), pg_temp.id('141901'), 'T-14I-1', 'ACTIVE'),
 (pg_temp.id('1410d2'), pg_temp.id('141a01'), pg_temp.id('141e01'), NULL,                 'T-14I-2', 'ACTIVE'),
 (pg_temp.id('1410d3'), pg_temp.id('141a01'), pg_temp.id('141e01'), pg_temp.id('141901'), 'T-14I-3', 'SUSPENDED'),
 (pg_temp.id('1410d4'), pg_temp.id('141a01'), pg_temp.id('141e02'), pg_temp.id('141901'), 'T-14I-4', 'ACTIVE'),
 (pg_temp.id('1410d5'), pg_temp.id('141a01'), pg_temp.id('141e03'), pg_temp.id('141901'), 'T-14I-5', 'ACTIVE'),
 (pg_temp.id('1410d6'), pg_temp.id('141a01'), pg_temp.id('141e01'), pg_temp.id('141901'), 'T-14I-6', 'ACTIVE'),
 (pg_temp.id('1410d7'), pg_temp.id('141a02'), pg_temp.id('141e04'), pg_temp.id('141902'), 'T-14I-7', 'ACTIVE');
ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- fixtures : statuts posés directement (annulé par ROLLBACK)

-- 2. Droits, RLS --------------------------------------------------------------------------------------------------------
SELECT is((SELECT coalesce(string_agg(grantee || ':' || privilege_type, ' ' ORDER BY grantee, privilege_type), '')
             FROM information_schema.role_table_grants
            WHERE table_schema = 'public' AND table_name = 'stand_call'
              AND grantee <> (SELECT tableowner FROM pg_tables WHERE schemaname = 'public' AND tablename = 'stand_call')),
          'cashless_app:SELECT', 'stand_call : cashless_app lit seulement, aucun autre rôle n''y accède');
SELECT ok((SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = 'public.stand_call'::regclass),
          'stand_call : RLS activée et forcée');
SELECT policies_are('public', 'stand_call', ARRAY['tenant_isolation'], 'stand_call : seule la politique tenant_isolation');
SELECT is((SELECT coalesce(string_agg(p.proname, ' ' ORDER BY p.proname), '')
             FROM pg_proc p, aclexplode(p.proacl) a
            WHERE p.proname IN ('stand_call_create', 'stand_call_cancel', 'stand_call_take', 'stand_call_close')
              AND a.grantee = (SELECT oid FROM pg_roles WHERE rolname = 'cashless_app') AND a.privilege_type = 'EXECUTE'),
          'stand_call_cancel stand_call_close stand_call_create stand_call_take',
          'les quatre fonctions sont exécutables par cashless_app');
SELECT is((SELECT count(*)::int FROM pg_proc p, aclexplode(p.proacl) a
            WHERE p.proname LIKE 'stand_call_%' AND a.grantee = 0), 0, 'aucune fonction d''appel exécutable par PUBLIC');
SELECT is((SELECT count(*)::int FROM pg_proc p, pg_roles r
            WHERE p.proname LIKE 'stand_call_%' AND r.rolname = 'cashless_platform'
              AND has_function_privilege(r.oid, p.oid, 'EXECUTE')), 0, 'cashless_platform n''exécute aucune fonction d''appel');
SELECT is((SELECT count(*)::int FROM pg_proc WHERE proname LIKE 'stand_call_%' AND prosecdef
             AND proconfig @> ARRAY['search_path=public, pg_temp']), 4, 'quatre fonctions DEFINER, search_path figé');

-- 3. Création (sous cashless_app, prestataire A) ---------------------------------------------------------------------
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('141a01')::text, true);
SELECT set_config('t14i.c1', (SELECT id::text FROM stand_call_create(pg_temp.id('1410d1'), 'WRISTBAND_REFUSED', '  bracelet refusé  ')), true);
SELECT is((SELECT status || '|' || reason || '|' || note || '|' || event_id::text || '|' || pos_id::text
             FROM stand_call WHERE id = current_setting('t14i.c1')::uuid),
          'OPEN|WRISTBAND_REFUSED|bracelet refusé|' || pg_temp.id('141e01') || '|' || pg_temp.id('141901'),
          'création : appel OPEN, contexte copié du terminal, note rognée');
SELECT is(pg_temp.code($$SELECT stand_call_create(pg_temp.id('1410d1'), 'OTHER', NULL)$$), 'CL029',
          'un seul appel ouvert par terminal : CL029');
SELECT is(pg_temp.code($$SELECT stand_call_create(pg_temp.id('1410d2'), 'OTHER', NULL)$$), 'CL029', 'terminal sans point de vente : CL029');
SELECT is(pg_temp.code($$SELECT stand_call_create(pg_temp.id('1410d3'), 'OTHER', NULL)$$), 'CL030', 'terminal suspendu : CL030');
SELECT is(pg_temp.code($$SELECT stand_call_create(pg_temp.id('1410d4'), 'OTHER', NULL)$$), 'CL029', 'événement CLOSED : CL029');
SELECT is(pg_temp.code($$SELECT stand_call_create(pg_temp.id('1410d5'), 'OTHER', NULL)$$), 'CL029', 'événement non LIVE (CLOSING) : CL029');
SELECT is(pg_temp.code($$SELECT stand_call_create(pg_temp.id('1410d6'), 'PANNE', NULL)$$), 'CL001', 'raison inconnue : CL001');
SELECT is(pg_temp.code($$SELECT stand_call_create(pg_temp.id('1410d6'), 'OTHER', repeat('x', 141))$$), 'CL001', 'note de plus de 140 caractères : CL001');
SELECT is(pg_temp.code($$SELECT stand_call_create(pg_temp.id('1410d7'), 'OTHER', NULL)$$), 'P0002',
          'terminal d''un autre prestataire : objet introuvable');
SELECT is(pg_temp.code($$INSERT INTO stand_call (operator_id, event_id, device_id, pos_id, reason)
          VALUES (pg_temp.id('141a01'), pg_temp.id('141e01'), pg_temp.id('1410d6'), pg_temp.id('141901'), 'OTHER')$$), '42501',
          'écriture directe refusée à cashless_app');
SELECT is(pg_temp.code($$UPDATE stand_call SET status = 'CLOSED'$$), '42501', 'mise à jour directe refusée');
SELECT is(pg_temp.code($$DELETE FROM stand_call$$), '42501', 'suppression directe refusée');
SELECT is((SELECT count(*)::int FROM stand_call), 1, 'A voit son appel');

-- 4. Isolement : B ne voit rien d'A et ne peut rien faire sur ses appels ---------------------------------------------
SELECT set_config('app.operator_id', pg_temp.id('141a02')::text, true);
SELECT is((SELECT count(*)::int FROM stand_call), 0, 'B ne voit pas l''appel de A (RLS)');
SELECT is(pg_temp.code(format($$SELECT stand_call_take(%L, pg_temp.id('14ba01'))$$, current_setting('t14i.c1')::uuid)), 'P0002', 'B ne prend pas l''appel de A');
SELECT is(pg_temp.code(format($$SELECT stand_call_close(%L, pg_temp.id('14ba01'), 'RESOLVED')$$, current_setting('t14i.c1')::uuid)), 'P0002', 'B ne clôt pas l''appel de A');
SELECT is(pg_temp.code($$SELECT stand_call_cancel(pg_temp.id('1410d1'))$$), 'P0002', 'B n''annule pas l''appel du terminal de A');
SELECT is(pg_temp.code($$SELECT stand_call_create(pg_temp.id('1410d1'), 'OTHER', NULL)$$), 'P0002', 'B n''appelle pas depuis le terminal de A');
SELECT lives_ok($$SELECT stand_call_create(pg_temp.id('1410d7'), 'TERMINAL', NULL)$$, 'contrôle positif : B appelle depuis son terminal');
SELECT set_config('app.operator_id', pg_temp.id('141a01')::text, true);

-- 5. Prise et clôture -----------------------------------------------------------------------------------------------------
SELECT is(pg_temp.code(format($$SELECT stand_call_close(%L, pg_temp.id('14ba01'), 'RESOLVED')$$, current_setting('t14i.c1')::uuid)), 'CL029',
          'clore un appel non pris : CL029');
SELECT is(pg_temp.code(format($$SELECT stand_call_take(%L, NULL)$$, current_setting('t14i.c1')::uuid)), 'CL001', 'prise sans personne : CL001');
SELECT is((SELECT status || '|' || taken_by::text FROM stand_call_take(current_setting('t14i.c1')::uuid, pg_temp.id('14ba01'))),
          'TAKEN|' || pg_temp.id('14ba01'), 'prise : TAKEN, preneur enregistré');
SELECT is(pg_temp.code(format($$SELECT stand_call_take(%L, pg_temp.id('14ba02'))$$, current_setting('t14i.c1')::uuid)), 'CL029',
          'prise d''un appel déjà pris : CL029');
SELECT is(pg_temp.code(format($$SELECT stand_call_close(%L, pg_temp.id('14ba02'), 'RESOLVED')$$, current_setting('t14i.c1')::uuid)), 'CL041',
          'seul le preneur clôt : CL041');
SELECT is(pg_temp.code(format($$SELECT stand_call_close(%L, pg_temp.id('14ba01'), 'CANCELLED_BY_STAND')$$, current_setting('t14i.c1')::uuid)), 'CL001',
          'CANCELLED_BY_STAND n''est pas une issue du superviseur : CL001');
SELECT is(pg_temp.code(format($$SELECT stand_call_close(%L, pg_temp.id('14ba01'), 'FINI')$$, current_setting('t14i.c1')::uuid)), 'CL001', 'issue inconnue : CL001');
SELECT is((SELECT status || '|' || outcome || '|' || closed_by::text FROM stand_call_close(current_setting('t14i.c1')::uuid, pg_temp.id('14ba01'), 'RESOLVED')),
          'CLOSED|RESOLVED|' || pg_temp.id('14ba01'), 'clôture : CLOSED, issue et auteur enregistrés');
SELECT is(pg_temp.code(format($$SELECT stand_call_close(%L, pg_temp.id('14ba01'), 'RESOLVED')$$, current_setting('t14i.c1')::uuid)), 'CL029', 'clore deux fois : CL029');
SELECT is(pg_temp.code(format($$SELECT stand_call_take(%L, pg_temp.id('14ba01'))$$, current_setting('t14i.c1')::uuid)), 'CL029', 'prendre un appel clos : CL029');
SELECT is(pg_temp.code($$SELECT stand_call_cancel(pg_temp.id('1410d1'))$$), 'P0002', 'annuler sans appel ouvert : introuvable');
SELECT lives_ok($$SELECT stand_call_create(pg_temp.id('1410d1'), 'CASH', NULL)$$, 'après clôture, un nouvel appel est permis');

-- 6. Annulation par le terminal (appel ouvert, puis appel pris) ------------------------------------------------------------
SELECT is((SELECT status || '|' || outcome || '|' || coalesce(closed_by::text, 'NULL') FROM stand_call_cancel(pg_temp.id('1410d1'))),
          'CLOSED|CANCELLED_BY_STAND|NULL', 'annulation d''un appel OPEN : closed_by nul');
SELECT lives_ok($$SELECT stand_call_create(pg_temp.id('1410d1'), 'OTHER', NULL)$$, 'nouvel appel');
SELECT lives_ok($$SELECT stand_call_take((SELECT id FROM stand_call WHERE device_id = pg_temp.id('1410d1') AND status = 'OPEN'),
                   pg_temp.id('14ba01'))$$, 'prise du nouvel appel');
SELECT is((SELECT status || '|' || outcome FROM stand_call_cancel(pg_temp.id('1410d1'))), 'CLOSED|CANCELLED_BY_STAND',
          'annulation d''un appel TAKEN par le terminal');

-- 7. Événement CLOSED : prise et clôture refusées ---------------------------------------------------------------------------
SELECT lives_ok($$SELECT stand_call_create(pg_temp.id('1410d6'), 'OTHER', NULL)$$, 'appel sur l''événement live');
SELECT lives_ok($$SELECT stand_call_take((SELECT id FROM stand_call WHERE device_id = pg_temp.id('1410d6') AND status = 'OPEN'),
                   pg_temp.id('14ba01'))$$, 'prise avant la clôture de l''événement');
RESET ROLE;
UPDATE event SET status = 'CLOSED' WHERE id = pg_temp.id('141e01');
SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code($$SELECT stand_call_close((SELECT id FROM stand_call WHERE device_id = pg_temp.id('1410d6') AND status = 'TAKEN'),
                         pg_temp.id('14ba01'), 'RESOLVED')$$), 'CL029', 'clôture refusée quand l''événement est CLOSED');
RESET ROLE;
UPDATE event SET status = 'LIVE' WHERE id = pg_temp.id('141e01');
INSERT INTO stand_call (operator_id, event_id, device_id, pos_id, reason)
VALUES (pg_temp.id('141a01'), pg_temp.id('141e01'), pg_temp.id('1410d5'), pg_temp.id('141901'), 'OTHER');
UPDATE event SET status = 'CLOSED' WHERE id = pg_temp.id('141e01');
SET LOCAL ROLE cashless_app;
SELECT set_config('app.operator_id', pg_temp.id('141a01')::text, true);
SELECT is(pg_temp.code($$SELECT stand_call_take((SELECT id FROM stand_call WHERE device_id = pg_temp.id('1410d5') AND status = 'OPEN'),
                         pg_temp.id('14ba01'))$$), 'CL029', 'prise refusée quand l''événement est CLOSED');
RESET ROLE;

-- 8. Invariants de la table (propriétaire) -----------------------------------------------------------------------------------
SELECT is(pg_temp.code($$INSERT INTO stand_call (operator_id, event_id, device_id, pos_id, reason)
          VALUES (pg_temp.id('141a01'), pg_temp.id('141e01'), pg_temp.id('1410d6'), pg_temp.id('141901'), 'OTHER')$$), '23505',
          'index unique partiel : un seul appel non clos par terminal, même pour le propriétaire');
SELECT is(pg_temp.code($$INSERT INTO stand_call (operator_id, event_id, device_id, pos_id, reason, status)
          VALUES (pg_temp.id('141a01'), pg_temp.id('141e01'), pg_temp.id('1410d2'), pg_temp.id('141901'), 'OTHER', 'CLOSED')$$), '23514',
          'CHECK : un appel CLOSED porte une issue');
SELECT is(pg_temp.code($$INSERT INTO stand_call (operator_id, event_id, device_id, pos_id, reason, taken_by)
          VALUES (pg_temp.id('141a01'), pg_temp.id('141e01'), pg_temp.id('1410d2'), pg_temp.id('141901'), 'OTHER', pg_temp.id('14ba01'))$$), '23514',
          'CHECK : preneur et date posés ensemble');

SELECT * FROM finish();
ROLLBACK;
