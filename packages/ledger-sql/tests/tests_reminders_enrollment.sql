-- Mission RS, G, lot WP17 (migration 0141 ; FR-401 à FR-404 ; ADR-305, ADR-306, ADR-414 ;
-- SPECIFICATION §4.2, §12.1) — pgTAP,
-- écrit à la main. Rappels depuis l'entrée dans l'état (1 h, 6 h, puis chaque 24 h), escalade au 4e
-- envoi, e-mail seul,
-- arrêt à CLOSED, reprise d'une base existante sans rattrapage ; réglages d'enrôlement (3 à 10, 5 à
-- 200) et leur alerte.
-- A FAIRE RELIRE PAR UNE PERSONNE (fonctions DEFINER hors tenant, droits de la base).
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

INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('41a001'), 'OPERATOR', 'Prestataire A', 'SN'), (pg_temp.id('41a002'), 'OPERATOR',
     'Prestataire B', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('41b001'), 'ORGANIZER', pg_temp.id('41a001'), 'Organisateur A');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('41c001'), 'SN', 200141, '2026-01-01', 'ORGANIZER');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
    funds_holder, status, ends_at)
SELECT pg_temp.id(v.id), pg_temp.id('41a001'), pg_temp.id('41b001'), v.name, 'XOF', 'Africa/Dakar',
    pg_temp.id('41c001'),
       'ORGANIZER', v.status::event_status, v.ends_at::timestamptz
  FROM (VALUES ('41e001', 'En clôture', 'DRAFT', NULL), ('41e002', 'En direct', 'DRAFT',
      '2031-05-01 12:00:00+00'),
               ('41e003', 'Sans histoire', 'DRAFT', NULL), ('41e004', 'Retard', 'DRAFT', NULL),
               ('41e005', 'Base existante', 'DRAFT', NULL)) v(id, name, status, ends_at);
INSERT INTO app_user (id, operator_id, issuer, subject, email, phone, display_name) VALUES
 (pg_temp.id('41f001'), pg_temp.id('41a001'), 'https://idp.test', 'w1', 'o1@exemple.test',
     '+221700000001', 'O1'),
 (pg_temp.id('41f005'), pg_temp.id('41a001'), 'https://idp.test', 'w5', 'p1@exemple.test',
     '+221700000005', 'P1');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('41f001'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('41b001'), NULL),
 (pg_temp.id('41f005'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('41a001'), NULL);
-- fixtures : statuts posés directement (annulé par ROLLBACK)
ALTER TABLE event DISABLE TRIGGER event_status_guard;

CREATE FUNCTION pg_temp.enter(p_event text, p_status text, p_at text) RETURNS void LANGUAGE sql AS
    $$
  UPDATE event SET status = p_status::event_status WHERE id = pg_temp.id(p_event);
  INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id,
      changed_at)
  VALUES (pg_temp.id('41a001'), pg_temp.id(p_event), 'LIVE', p_status::event_status,
      pg_temp.id('41f001'), p_at::timestamptz);
$$;
CREATE FUNCTION pg_temp.run(p_now text) RETURNS integer LANGUAGE sql AS
  $$ SELECT ops_issue_closing_reminders(p_now::timestamptz) $$;
CREATE FUNCTION pg_temp.cnt(p_event text, p_kind text DEFAULT NULL) RETURNS integer LANGUAGE sql AS
  $$ SELECT count(*)::int FROM staff_notification
      WHERE event_id = pg_temp.id(p_event) AND (p_kind IS NULL OR kind = p_kind) $$;
CREATE FUNCTION pg_temp.due(p_event text, p_step text) RETURNS text LANGUAGE sql AS
  $$ SELECT to_char(next_due_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS') || '|' ||
      reminder_count
       FROM event_reminder WHERE event_id = pg_temp.id(p_event) AND expected_step = p_step $$;

-- 1. CLOSING entré à T = 2031-03-01 00:00 : T+1 h, T+6 h, T+30 h, T+54 h… ; conditions non remplies
-- (aucun grand livre).
SELECT pg_temp.enter('41e001', 'CLOSING', '2031-03-01 00:00:00+00');
SELECT is(pg_temp.run('2031-03-01 00:59:59+00'), 0, 'une seconde avant entrée + 1 h : rien');
SELECT is(pg_temp.run('2031-03-01 01:00:00+00'), 1,
    'entrée + 1 h : rappel 1 à l''ORGANIZER_ADMIN, sans attendre les conditions');
SELECT is(pg_temp.run('2031-03-01 01:00:00+00'), 0, 'passage rejoué : aucun doublon');
SELECT is(pg_temp.run('2031-03-01 05:59:59+00'), 0, 'une seconde avant entrée + 6 h : rien');
SELECT is(pg_temp.run('2031-03-01 06:00:00+00'), 1, 'entrée + 6 h : rappel 2');
SELECT is(pg_temp.run('2031-03-02 05:59:59+00'), 0, 'une seconde avant entrée + 30 h : rien');
SELECT is(pg_temp.run('2031-03-02 06:00:00+00'), 1, 'entrée + 30 h : rappel 3');
SELECT is(pg_temp.cnt('41e001', 'CLOSING_ESCALATION'), 0, 'aucune escalade au 3e envoi');
SELECT is((SELECT escalated_at FROM event_reminder WHERE event_id = pg_temp.id('41e001')), NULL,
    'pas encore escaladé');
SELECT is(pg_temp.run('2031-03-03 06:00:00+00'), 2,
    'entrée + 54 h, 4e envoi : ORGANIZER_ADMIN et OPERATOR_ADMIN');
SELECT is((SELECT recipient_user_id FROM staff_notification WHERE event_id = pg_temp.id('41e001')
    AND kind = 'CLOSING_ESCALATION'),
  pg_temp.id('41f005'), 'escalade : l''OPERATOR_ADMIN du prestataire');
SELECT is(pg_temp.run('2031-03-04 06:00:00+00'), 1, '5e envoi : escalade une seule fois par étape');
SELECT is(pg_temp.due('41e001', 'RECONCILING'), '2031-03-05 06:00:00|5',
    'échéance suivante : + 24 h');

-- 2. Canaux (ADR-414) : e-mail et cloche seulement, rappel comme escalade.
SELECT is((SELECT string_agg(DISTINCT d.channel, ',' ORDER BY d.channel) FROM notification_delivery
    d
             JOIN staff_notification n ON n.id = d.notification_id WHERE n.event_id =
                 pg_temp.id('41e001')),
  'EMAIL', 'aucune livraison SMS ni WHATSAPP, pour les rappels comme pour l''escalade');
SELECT is((SELECT count(*)::int FROM notification_delivery d JOIN staff_notification n ON n.id =
    d.notification_id
            WHERE n.event_id = pg_temp.id('41e001')), pg_temp.cnt('41e001'),
                'une livraison par notification');

-- 3. Passage à l'état suivant : la série s'arrête, la cadence repart de la nouvelle entrée ; retard
-- : un seul envoi.
SELECT pg_temp.enter('41e001', 'RECONCILING', '2031-03-10 00:00:00+00');
SELECT is(pg_temp.run('2031-03-10 00:59:59+00'), 0,
    'état suivant : rien avant sa propre entrée + 1 h');
SELECT is((SELECT resolved_reason FROM event_reminder WHERE event_id = pg_temp.id('41e001') AND
    expected_step = 'RECONCILING'),
  'STEP_REACHED', 'série précédente résolue');
SELECT is(pg_temp.run('2031-03-10 01:00:00+00'), 1, 'entrée + 1 h : rappel de l''étape SETTLING');
SELECT is((SELECT reminder_no FROM staff_notification WHERE event_id = pg_temp.id('41e001') AND
    expected_step = 'SETTLING'), 1,
  'numérotation repartie à 1');
SELECT is(pg_temp.run('2031-03-20 00:00:00+00'), 1,
    'travailleur arrêté dix jours : un seul envoi, pas de rafale');
SELECT is(pg_temp.due('41e001', 'SETTLING'), '2031-03-20 06:00:00|2',
    'échéance suivante alignée sur l''entrée, dans le futur');

-- 4. SETTLING : mêmes échéances et même escalade (ADR-420 point 4, ADR-411), étape attendue
-- CLOSED ; arrêt à CLOSED ; état sans historique : aucun rappel.
SELECT pg_temp.enter('41e001', 'SETTLING', '2031-03-21 00:00:00+00');
SELECT is(pg_temp.run('2031-03-21 00:59:59+00'), 0, 'SETTLING : rien avant entrée + 1 h');
SELECT is(pg_temp.run('2031-03-21 01:00:00+00'), 1, 'SETTLING : entrée + 1 h, rappel 1');
SELECT is(pg_temp.run('2031-03-21 06:00:00+00'), 1, 'SETTLING : entrée + 6 h, rappel 2');
SELECT is(pg_temp.run('2031-03-22 06:00:00+00'), 1, 'SETTLING : entrée + 30 h, rappel 3');
SELECT is(pg_temp.run('2031-03-23 06:00:00+00'), 2, 'SETTLING : 4e envoi avec escalade');
SELECT is((SELECT count(*)::int FROM staff_notification WHERE event_id = pg_temp.id('41e001')
            AND kind = 'CLOSING_ESCALATION' AND expected_step = 'CLOSED'), 1,
  'SETTLING : une escalade, sur l''étape CLOSED');
SELECT is(pg_temp.due('41e001', 'CLOSED'), '2031-03-24 06:00:00|4', 'SETTLING : puis + 24 h');
SELECT pg_temp.enter('41e001', 'CLOSED', '2031-03-24 00:00:00+00');
SELECT is(pg_temp.run('2031-04-30 00:00:00+00'), 0, 'CLOSED : plus aucun rappel');
SELECT is((SELECT count(*)::int FROM event_reminder WHERE event_id = pg_temp.id('41e001') AND
    resolved_at IS NULL), 0,
  'CLOSED : toutes les séries résolues');
UPDATE event SET status = 'CLOSING' WHERE id = pg_temp.id('41e003');
SELECT is(pg_temp.run('2031-04-30 00:00:00+00'), 0,
    'CLOSING sans ligne d''historique : entrée inconnue, aucun rappel');
SELECT pg_temp.enter('41e003', 'CLOSED', '2031-04-30 00:00:00+00');
SELECT is(pg_temp.run('2031-05-01 00:00:00+00'), 0,
    'événement CLOSED sans série antérieure : aucun rappel');

-- 5. LIVE après sa fin : ends_at + 1 h (jamais avant), puis toutes les 6 h ; escalade au 4e envoi.
UPDATE event SET status = 'LIVE' WHERE id = pg_temp.id('41e002');
SELECT is(pg_temp.run('2031-05-01 12:59:59+00'), 0, 'LIVE : rien avant ends_at + 1 h');
SELECT is(pg_temp.run('2031-05-01 13:00:00+00'), 1, 'LIVE : ends_at + 1 h');
SELECT is(pg_temp.run('2031-05-01 19:00:04+00'), 1, 'LIVE : + 6 h (passage en retard de 4 s)');
SELECT is(pg_temp.due('41e002', 'CLOSING'), '2031-05-02 01:00:00|2',
    'LIVE : échéance alignée, sans dérive');
SELECT is(pg_temp.run('2031-05-02 01:00:00+00'), 1, 'LIVE : 3e');
SELECT is(pg_temp.run('2031-05-02 07:00:00+00'), 2, 'LIVE : 4e envoi, avec escalade');
UPDATE event SET status = 'CLOSED' WHERE id = pg_temp.id('41e002');

-- 6. Base existante (reprise à la migration) : rien pour le passé, seulement les échéances futures.
SELECT pg_temp.enter('41e004', 'CLOSING', '2031-06-01 00:00:00+00');
SELECT pg_temp.enter('41e005', 'RECONCILING', '2031-06-01 00:00:00+00');
INSERT INTO event_reminder (operator_id, event_id, expected_step, trigger, reminder_count,
    last_sent_at, next_due_at) VALUES
 (pg_temp.id('41a001'), pg_temp.id('41e005'), 'SETTLING', 'NEXT_STEP_READY', 2,
     '2031-06-02 00:00:00+00', '2031-06-03 00:00:00+00');
SELECT lives_ok($$SELECT ops_reminder_realign('2031-06-10 12:00:00+00')$$,
    'reprise d''une base existante');
SELECT is(pg_temp.run('2031-06-10 12:00:00+00'), 0,
    'premier passage après la reprise : aucun envoi pour le passé');
SELECT is(pg_temp.due('41e004', 'RECONCILING'), '2031-06-11 06:00:00|0',
    'jamais rappelé : prochaine échéance future');
SELECT is(pg_temp.due('41e005', 'SETTLING'), '2031-06-11 06:00:00|2',
    'série en cours : réalignée sur l''entrée, compte gardé');
SELECT is(pg_temp.run('2031-06-11 06:00:00+00'), 2,
    'à l''échéance future : un rappel par événement');

-- 7. Réglages d'enrôlement : bornes en base (SQL direct).
CREATE FUNCTION pg_temp.cfg(p_op text, p_settings jsonb) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.code(format($q$INSERT INTO config_version (operator_id, scope_type, scope_id,
      version, valid_from, settings)
    SELECT %1$L, 'OPERATOR', %1$L, coalesce(max(version), 0) + 1, clock_timestamp(), %2$L
      FROM config_version WHERE scope_type = 'OPERATOR' AND scope_id = %1$L$q$, pg_temp.id(p_op),
          p_settings))
$$;
SELECT is(pg_temp.cfg('41a001', jsonb_build_object(k, v)), '23514', k || ' = ' || v::text ||
    ' refusé')
  FROM (VALUES ('enrollment_max_failures_per_hour', to_jsonb(11)),
      ('enrollment_max_failures_per_hour', to_jsonb(2)),
               ('enrollment_max_failures_per_hour', to_jsonb(3.5)),
                   ('enrollment_max_failures_per_hour', to_jsonb('5'::text)),
               ('enrollment_max_failures_per_hour', 'null'::jsonb),
                   ('enrollment_alert_failures_per_hour', to_jsonb(4)),
               ('enrollment_alert_failures_per_hour', to_jsonb(201))) v(k, v);

-- 8. Seuil du code : 6 par défaut, réglage du prestataire pour un code ouvert, 6 pour tout autre
-- code (aucun oracle).
CREATE FUNCTION pg_temp.h(p text) RETURNS bytea LANGUAGE sql IMMUTABLE AS
  $$ SELECT sha256(convert_to('0141 ' || p, 'UTF8')) $$;
INSERT INTO device_enrollment_code (operator_id, code_hash, event_id, personal_phone, created_by,
    created_at, expires_at)
SELECT pg_temp.id('41a001'), pg_temp.h(c), pg_temp.id('41e001'), false, pg_temp.id('41f001'), now(),
    now() + interval '1 day'
  FROM unnest(ARRAY['ouvert', 'rafale']) c;
INSERT INTO device_enrollment_code (operator_id, code_hash, event_id, personal_phone, created_by,
    created_at, expires_at)
VALUES (pg_temp.id('41a001'), pg_temp.h('expiré'), pg_temp.id('41e001'), false,
    pg_temp.id('41f001'),
        now() - interval '2 days', now() - interval '1 day');
CREATE FUNCTION pg_temp.fail(p_code text, p_n int) RETURNS void LANGUAGE sql AS $$
  INSERT INTO device_enrollment_attempt (operator_id, code_hash, address, result)
  SELECT CASE WHEN p_code IN ('ouvert', 'rafale', 'expiré') THEN pg_temp.id('41a001') END,
      pg_temp.h(p_code),
         ('10.41.0.' || n)::inet, 'CODE_INVALID' FROM generate_series(1, p_n) n
$$;
CREATE FUNCTION pg_temp.over(p_code text) RETURNS boolean LANGUAGE sql AS
  $$ SELECT enrollment_attempts_exceeded(pg_temp.h(p_code), '192.0.2.41'::inet) $$;
SELECT pg_temp.fail('ouvert', 5), pg_temp.fail('inconnu', 5);
SELECT is(pg_temp.over('ouvert'), false, 'défaut : 5 échecs, le 6e essai passe');
SELECT pg_temp.fail('ouvert', 1), pg_temp.fail('inconnu', 1);
SELECT is(pg_temp.over('ouvert'), true, 'défaut 6 : après 6 échecs, le 7e est refusé');
SELECT is(pg_temp.over('inconnu'), true, 'code inconnu : même seuil par défaut');
SELECT is(pg_temp.cfg('41a001', '{"enrollment_max_failures_per_hour": 10}'), NULL, '10 accepté');
SELECT is(pg_temp.over('ouvert'), false, 'réglage 10 : lu sur la dernière version du prestataire');
SELECT is(pg_temp.over('inconnu'), true, 'réglage 10 : un code inconnu reste à 6');
SELECT is(pg_temp.cfg('41a001', '{"enrollment_max_failures_per_hour": 3}'), NULL, '3 accepté');
SELECT pg_temp.fail('expiré', 3);
SELECT is(pg_temp.over('expiré'), false, 'code fermé (expiré) : seuil par défaut, pas le réglage');
SELECT is(ARRAY(SELECT record_enrollment_refusal(pg_temp.h('rafale'), ('10.41.1.' || n)::inet,
    'ATTESTATION_FAILED',
                  'raison', 'SER', 'ANDROID', 'o', '00000000-0000-0000-0000-000000000041') FROM
                      generate_series(1, 6) n ORDER BY n),
  ARRAY[true, true, true, true, false, false],
      'réglage 3 : la rafale écrit 3 refus et une trace RATE_LIMITED, rien ensuite');
SELECT is(pg_temp.cfg('41a001', '{}'), NULL, 'version sans le réglage');
SELECT is(pg_temp.over('expiré'), false, 'réglage retiré : retour au défaut');

-- 9. Alerte d'enrôlement : au-delà du seuil (20 par défaut), sur l'heure, par prestataire ;
-- compteurs seuls.
DELETE FROM device_enrollment_attempt;
CREATE FUNCTION pg_temp.alerts() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(failures || '/' || threshold, ',' ORDER BY operator_id), '-')
    FROM ops_enrollment_failure_alerts(NULL) WHERE operator_id IN (pg_temp.id('41a001'),
        pg_temp.id('41a002')) $$;
SELECT pg_temp.fail('ouvert', 20);
INSERT INTO device_enrollment_attempt (operator_id, code_hash, address, result, at)
VALUES (pg_temp.id('41a001'), pg_temp.h('ouvert'), '10.41.2.1', 'CODE_INVALID', now() - interval
    '2 hours'),
       (pg_temp.id('41a001'), pg_temp.h('ouvert'), '10.41.2.2', 'ENROLLED', now()),
       (pg_temp.id('41a001'), pg_temp.h('ouvert'), '10.41.2.3', 'RATE_LIMITED', now());
SELECT is(pg_temp.alerts(), '-',
    '20 échecs dans l''heure : pas d''alerte (au-delà seulement) ; réussite, 429 et ancien exclus');
SELECT pg_temp.fail('ouvert', 1);
SELECT is(pg_temp.alerts(), '21/20', '21e échec : alerte');
SELECT is(pg_temp.cfg('41a001', '{"enrollment_alert_failures_per_hour": 200}'), NULL,
    '200 accepté');
SELECT is(pg_temp.alerts(), '-', 'seuil relevé à 200');
SELECT is(pg_temp.cfg('41a001', '{"enrollment_alert_failures_per_hour": 5}'), NULL, '5 accepté');
SELECT is(pg_temp.alerts(), '21/5', 'seuil 5');

-- 10. Droits.
SELECT ok(has_function_privilege('cashless_maint', 'ops_enrollment_failure_alerts(timestamptz)',
    'EXECUTE'),
  'alerte d''enrôlement : cashless_maint');
SELECT is((SELECT coalesce(string_agg(r || ':' || f, ' '), '')
             FROM unnest(ARRAY['public', 'cashless_app', 'cashless_platform', 'cashless_notifier'])
                 r
             CROSS JOIN unnest(ARRAY['ops_enrollment_failure_alerts(timestamptz)',
                 'ops_reminder_realign(timestamptz)',
               'reminder_next_slot(timestamptz,boolean,timestamptz)',
                   'operator_enrollment_setting(uuid,text,integer)',
               'enrollment_code_limit(bytea)']) f
            WHERE has_function_privilege(r, f::regprocedure, 'EXECUTE')), '',
                'internes et alerte : ni API, ni plateforme');
SELECT ok(NOT has_function_privilege('cashless_maint', 'ops_reminder_realign(timestamptz)',
    'EXECUTE'),
  'reprise : exécutable par la migration seule');
SELECT ok(NOT has_table_privilege('cashless_app', 'event_reminder', 'SELECT'),
    'event_reminder : toujours aucun droit pour l''API');

-- 11. Le seuil d'un code non ouvert (inconnu, utilisé, expiré) reste 6 quel que soit le réglage
-- (ADR-420 point 1) : rien ne les distingue avant ni au seuil. Celui d'un code ouvert vaut le
-- réglage.
INSERT INTO device_enrollment_code (operator_id, code_hash, event_id, personal_phone, created_by,
    created_at, expires_at)
VALUES (pg_temp.id('41a001'), pg_temp.h('borne-ouvert'), pg_temp.id('41e001'), false,
        pg_temp.id('41f001'), now(), now() + interval '1 day'),
       (pg_temp.id('41a001'), pg_temp.h('borne-utilisé'), pg_temp.id('41e001'), false,
        pg_temp.id('41f001'), now(), now() + interval '1 day'),
       (pg_temp.id('41a001'), pg_temp.h('borne-expiré'), pg_temp.id('41e001'), false,
        pg_temp.id('41f001'), now() - interval '2 days', now() - interval '1 day');
-- Code utilisé sans terminal de fixture : contrainte levée, annulé par ROLLBACK.
ALTER TABLE device_enrollment_code DROP CONSTRAINT device_enrollment_code_use;
UPDATE device_enrollment_code SET used_at = now() WHERE code_hash = pg_temp.h('borne-utilisé');
CREATE FUNCTION pg_temp.seuils() RETURNS int[] LANGUAGE sql AS $$
  SELECT array_agg(enrollment_code_limit(pg_temp.h(c)) ORDER BY n)
    FROM unnest(ARRAY['borne-ouvert', 'borne-utilisé', 'borne-expiré', 'borne-inconnu'])
         WITH ORDINALITY u(c, n) $$;
SELECT is(pg_temp.cfg('41a001', '{"enrollment_max_failures_per_hour": 3}'), NULL, 'réglage 3');
SELECT is(pg_temp.seuils(), ARRAY[3, 6, 6, 6], 'réglage 3 : seul le code ouvert suit');
SELECT is(pg_temp.cfg('41a001', '{"enrollment_max_failures_per_hour": 10}'), NULL, 'réglage 10');
SELECT is(pg_temp.seuils(), ARRAY[10, 6, 6, 6], 'réglage 10 : seul le code ouvert suit');

-- 12. Reprise à la migration : 0141 rejouée sur une base existante (annulé par ROLLBACK). Les
-- séries sont réalignées (ops_reminder_realign) et les SMS et WhatsApp en attente abandonnés
-- (ADR-414).
DELETE FROM notification_delivery;
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
    funds_holder, status)
VALUES (pg_temp.id('41e006'), pg_temp.id('41a001'), pg_temp.id('41b001'), 'Arrêté', 'XOF',
    'Africa/Dakar', pg_temp.id('41c001'), 'ORGANIZER', 'SETTLING');
INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id,
    changed_at)
VALUES (pg_temp.id('41a001'), pg_temp.id('41e006'), 'RECONCILING', 'SETTLING',
    pg_temp.id('41f001'), now() - interval '10 days');
INSERT INTO notification_delivery (operator_id, notification_id, channel, next_attempt_at)
SELECT n.operator_id, n.id, c, now()
  FROM (SELECT id, operator_id FROM staff_notification
         WHERE operator_id = pg_temp.id('41a001') ORDER BY id LIMIT 1) n,
       unnest(ARRAY['EMAIL', 'SMS', 'WHATSAPP']) c;
ALTER TABLE config_version DROP CONSTRAINT config_version_enrollment_max,
  DROP CONSTRAINT config_version_enrollment_alert;
DROP FUNCTION reminder_anchor(event), reminder_next_slot(timestamptz, boolean, timestamptz),
  ops_reminder_realign(timestamptz), operator_enrollment_setting(uuid, text, integer),
  enrollment_code_limit(bytea), ops_enrollment_failure_alerts(timestamptz);
\ir ../migrations/0141_reminders_enrollment.sql
SELECT ok((SELECT next_due_at > clock_timestamp() AND reminder_count = 0 FROM event_reminder
            WHERE event_id = pg_temp.id('41e006') AND expected_step = 'CLOSED'),
  'la migration réaligne la base existante : série créée, échéance future, aucun envoi');
SELECT results_eq($$SELECT channel, status FROM notification_delivery ORDER BY channel$$,
  $$VALUES ('EMAIL', 'PENDING'), ('SMS', 'SKIPPED'), ('WHATSAPP', 'SKIPPED')$$,
  'la migration abandonne les SMS et WhatsApp en attente, pas l''e-mail');

SELECT * FROM finish();
ROLLBACK;
