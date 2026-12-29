-- Rappels de clôture et livraisons (migrations 0118 et 0119, mission 14m, lot WP02 ; COM-08 ; ADR-335) — pgTAP, écrit à la main.
-- Cadence aux bornes à la seconde (LIVE tardif : fin prévue + 1 h puis toutes les 6 h ; étape suivante prête : une fois par
-- jour), idempotence d'un passage rejoué, un seul cran par passage, escalade UNIQUE au 4e rappel (OPERATOR_ADMIN du
-- prestataire, les rappels à l'ORGANIZER_ADMIN continuent), résolution quand l'étape est atteinte, destinataires (personnes
-- ACTIVE, attributions non retirées, prestataire de l'événement), prise des livraisons (bail, tentatives, attente croissante,
-- SKIPPED sans configuration, secrets scellés seulement) et marquage lu.
-- FOR UPDATE SKIP LOCKED : prouvé ici par le texte des deux fonctions (une session) ; la prise concurrente à deux connexions
-- est rejouée par les tests Jest du lot WP05 / WP07.
-- Aligné sur la SPEC §12.1 (ADR-414, ADR-411 ; mission RS, 0141) : CLOSING et RECONCILING rappelés
-- 1 h, 6 h puis toutes les
-- 24 h après l'entrée dans l'état, sans attendre les conditions ; e-mail et cloche seulement (les
-- livraisons SMS et WHATSAPP
-- de ces tests sont posées à la main). Cadence, escalade et réglages :
-- tests_reminders_enrollment.sql.
-- A FAIRE RELIRE PAR UNE PERSONNE (fonction DEFINER hors tenant, secrets scellés rendus au notifier).
-- Lancer : pg_prove -d <base> tests/tests_14m_reminders.sql (base migrée, roles.sql et post-roles.sql rejoués).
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

-- 1. Données (propriétaire) ---------------------------------------------------------------------------------------------
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('14ba01'), 'OPERATOR', 'Prestataire A', 'SN'), (pg_temp.id('14ba02'), 'OPERATOR', 'Prestataire B', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name) VALUES
 (pg_temp.id('14bb01'), 'ORGANIZER', pg_temp.id('14ba01'), 'Organisateur A'),
 (pg_temp.id('14bb02'), 'ORGANIZER', pg_temp.id('14ba02'), 'Organisateur B');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('14bc01'), 'SN', 140702, '2026-01-01', 'ORGANIZER');
-- e01 : LIVE, fin prévue le 2026-06-01 12:00 UTC ; e02 : LIVE sans fin prévue ; e03 : DRAFT (passe en CLOSING plus bas) ;
-- e04 : LIVE de B, fin prévue le 2026-07-05.
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status, ends_at) VALUES
 (pg_temp.id('14be01'), pg_temp.id('14ba01'), pg_temp.id('14bb01'), 'Festival A', 'XOF', 'Africa/Dakar', pg_temp.id('14bc01'), 'ORGANIZER', 'LIVE', '2026-06-01 12:00:00+00'),
 (pg_temp.id('14be02'), pg_temp.id('14ba01'), pg_temp.id('14bb01'), 'Sans fin', 'XOF', 'Africa/Dakar', pg_temp.id('14bc01'), 'ORGANIZER', 'LIVE', NULL),
 (pg_temp.id('14be03'), pg_temp.id('14ba01'), pg_temp.id('14bb01'), 'En clôture', 'XOF', 'Africa/Dakar', pg_temp.id('14bc01'), 'ORGANIZER', 'DRAFT', '2026-06-01 12:00:00+00'),
 (pg_temp.id('14be04'), pg_temp.id('14ba02'), pg_temp.id('14bb02'), 'Festival B', 'XOF', 'Africa/Dakar', pg_temp.id('14bc01'), 'ORGANIZER', 'LIVE', '2026-07-05 12:00:00+00');
ALTER TABLE event DISABLE TRIGGER event_status_guard;   -- fixtures : statuts posés directement (annulé par ROLLBACK)
-- Personnes : A : f01 et f02 ORGANIZER_ADMIN de b01, f03 ORGANIZER_ADMIN retiré, f04 ORGANIZER_ADMIN désactivé, f05 et f06
-- OPERATOR_ADMIN de A (f06 sans e-mail), f07 SUPERVISOR (jamais destinataire). B : f11 ORGANIZER_ADMIN, f12 OPERATOR_ADMIN.
INSERT INTO app_user (id, operator_id, issuer, subject, email, phone, display_name) VALUES
 (pg_temp.id('14f001'), pg_temp.id('14ba01'), 'https://idp.test', 'r1', 'f01@exemple.test', '+221700000001', 'F01'),
 (pg_temp.id('14f002'), pg_temp.id('14ba01'), 'https://idp.test', 'r2', 'f02@exemple.test', NULL, 'F02'),
 (pg_temp.id('14f003'), pg_temp.id('14ba01'), 'https://idp.test', 'r3', 'f03@exemple.test', NULL, 'F03'),
 (pg_temp.id('14f004'), pg_temp.id('14ba01'), 'https://idp.test', 'r4', 'f04@exemple.test', NULL, 'F04'),
 (pg_temp.id('14f005'), pg_temp.id('14ba01'), 'https://idp.test', 'r5', 'f05@exemple.test', '+221700000005', 'F05'),
 (pg_temp.id('14f006'), pg_temp.id('14ba01'), 'https://idp.test', 'r6', NULL, '+221700000006', 'F06'),
 (pg_temp.id('14f007'), pg_temp.id('14ba01'), 'https://idp.test', 'r7', 'f07@exemple.test', NULL, 'F07'),
 (pg_temp.id('14f011'), pg_temp.id('14ba02'), 'https://idp.test', 'r11', 'f11@exemple.test', NULL, 'F11'),
 (pg_temp.id('14f012'), pg_temp.id('14ba02'), 'https://idp.test', 'r12', 'f12@exemple.test', NULL, 'F12');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by) VALUES
 (pg_temp.id('14f001'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('14bb01'), NULL),
 (pg_temp.id('14f002'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('14bb01'), NULL),
 (pg_temp.id('14f003'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('14bb01'), NULL),
 (pg_temp.id('14f004'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('14bb01'), NULL),
 (pg_temp.id('14f005'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('14ba01'), NULL),
 (pg_temp.id('14f006'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('14ba01'), NULL),
 (pg_temp.id('14f007'), 'SUPERVISOR', 'EVENT', pg_temp.id('14be01'), NULL),
 (pg_temp.id('14f011'), 'ORGANIZER_ADMIN', 'ORGANIZER', pg_temp.id('14bb02'), NULL),
 (pg_temp.id('14f012'), 'OPERATOR_ADMIN', 'OPERATOR', pg_temp.id('14ba02'), NULL);
UPDATE role_assignment SET revoked_at = now(), revoked_by = pg_temp.id('14f005') WHERE user_id = pg_temp.id('14f003');
UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = pg_temp.id('14f004');

CREATE FUNCTION pg_temp.run(p_now text) RETURNS integer LANGUAGE sql AS $$ SELECT ops_issue_closing_reminders(p_now::timestamptz) $$;
CREATE FUNCTION pg_temp.cnt(p_event text, p_kind text DEFAULT NULL) RETURNS integer LANGUAGE sql AS
  $$ SELECT count(*)::int FROM staff_notification WHERE event_id = pg_temp.id(p_event) AND (p_kind IS NULL OR kind = p_kind) $$;
CREATE FUNCTION pg_temp.rem(p_event text, p_step text) RETURNS text LANGUAGE sql AS
  $$ SELECT trigger || '|' || reminder_count || '|' || coalesce(escalated_at IS NOT NULL, false)::text || '|'
            || coalesce(resolved_reason, '-') FROM event_reminder WHERE event_id = pg_temp.id(p_event) AND expected_step = p_step $$;

-- 2. LIVE tardif : fin prévue + 1 h, puis toutes les 6 h, aux bornes à la seconde ---------------------------------------------
SELECT is(pg_temp.run('2026-06-01 12:59:59+00'), 0, 'une seconde avant ends_at + 1 h : aucun rappel');
SELECT is((SELECT count(*)::int FROM event_reminder WHERE event_id = pg_temp.id('14be01')), 0, 'aucune ligne de rappel avant l''échéance');
SELECT is(pg_temp.run('2026-06-01 13:00:00+00'), 2, 'à ends_at + 1 h pile : un rappel aux deux ORGANIZER_ADMIN actifs (f01, f02)');
SELECT is(pg_temp.rem('14be01', 'CLOSING'), 'LIVE_OVERDUE|1|false|-', 'rappel 1 : LIVE_OVERDUE, pas d''escalade');
SELECT is((SELECT string_agg(recipient_user_id::text, ',' ORDER BY recipient_user_id) FROM staff_notification WHERE event_id = pg_temp.id('14be01')),
  pg_temp.id('14f001') || ',' || pg_temp.id('14f002'), 'destinataires : ni retiré (f03), ni désactivé (f04), ni superviseur, ni autre prestataire');
SELECT is((SELECT count(*)::int FROM notification_delivery d JOIN staff_notification n ON n.id = d.notification_id
            WHERE n.event_id = pg_temp.id('14be01') AND d.status = 'PENDING' AND d.attempts = 0 AND
                d.channel = 'EMAIL'), 2,
                'une livraison PENDING, EMAIL, par notification (ADR-414)');
SELECT is(pg_temp.run('2026-06-01 13:00:00+00'), 0, 'passage rejoué à la même seconde : aucune notification de plus (idempotence)');
SELECT is(pg_temp.run('2026-06-01 18:59:59+00'), 0, 'une seconde avant +6 h : aucun rappel');
SELECT is(pg_temp.run('2026-06-01 19:00:00+00'), 2, 'à +6 h pile : rappel 2');
SELECT is(pg_temp.run('2026-06-02 01:00:00+00'), 2, 'à +12 h : rappel 3');
SELECT is(pg_temp.rem('14be01', 'CLOSING'), 'LIVE_OVERDUE|3|false|-', 'trois rappels, pas d''escalade');
SELECT is(pg_temp.cnt('14be01', 'CLOSING_ESCALATION'), 0, 'aucune escalade avant le 4e rappel');
SELECT is(pg_temp.run('2026-06-02 06:59:59+00'), 0, 'une seconde avant +18 h : aucun rappel');
-- 4e rappel : deux ORGANIZER_ADMIN + escalade aux deux OPERATOR_ADMIN actifs (f05, f06).
SELECT is(pg_temp.run('2026-06-02 07:00:00+00'), 4, '4e rappel : deux rappels et deux escalades (f05, f06)');
SELECT is(pg_temp.rem('14be01', 'CLOSING'), 'LIVE_OVERDUE|4|true|-', 'escalade posée (escalated_at)');
SELECT is((SELECT string_agg(recipient_user_id::text, ',' ORDER BY recipient_user_id) FROM staff_notification
            WHERE event_id = pg_temp.id('14be01') AND kind = 'CLOSING_ESCALATION'), pg_temp.id('14f005') || ',' || pg_temp.id('14f006'),
  'escalade : les OPERATOR_ADMIN du prestataire de l''événement seulement');
SELECT is(pg_temp.run('2026-06-02 13:00:00+00'), 2, '5e rappel : l''ORGANIZER_ADMIN continue d''être rappelé');
SELECT is(pg_temp.cnt('14be01', 'CLOSING_ESCALATION'), 2, 'escalade UNIQUE par événement et étape : jamais une seconde fois');
SELECT is(pg_temp.rem('14be01', 'CLOSING'), 'LIVE_OVERDUE|5|true|-', 'cinq rappels, escalade unique');
SELECT is((SELECT count(*)::int FROM event_reminder WHERE event_id = pg_temp.id('14be02')), 0, 'LIVE sans fin prévue : aucun rappel');

-- 3. CLOSING : rappels depuis l'entrée (1 h, 6 h, puis 24 h) ; étape atteinte : résolu, jamais rouv
UPDATE event SET status = 'CLOSED' WHERE id = pg_temp.id('14be01');   -- fige le premier événement (résolu au prochain passage)
UPDATE event SET status = 'CLOSING' WHERE id = pg_temp.id('14be03');
INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id,
    changed_at)
VALUES (pg_temp.id('14ba01'), pg_temp.id('14be03'), 'LIVE', 'CLOSING', pg_temp.id('14f001'),
    '2026-06-02 23:00:00+00');
SELECT is(pg_temp.run('2026-06-03 00:00:00+00'), 2,
    'CLOSING, entrée + 1 h : premier rappel (f01, f02)');
SELECT is(pg_temp.rem('14be03', 'RECONCILING'), 'STATE_OVERDUE|1|false|-',
    'rappel 1 : STATE_OVERDUE');
SELECT is(pg_temp.rem('14be01', 'CLOSING'), 'LIVE_OVERDUE|5|true|CLOSED', 'événement CLOSED : rappel résolu (CLOSED)');
SELECT is(pg_temp.run('2026-06-03 04:59:59+00'), 0, 'une seconde avant entrée + 6 h : rien');
SELECT is(pg_temp.run('2026-06-03 05:00:00+00'), 2, 'à entrée + 6 h : rappel 2');
SELECT is((SELECT next_due_at - last_sent_at FROM event_reminder WHERE event_id = pg_temp.id('14be03') AND expected_step = 'RECONCILING'),
  interval '1 day', 'ensuite : 24 h exactement');
UPDATE event SET status = 'RECONCILING' WHERE id = pg_temp.id('14be03');
SELECT ok(pg_temp.run('2026-06-04 00:00:01+00') >= 0, 'passage après l''atteinte de l''étape');
SELECT is(pg_temp.rem('14be03', 'RECONCILING'), 'STATE_OVERDUE|2|false|STEP_REACHED',
    'étape atteinte : rappel résolu (STEP_REACHED)');
SELECT ok(pg_temp.run('2026-06-20 00:00:00+00') >= 0, 'passage ultérieur');
SELECT is((SELECT reminder_count FROM event_reminder WHERE event_id = pg_temp.id('14be03') AND expected_step = 'RECONCILING'), 2,
  'rappel résolu : jamais rouvert, plus aucun rappel');
SELECT is((SELECT count(*)::int FROM staff_notification WHERE event_id = pg_temp.id('14be03') AND expected_step = 'RECONCILING'), 4,
  'quatre notifications (deux rappels, deux personnes) pour l''étape RECONCILING');

-- 4. Livraisons : bail, tentatives, attente croissante, configuration absente (prestataire A) ---------------------------------------
-- ADR-414 : les rappels ne créent plus de SMS ni de WhatsApp ; ces canaux restent pris par le
-- notifier : posés ici.
CREATE FUNCTION pg_temp.other_channels() RETURNS void LANGUAGE sql AS $$
  INSERT INTO notification_delivery (operator_id, notification_id, channel)
  SELECT n.operator_id, n.id, c FROM staff_notification n CROSS JOIN unnest(ARRAY['SMS',
      'WHATSAPP']) c
  ON CONFLICT DO NOTHING
$$;
SELECT pg_temp.other_channels();
SELECT ok((SELECT prosrc LIKE '%FOR UPDATE OF x SKIP LOCKED%' FROM pg_proc WHERE proname = 'ops_claim_deliveries'),
  'ops_claim_deliveries : FOR UPDATE SKIP LOCKED');
SELECT ok((SELECT prosrc LIKE '%FOR UPDATE SKIP LOCKED%' FROM pg_proc WHERE proname = 'ops_issue_closing_reminders'),
  'ops_issue_closing_reminders : FOR UPDATE SKIP LOCKED sur la ligne de rappel');
SELECT is(pg_temp.code($$SELECT * FROM ops_claim_deliveries('', 10)$$), 'CL001', 'prise : travailleur vide : CL001');
SELECT is(pg_temp.code($$SELECT * FROM ops_claim_deliveries('w1', 101)$$), 'CL001', 'prise : plus de 100 : CL001');
-- WhatsApp (0122) : compte unique de la plateforme, configuré dans l'environnement du processus : la livraison avec numéro est
-- rendue au processus, qui la passe en SKIPPED s'il n'est pas configuré ; seules celles sans numéro sont déjà SKIPPED ici.
-- ADR-288, ADR-434 (mission AL) : sans compte du prestataire, le SMS est rendu sans compte (compte de la plateforme) ;
-- seul l'e-mail, qui n'a pas de compte de la plateforme, est passé en SKIPPED.
SELECT is((SELECT count(*)::int FROM ops_claim_deliveries('w1', 100) c
            WHERE c.channel = 'EMAIL' OR (c.channel = 'SMS' AND c.sms_account IS NOT NULL)), 0,
  'sans réglages d''e-mail ni compte SMS : aucun e-mail rendu, aucun compte SMS rendu');
SELECT is((SELECT count(*)::int FROM notification_delivery WHERE status = 'PENDING' AND channel = 'EMAIL'), 0,
  'plus aucune livraison e-mail PENDING pour A');
SELECT is((SELECT string_agg(DISTINCT d.failure_code, ',' ORDER BY d.failure_code) FROM notification_delivery d
            WHERE d.status = 'SKIPPED'), 'NO_RECIPIENT,NOT_CONFIGURED', 'SKIPPED : NOT_CONFIGURED (canal) ou NO_RECIPIENT (adresse absente)');
SELECT is((SELECT count(*)::int FROM notification_delivery d JOIN staff_notification n ON n.id = d.notification_id
            WHERE d.channel = 'EMAIL' AND d.failure_code = 'NO_RECIPIENT' AND n.recipient_user_id <> pg_temp.id('14f006')), 0,
  'e-mail sans destinataire : seule la personne sans adresse (f06)');

-- 5. Prestataire B : configuration active, livraisons rendues avec les secrets scellés seulement ------------------------------------
INSERT INTO operator_email_settings (operator_id, from_address, display_name, smtp_host, smtp_port, smtp_username, password_sealed,
                                     password_set_at, last_test_at, last_test_ok)
VALUES (pg_temp.id('14ba02'), 'noreply@b.test', 'Festival B', 'smtp.b.test', 587, 'utilisateur', 'enc:v1:k1:mot-de-passe-scelle',
        now(), now(), true);
INSERT INTO operator_sms_account (operator_id, provider, sender_id, secret_sealed, secret_set_at, last_test_at, last_test_ok,
                                  last_test_config_version, active)
VALUES (pg_temp.id('14ba02'), 'FAKE_A', 'BSMS', 'enc:v1:k1:secret-sms-scelle', now(), now(), true, 1, true);
UPDATE app_user SET phone = '+221700000011' WHERE id = pg_temp.id('14f011');
SELECT ok(pg_temp.run('2026-07-05 13:00:00+00') >= 1, 'passage : B est rappelé (A aussi : e03, étape SETTLING prête)');
SELECT is(pg_temp.cnt('14be04'), 1, 'B : un rappel à son ORGANIZER_ADMIN (f11)');
SELECT pg_temp.other_channels();
CREATE TEMP TABLE jobs AS SELECT * FROM ops_claim_deliveries('w2', 10);
SELECT is((SELECT count(*)::int FROM jobs WHERE channel <> 'WHATSAPP'), 2, 'deux livraisons rendues (e-mail et SMS)');
SELECT is((SELECT count(*)::int FROM jobs WHERE channel = 'WHATSAPP' AND recipient_phone IS NOT NULL AND recipient_email IS NULL
            AND smtp_settings IS NULL AND sms_account IS NULL), (SELECT count(*)::int FROM jobs WHERE channel = 'WHATSAPP'),
  'WhatsApp : seul le numéro est rendu, aucune configuration ni secret');
SELECT is((SELECT recipient_email || '|' || (smtp_settings ->> 'smtp_host') || '|' || (smtp_settings ->> 'password_sealed') FROM jobs WHERE channel = 'EMAIL'),
  'f11@exemple.test|smtp.b.test|enc:v1:k1:mot-de-passe-scelle', 'e-mail : adresse, serveur, mot de passe SCELLÉ');
SELECT is((SELECT recipient_phone || '|' || (sms_account ->> 'sender_id') || '|' || (sms_account ->> 'secret_sealed') FROM jobs WHERE channel = 'SMS'),
  '+221700000011|BSMS|enc:v1:k1:secret-sms-scelle', 'SMS : numéro, expéditeur, secret SCELLÉ');
SELECT is((SELECT count(*)::int FROM jobs WHERE (smtp_settings IS NOT NULL AND (smtp_settings - 'from_address' - 'display_name' - 'smtp_host'
            - 'smtp_port' - 'smtp_username' - 'password_sealed') <> '{}') OR (sms_account IS NOT NULL AND (sms_account - 'provider'
            - 'sender_id' - 'secret_sealed') <> '{}')), 0, 'aucun autre champ de configuration que ceux du contrat');
SELECT is((SELECT count(*)::int FROM jobs WHERE (channel = 'EMAIL' AND sms_account IS NOT NULL) OR (channel = 'SMS' AND smtp_settings IS NOT NULL)), 0,
  'chaque livraison ne porte que la configuration de son canal');
SELECT is((SELECT event_name || '|' || expected_step || '|' || kind || '|' || reminder_no || '|' || locale FROM jobs WHERE channel = 'EMAIL'),
  'Festival B|CLOSING|CLOSING_REMINDER|1|fr', 'contexte rendu : événement, étape, nature, numéro, langue');
SELECT is((SELECT count(*)::int FROM ops_claim_deliveries('w3', 10)), 0, 'bail de 2 minutes : une livraison prise n''est pas reprise');
SELECT is((SELECT count(*)::int FROM notification_delivery WHERE operator_id = pg_temp.id('14ba02') AND attempts = 1 AND claimed_by = 'w2'
             AND claimed_until > clock_timestamp() AND channel <> 'WHATSAPP'), 2, 'tentative comptée, bail posé, preneur noté');
SELECT is(pg_temp.code($$SELECT ops_finish_delivery((SELECT delivery_id FROM jobs WHERE channel = 'EMAIL'), 'FAILED', 'PAS_UN_CODE')$$), 'CL001',
  'code d''échec hors liste : CL001');
SELECT is(pg_temp.code($$SELECT ops_finish_delivery((SELECT delivery_id FROM jobs WHERE channel = 'EMAIL'), 'FAILED', NULL)$$), 'CL001',
  'échec sans code : CL001');
SELECT lives_ok($$SELECT ops_finish_delivery((SELECT delivery_id FROM jobs WHERE channel = 'EMAIL'), 'SENT', NULL)$$, 'e-mail envoyé');
SELECT is((SELECT status || '|' || (sent_at IS NOT NULL)::text FROM notification_delivery WHERE id = (SELECT delivery_id FROM jobs WHERE channel = 'EMAIL')),
  'SENT|true', 'livraison SENT avec sa date');
SELECT lives_ok($$SELECT ops_finish_delivery((SELECT delivery_id FROM jobs WHERE channel = 'EMAIL'), 'FAILED', 'TIMEOUT')$$, 'fin rejouée : sans effet');
SELECT is((SELECT status FROM notification_delivery WHERE id = (SELECT delivery_id FROM jobs WHERE channel = 'EMAIL')), 'SENT', 'livraison terminée : inchangée');
-- SMS : échecs successifs, attente croissante n*n minutes, FAILED définitif à la 5e tentative.
SELECT lives_ok($$SELECT ops_finish_delivery((SELECT delivery_id FROM jobs WHERE channel = 'SMS'), 'FAILED', 'SMS_ERROR')$$, 'SMS : échec 1');
SELECT is((SELECT status || '|' || failure_code || '|' || (next_attempt_at > clock_timestamp() + interval '59 seconds')::text
             || '|' || (next_attempt_at < clock_timestamp() + interval '61 seconds')::text || '|' || (claimed_until IS NULL)::text
             FROM notification_delivery WHERE id = (SELECT delivery_id FROM jobs WHERE channel = 'SMS')),
  'PENDING|SMS_ERROR|true|true|true', 'échec 1 : nouvelle tentative dans 1 minute, bail levé');
SELECT is((SELECT count(*)::int FROM ops_claim_deliveries('w4', 10)), 0, 'avant l''échéance : non reprise');
UPDATE notification_delivery SET next_attempt_at = clock_timestamp() - interval '1 second' WHERE channel = 'SMS' AND operator_id = pg_temp.id('14ba02');
SELECT is((SELECT count(*)::int FROM ops_claim_deliveries('w4', 10)), 1, 'après l''échéance : reprise (tentative 2)');
SELECT lives_ok($$SELECT ops_finish_delivery((SELECT id FROM notification_delivery WHERE channel = 'SMS' AND operator_id = pg_temp.id('14ba02')), 'FAILED', 'REJECTED')$$, 'échec 2');
SELECT is((SELECT (next_attempt_at > clock_timestamp() + interval '3 minutes 59 seconds' AND next_attempt_at < clock_timestamp() + interval '4 minutes 1 second')
             FROM notification_delivery WHERE channel = 'SMS' AND operator_id = pg_temp.id('14ba02')), true, 'échec 2 : attente de 4 minutes');
UPDATE notification_delivery SET attempts = 4, next_attempt_at = clock_timestamp() - interval '1 second' WHERE channel = 'SMS' AND operator_id = pg_temp.id('14ba02');
SELECT is((SELECT count(*)::int FROM ops_claim_deliveries('w5', 10)), 1, 'tentative 5');
SELECT lives_ok($$SELECT ops_finish_delivery((SELECT id FROM notification_delivery WHERE channel = 'SMS' AND operator_id = pg_temp.id('14ba02')), 'FAILED', 'TIMEOUT')$$, 'échec 5');
SELECT is((SELECT status || '|' || attempts || '|' || failure_code FROM notification_delivery WHERE channel = 'SMS' AND operator_id = pg_temp.id('14ba02')),
  'FAILED|5|TIMEOUT', 'cinq tentatives : FAILED définitif');
UPDATE notification_delivery SET next_attempt_at = clock_timestamp() - interval '1 second' WHERE channel = 'SMS' AND operator_id = pg_temp.id('14ba02');
SELECT is((SELECT count(*)::int FROM ops_claim_deliveries('w6', 10)), 0, 'FAILED définitif : jamais repris');
SELECT is(pg_temp.code($$UPDATE notification_delivery SET attempts = 6$$), '23514', 'plus de cinq tentatives refusées (CHECK)');
SELECT is(pg_temp.code($$SELECT ops_finish_delivery(gen_random_uuid(), 'SENT', NULL)$$), 'P0002', 'livraison inconnue : P0002');

-- 6. app.operator_id : le réglage de l'appelant est remis après le passage (ops_closing_conditions_met le change le temps de
--    l'appel), vide ou posé (ajout du relecteur) -----------------------------------------------------------------------------
SELECT set_config('app.operator_id', '', true);
SELECT ok(pg_temp.run('2026-07-06 00:00:00+00') >= 0, 'passage avec app.operator_id vide');
SELECT is(coalesce(current_setting('app.operator_id', true), ''), '', 'app.operator_id vide : remis tel quel après le passage');
SELECT set_config('app.operator_id', pg_temp.id('14ba02')::text, true);
SELECT ok(pg_temp.run('2026-07-07 00:00:00+00') >= 0, 'passage avec app.operator_id du prestataire B');
SELECT is(current_setting('app.operator_id', true), pg_temp.id('14ba02')::text, 'app.operator_id de l''appelant remis après le passage');
SELECT set_config('app.operator_id', '', true);

-- 7. Conditions non remplies (closing_new_conditions redéfinie ici, annulé par ROLLBACK) :
-- RECONCILING est rappelé quand même,
--    depuis l'entrée dans l'état ; REFUND_WINDOW garde la règle de 0118 (rappel seulement quand
--    l'étape suivante est prête).
CREATE OR REPLACE FUNCTION closing_new_conditions(p_event uuid, p_to event_status)
RETURNS TABLE (code text, met boolean, detail text) LANGUAGE sql AS
  $$ SELECT 'FIXTURE_UNMET'::text, false, 'condition non remplie (fixture)'::text $$;
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status, ends_at) VALUES
 (pg_temp.id('14be05'), pg_temp.id('14ba01'), pg_temp.id('14bb01'), 'Synchro', 'XOF',
     'Africa/Dakar', pg_temp.id('14bc01'), 'ORGANIZER', 'RECONCILING', '2026-08-01 12:00:00+00'),
 (pg_temp.id('14be06'), pg_temp.id('14ba01'), pg_temp.id('14bb01'), 'Fenêtre', 'XOF',
     'Africa/Dakar', pg_temp.id('14bc01'), 'ORGANIZER', 'REFUND_WINDOW', '2026-08-01 12:00:00+00');
INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id,
    changed_at)
VALUES (pg_temp.id('14ba01'), pg_temp.id('14be05'), 'CLOSING', 'RECONCILING', pg_temp.id('14f001'),
    '2026-08-02 00:00:00+00');
SELECT ok(pg_temp.run('2026-08-02 00:59:59+00') >= 0, 'passage une seconde avant entrée + 1 h');
SELECT is(pg_temp.cnt('14be05'), 0, 'avant entrée + 1 h : aucun rappel');
SELECT ok(pg_temp.run('2026-08-02 01:00:00+00') >= 0, 'passage à entrée + 1 h');
SELECT is(pg_temp.rem('14be05', 'SETTLING'), 'STATE_OVERDUE|1|false|-',
    'rappel 1, conditions non remplies, étape SETTLING');
SELECT is(pg_temp.cnt('14be05'), 2, 'rappel aux deux ORGANIZER_ADMIN actifs (f01, f02)');
SELECT is(pg_temp.cnt('14be06'), 0, 'REFUND_WINDOW, conditions non remplies : aucun rappel');

SELECT * FROM finish();
ROLLBACK;
