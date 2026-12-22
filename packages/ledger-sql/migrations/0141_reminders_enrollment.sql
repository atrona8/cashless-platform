-- Migration 0141 : rappels de clôture, escalade, réglages et alerte d'enrôlement (mission RS, G,
-- lot WP17 ; FR-401 à
-- FR-404 ; SPECIFICATION §4.2, §12.1, §12.2 ; ADR-305, ADR-306, ADR-412, ADR-414, ADR-411). Aucun
-- droit ici : post-roles.sql.
--  1. Rappels : LIVE, fin prévue + 1 h puis toutes les 6 h ; CLOSING, RECONCILING et SETTLING
--  (ADR-420 point 4 ; étape attendue CLOSED), 1 h, 6 h puis toutes les 24 h après
--     l'entrée dans l'état (event_status_history), que les conditions de l'étape suivante soient
--     remplies ou non ;
--     REFUND_WINDOW inchangé (0118 : quand l'étape suivante est prête, une fois par jour).
--     Échéances alignées sur l'entrée :
--     un passage en retard envoie UNE fois et vise l'échéance future suivante. Escalade au 4e
--     envoi, rien après CLOSED.
--  2. Canaux (ADR-414) : e-mail et cloche seulement ; les livraisons SMS et WHATSAPP encore en
--  attente sont abandonnées.
--  3. Base existante : ops_reminder_realign, appelée ici, ne renvoie rien pour le passé.
--  4. Enrôlement : deux réglages du prestataire bornés en base ; le seuil d'un code encore ouvert
--     est celui de son prestataire (6 par défaut, au lieu de 10 fixe) ; tout autre code (inconnu,
--     utilisé, expiré) reste à 6 : ces trois-là ne se distinguent pas entre eux. Écart accepté
--     (ADR-420, OP-N382) : avec un réglage autre que 6, le moment du 429 peut révéler qu'un code
--     est ouvert.
-- A FAIRE RELIRE PAR UNE PERSONNE (fonctions DEFINER hors tenant).

-- 1. Rappels --------------------------------------------------------------------------------------
ALTER TABLE event_reminder DROP CONSTRAINT event_reminder_trigger_check;
ALTER TABLE event_reminder ADD CONSTRAINT event_reminder_trigger_check
  CHECK (trigger IN ('LIVE_OVERDUE', 'NEXT_STEP_READY', 'SYNC_DEADLINE', 'STATE_OVERDUE'));

-- Origine de la cadence : fin prévue (LIVE) ou dernière entrée dans l'état courant ; NULL : aucune.
-- INTERNE.
CREATE FUNCTION reminder_anchor(p_event event) RETURNS timestamptz
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT CASE
           WHEN p_event.status = 'LIVE' THEN p_event.ends_at
           WHEN p_event.status IN ('CLOSING', 'RECONCILING', 'SETTLING') THEN
             (SELECT max(h.changed_at) FROM event_status_history h
               WHERE h.event_id = p_event.id AND h.to_status = p_event.status)
         END
$$;
REVOKE ALL ON FUNCTION reminder_anchor(event) FROM PUBLIC;

-- Première échéance STRICTEMENT après p_after. LIVE : origine + 1 h + n × 6 h ; état : + 1 h, + 6
-- h, + 6 h + n × 24 h.
-- Durées en heures (jamais « 1 day » : pas d'effet de l'heure d'été). INTERNE.
CREATE FUNCTION reminder_next_slot(p_anchor timestamptz, p_live boolean, p_after timestamptz)
    RETURNS timestamptz
LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog, pg_temp AS $$
  SELECT CASE
           WHEN p_after < p_anchor + interval '1 hour' THEN p_anchor + interval '1 hour'
           WHEN p_live THEN p_anchor + interval '1 hour'
             + (floor(extract(epoch FROM p_after - p_anchor - interval '1 hour') / 21600) + 1) *
                 interval '6 hours'
           WHEN p_after < p_anchor + interval '6 hours' THEN p_anchor + interval '6 hours'
           ELSE p_anchor + interval '6 hours'
             + (floor(extract(epoch FROM p_after - p_anchor - interval '6 hours') / 86400) + 1) *
                 interval '24 hours'
         END
$$;
REVOKE ALL ON FUNCTION reminder_next_slot(timestamptz, boolean, timestamptz) FROM PUBLIC;

-- Reprise d'une base existante : les séries dont la première échéance est passée visent la
-- prochaine échéance future
-- (créées si besoin) ; aucun envoi ici. INTERNE : appelée par cette migration seulement.
CREATE FUNCTION ops_reminder_realign(p_now timestamptz) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  INSERT INTO event_reminder (operator_id, event_id, expected_step, trigger, next_due_at)
  SELECT e.operator_id, e.id,
         CASE e.status WHEN 'LIVE' THEN 'CLOSING' WHEN 'CLOSING' THEN 'RECONCILING'
              WHEN 'RECONCILING' THEN 'SETTLING' ELSE 'CLOSED' END,
         CASE e.status WHEN 'LIVE' THEN 'LIVE_OVERDUE' ELSE 'STATE_OVERDUE' END,
         reminder_next_slot(a.at, e.status = 'LIVE', p_now)
    FROM event e CROSS JOIN LATERAL (SELECT reminder_anchor(e) AS at) a
   WHERE e.status IN ('LIVE', 'CLOSING', 'RECONCILING', 'SETTLING') AND a.at + interval '1 hour' <= p_now
  ON CONFLICT (event_id, expected_step)
  DO UPDATE SET next_due_at = excluded.next_due_at, trigger = excluded.trigger
    WHERE event_reminder.resolved_at IS NULL
$$;
REVOKE ALL ON FUNCTION ops_reminder_realign(timestamptz) FROM PUBLIC;

-- 2. Canaux (ADR-414) : corps de 0122, les trois canaux réduits à l'e-mail (les deux seules natures
-- sont les rappels et
-- l'escalade de clôture ; la cloche est la notification elle-même).
CREATE OR REPLACE FUNCTION ops_notify_recipients(p_event event, p_step text, p_kind text, p_no int,
    p_role text,
                                                 p_scope_type text, p_scope uuid, p_now timestamptz)
                                                     RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer := 0; r record; v_id uuid;
BEGIN
  FOR r IN SELECT DISTINCT u.id FROM app_user u JOIN role_assignment a ON a.user_id = u.id AND
      a.revoked_at IS NULL
            WHERE u.operator_id = p_event.operator_id AND u.status = 'ACTIVE' AND a.operator_id =
                p_event.operator_id
              AND a.role = p_role AND a.scope_type = p_scope_type AND a.scope_id = p_scope
            ORDER BY u.id LOOP
    INSERT INTO staff_notification (operator_id, recipient_user_id, kind, event_id, expected_step,
        reminder_no, created_at)
    VALUES (p_event.operator_id, r.id, p_kind, p_event.id, p_step, p_no, p_now)
    ON CONFLICT DO NOTHING RETURNING id INTO v_id;
    IF v_id IS NOT NULL THEN
      INSERT INTO notification_delivery (operator_id, notification_id, channel, next_attempt_at)
      SELECT p_event.operator_id, v_id, c, p_now FROM unnest(ARRAY['EMAIL']) c;
      n := n + 1;
    END IF;
    v_id := NULL;
  END LOOP;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION ops_notify_recipients(event, text, text, int, text, text, uuid, timestamptz)
    FROM PUBLIC;

UPDATE notification_delivery SET status = 'SKIPPED', failure_code = 'REJECTED', claimed_until = NULL
 WHERE status = 'PENDING' AND channel IN ('SMS', 'WHATSAPP');

-- Passage de la tâche de rappels (corps de 0118, cadence et conditions changées). p_now nul :
-- horloge de la base (clock_timestamp). Rend le nombre de notifications créées.
CREATE OR REPLACE FUNCTION ops_issue_closing_reminders(p_now timestamptz DEFAULT NULL) RETURNS
    integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_now timestamptz := coalesce(p_now, clock_timestamp());
  order_ constant text[] :=
      ARRAY['DRAFT','LIVE','CLOSING','RECONCILING','SETTLING','REFUND_WINDOW','CLOSED'];
  n integer := 0; ev event%ROWTYPE; rem event_reminder%ROWTYPE;
  v_step text; v_trigger text; v_anchor timestamptz; v_first timestamptz; v_no int;
BEGIN
  -- Étape atteinte ou événement clos : le rappel est résolu (jamais rouvert).
  UPDATE event_reminder r SET resolved_at = v_now,
         resolved_reason = CASE WHEN e.status = 'CLOSED' THEN 'CLOSED' ELSE 'STEP_REACHED' END
    FROM event e
   WHERE e.id = r.event_id AND r.resolved_at IS NULL
     AND array_position(order_, e.status::text) >= array_position(order_, r.expected_step);
  FOR ev IN SELECT * FROM event
             WHERE status IN ('LIVE', 'CLOSING', 'RECONCILING', 'SETTLING', 'REFUND_WINDOW')
             ORDER BY id LOOP
    IF ev.status = 'REFUND_WINDOW' THEN
      IF NOT ops_closing_conditions_met(ev.id, 'CLOSED') THEN CONTINUE; END IF;
      v_step := 'CLOSED'; v_trigger := 'NEXT_STEP_READY'; v_first := v_now;
    ELSE
      v_step := CASE ev.status WHEN 'LIVE' THEN 'CLOSING' WHEN 'CLOSING' THEN 'RECONCILING'
                               WHEN 'RECONCILING' THEN 'SETTLING' ELSE 'CLOSED' END;
      v_trigger := CASE ev.status WHEN 'LIVE' THEN 'LIVE_OVERDUE' ELSE 'STATE_OVERDUE' END;
      v_anchor := reminder_anchor(ev);
      IF v_anchor IS NULL OR v_now < v_anchor + interval '1 hour' THEN CONTINUE; END IF;
      v_first := v_anchor + interval '1 hour';
    END IF;
    INSERT INTO event_reminder (operator_id, event_id, expected_step, trigger, next_due_at)
    VALUES (ev.operator_id, ev.id, v_step, v_trigger, v_first) ON CONFLICT DO NOTHING;
    SELECT * INTO rem FROM event_reminder WHERE event_id = ev.id AND expected_step = v_step
      FOR UPDATE SKIP LOCKED;
    IF NOT FOUND OR rem.resolved_at IS NOT NULL OR rem.next_due_at > v_now THEN CONTINUE; END IF;
    v_no := rem.reminder_count + 1;
    n := n + ops_notify_recipients(ev, v_step, 'CLOSING_REMINDER', v_no, 'ORGANIZER_ADMIN',
        'ORGANIZER',
                                   ev.organizer_id, v_now);
    IF v_no >= 4 AND rem.escalated_at IS NULL THEN
      n := n + ops_notify_recipients(ev, v_step, 'CLOSING_ESCALATION', v_no, 'OPERATOR_ADMIN',
          'OPERATOR',
                                     ev.operator_id, v_now);
      UPDATE event_reminder SET escalated_at = v_now WHERE id = rem.id;
    END IF;
    UPDATE event_reminder SET reminder_count = v_no, last_sent_at = v_now, trigger = v_trigger,
           next_due_at = CASE WHEN ev.status = 'REFUND_WINDOW' THEN v_now + interval '1 day'
                              ELSE reminder_next_slot(v_anchor, ev.status = 'LIVE', v_now) END
     WHERE id = rem.id;
  END LOOP;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION ops_issue_closing_reminders(timestamptz) FROM PUBLIC;

SELECT ops_reminder_realign(clock_timestamp());

-- 3. Réglages d'enrôlement (niveau OPERATOR) : bornes tenues en base, même en SQL direct ----------
ALTER TABLE config_version ADD CONSTRAINT config_version_enrollment_max CHECK (
  CASE WHEN NOT settings ? 'enrollment_max_failures_per_hour' THEN true
       WHEN jsonb_typeof(settings -> 'enrollment_max_failures_per_hour') <> 'number' THEN false
       ELSE (settings ->> 'enrollment_max_failures_per_hour')::numeric IN (3, 4, 5, 6, 7, 8, 9, 10)
           END);
ALTER TABLE config_version ADD CONSTRAINT config_version_enrollment_alert CHECK (
  CASE WHEN NOT settings ? 'enrollment_alert_failures_per_hour' THEN true
       WHEN jsonb_typeof(settings -> 'enrollment_alert_failures_per_hour') <> 'number' THEN false
       ELSE (settings ->> 'enrollment_alert_failures_per_hour')::numeric BETWEEN 5 AND 200
            AND (settings ->> 'enrollment_alert_failures_per_hour')::numeric % 1 = 0 END);

-- Réglage en vigueur d'un prestataire (dernière version effective), sinon le défaut. INTERNE.
CREATE FUNCTION operator_enrollment_setting(p_operator uuid, p_key text, p_default integer) RETURNS
    integer
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT (c.settings ->> p_key)::numeric::integer FROM config_version c
                    WHERE c.scope_type = 'OPERATOR' AND c.scope_id = p_operator AND c.valid_from <=
                        clock_timestamp()
                    ORDER BY c.version DESC LIMIT 1), p_default)
$$;
REVOKE ALL ON FUNCTION operator_enrollment_setting(uuid, text, integer) FROM PUBLIC;

-- Échecs par heure admis pour un code : réglage du prestataire si le code est encore ouvert, sinon
-- 6. INTERNE.
CREATE FUNCTION enrollment_code_limit(p_code_hash bytea) RETURNS integer
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT operator_enrollment_setting(c.operator_id,
      'enrollment_max_failures_per_hour', 6)
                     FROM device_enrollment_code c
                    WHERE c.code_hash = p_code_hash AND c.used_at IS NULL AND c.expires_at >
                        clock_timestamp()), 6)
$$;
REVOKE ALL ON FUNCTION enrollment_code_limit(bytea) FROM PUBLIC;

CREATE OR REPLACE FUNCTION enrollment_attempts_exceeded(p_code_hash bytea, p_address inet)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT (p_code_hash IS NOT NULL
          AND (SELECT count(*) FROM device_enrollment_attempt a
                WHERE a.code_hash = p_code_hash AND a.result NOT IN ('ENROLLED','RATE_LIMITED')
                  AND a.at > clock_timestamp() - interval '1 hour')
              >= enrollment_code_limit(p_code_hash))
      OR (p_address IS NOT NULL
          AND (SELECT count(*) FROM device_enrollment_attempt a
                WHERE a.address_key = enrollment_address_key(p_address)
                  AND a.result NOT IN ('ENROLLED','RATE_LIMITED')
                  AND a.at > clock_timestamp() - interval '1 hour') >= 30)
$$;
REVOKE ALL ON FUNCTION enrollment_attempts_exceeded(bytea, inet) FROM PUBLIC;

-- 0030, corps repris mot à mot ; seul le seuil du code change (enrollment_code_limit au lieu de
-- 10).
-- Rend true si l'essai et l'audit sont écrits, false si rien ne l'est (limite déjà tracée dans la
-- fenêtre, ou 429 sans limite franchie).
CREATE OR REPLACE FUNCTION record_enrollment_refusal(p_code_hash bytea, p_address inet,
                                                     p_result text, p_reason text,
                                                     p_serial text, p_os text, p_origin text,
                                                     p_request_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_hash bytea;
  v_key inet;
  v_operator uuid;
  v_code uuid;
  v_since timestamptz;
  v_code_over boolean := false;
  v_address_over boolean;
  v_code_new boolean := false;
  v_address_new boolean := false;
  v_result text := p_result;
  v_limit text;
BEGIN
  IF p_result IS NULL OR p_result = 'ENROLLED' THEN
    RAISE EXCEPTION 'Refus d''enrôlement : résultat de refus attendu' USING ERRCODE = 'CL001';
  END IF;
  IF p_address IS NULL THEN
    RAISE EXCEPTION 'Essai d''enrôlement : adresse obligatoire' USING ERRCODE = 'CL001';
  END IF;
  IF p_code_hash IS NOT NULL AND octet_length(p_code_hash) = 32 THEN
    v_hash := p_code_hash;
  END IF;
  v_key := enrollment_address_key(p_address);
  -- Verrous AVANT le contrôle (N-b), dans un ordre fixe (adresse, code) : deux refus simultanés
  -- du même code ou de la même clé d'adresse se voient l'un l'autre.
  PERFORM pg_advisory_xact_lock(hashtextextended('enrollment-limit:' || v_key::text, 0));
  IF v_hash IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(
      hashtextextended('enrollment-limit:' || encode(v_hash, 'hex'), 0));
  END IF;
  v_since := clock_timestamp() - interval '1 hour';
  IF v_hash IS NOT NULL THEN
    v_code_over :=
      (SELECT count(*) FROM device_enrollment_attempt a
        WHERE a.code_hash = v_hash AND a.result NOT IN ('ENROLLED','RATE_LIMITED')
          AND a.at > v_since) >= enrollment_code_limit(v_hash);
  END IF;
  v_address_over :=
    (SELECT count(*) FROM device_enrollment_attempt a
      WHERE a.address_key = v_key AND a.result NOT IN ('ENROLLED','RATE_LIMITED')
        AND a.at > v_since) >= 30;
  IF p_result = 'RATE_LIMITED' OR v_code_over OR v_address_over THEN
    -- Une trace par limite franchie et par fenêtre (N3) ; au-delà, rien.
    v_code_new := v_code_over
      AND NOT EXISTS (SELECT 1 FROM device_enrollment_attempt a
                       WHERE a.code_hash = v_hash AND a.result = 'RATE_LIMITED'
                         AND a.at > v_since);
    v_address_new := v_address_over
      AND NOT EXISTS (SELECT 1 FROM device_enrollment_attempt a
                       WHERE a.address_key = v_key AND a.result = 'RATE_LIMITED'
                         AND a.at > v_since);
    IF NOT (v_code_new OR v_address_new) THEN
      RETURN false;
    END IF;
    v_result := 'RATE_LIMITED';
    v_limit := CASE WHEN v_code_new AND v_address_new THEN 'code,address'
                    WHEN v_code_new THEN 'code' ELSE 'address' END;
  END IF;
  -- Contrôle du résultat, purge au fil de l'eau.
  PERFORM record_enrollment_attempt(v_hash, p_address, v_result);
  IF v_hash IS NOT NULL THEN
    SELECT c.operator_id, c.id INTO v_operator, v_code
      FROM device_enrollment_code c WHERE c.code_hash = v_hash;
  END IF;
  INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id, after,
                         origin, request_id)
  VALUES (v_operator, NULL, NULL, 'DEVICE_ENROLLMENT_REFUSED', 'device_enrollment', NULL,
          jsonb_build_object('result', v_result, 'reason', left(p_reason, 200),
                             'address', host(p_address), 'serial', left(p_serial, 64),
                             'os', left(p_os, 16), 'enrollment_code_id', v_code)
          || CASE WHEN v_limit IS NULL THEN '{}'::jsonb
                  ELSE jsonb_build_object('limit', v_limit) END
          -- Refus d'une requête simultanée, écrit comme le franchissement de la limite.
          || CASE WHEN v_result = p_result THEN '{}'::jsonb
                  ELSE jsonb_build_object('refusal', p_result) END,
          left(p_origin, 200), p_request_id);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION record_enrollment_refusal(bytea, inet, text, text, text, text, text, uuid)
  FROM PUBLIC;

-- 4. Alerte d'enrôlement (processus maintenance) : prestataires au-delà de leur seuil sur l'heure
-- écoulée. Identifiants et
-- compteurs seuls. Un code inconnu n'a pas de prestataire : il ne compte pour personne.
CREATE FUNCTION ops_enrollment_failure_alerts(p_now timestamptz DEFAULT NULL)
RETURNS TABLE (operator_id uuid, failures integer, threshold integer)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT f.operator_id, f.n, t.threshold
    FROM (SELECT a.operator_id, count(*)::integer AS n
            FROM device_enrollment_attempt a, (SELECT coalesce(p_now, clock_timestamp()) AS now) c
           WHERE a.operator_id IS NOT NULL AND a.result NOT IN ('ENROLLED', 'RATE_LIMITED')
             AND a.at > c.now - interval '1 hour' AND a.at <= c.now
           GROUP BY a.operator_id) f
   CROSS JOIN LATERAL (SELECT operator_enrollment_setting(f.operator_id,
       'enrollment_alert_failures_per_hour', 20)
                              AS threshold) t
   WHERE f.n > t.threshold
$$;
REVOKE ALL ON FUNCTION ops_enrollment_failure_alerts(timestamptz) FROM PUBLIC;
