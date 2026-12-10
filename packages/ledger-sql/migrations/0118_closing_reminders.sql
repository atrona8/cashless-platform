-- Migration 0118 : rappels de clôture et notifications du personnel (mission 14m, lot WP02 ; COM-08, SPEC 2.0 S38 ;
-- data-model « event_reminder », « staff_notification », « notification_delivery » ; research R3 ; ADR-335).
-- Trois tables (RLS forcée, politique tenant_isolation) ; aucun texte de notification n'est stocké (libellés à la lecture).
-- ops_issue_closing_reminders(p_now) : fonction d'exploitation (cashless_maint seul, comme les ops_* de 0087 : propriétaire
-- qui ignore la RLS forcée, sans assert_tenant). Un seul cran par événement et par passage.
-- Cadence (research R3) : LIVE tardif (fin prévue ends_at + 1 h, puis toutes les 6 h) ; aux étapes suivantes
-- (CLOSING, RECONCILING, REFUND_WINDOW), un rappel par jour tant que les conditions de l'étape suivante sont remplies ;
-- RECONCILING, conditions non remplies et date limite de synchronisation dépassée : un rappel par jour ; au 4e rappel,
-- escalade UNIQUE (par événement et étape) aux OPERATOR_ADMIN du prestataire, les rappels à l'ORGANIZER_ADMIN continuent ;
-- l'étape atteinte (ou l'événement CLOSED) résout le rappel, jamais rouvert. Étape SETTLING -> REFUND_WINDOW : aucun rappel
-- (hors de la liste du data-model).
-- Livraisons : une ligne PENDING par canal (EMAIL, SMS) et par notification ; l'envoi est fait par le processus notifier
-- (0119), qui ignore (SKIPPED) un canal sans configuration.
-- Erreurs : CL001 (paramètre invalide). Droits : post-roles.sql § 22 (aucun GRANT ici).
-- A FAIRE RELIRE PAR UNE PERSONNE (fonction DEFINER hors tenant, RLS forcée).

CREATE TABLE event_reminder (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id    uuid NOT NULL REFERENCES party(id),
  event_id       uuid NOT NULL REFERENCES event(id),
  expected_step  text NOT NULL CHECK (expected_step IN ('CLOSING', 'RECONCILING', 'SETTLING', 'CLOSED')),
  trigger        text NOT NULL CHECK (trigger IN ('LIVE_OVERDUE', 'NEXT_STEP_READY', 'SYNC_DEADLINE')),
  reminder_count int NOT NULL DEFAULT 0 CHECK (reminder_count >= 0),
  last_sent_at   timestamptz,
  next_due_at    timestamptz NOT NULL,
  escalated_at   timestamptz,
  resolved_at    timestamptz,
  resolved_reason text CHECK (resolved_reason IN ('STEP_REACHED', 'CLOSED')),
  created_at     timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT event_reminder_unique UNIQUE (event_id, expected_step),
  CONSTRAINT event_reminder_resolution CHECK ((resolved_at IS NULL) = (resolved_reason IS NULL)),
  CONSTRAINT event_reminder_sent CHECK ((reminder_count = 0) = (last_sent_at IS NULL))
);
CREATE INDEX event_reminder_due ON event_reminder (next_due_at) WHERE resolved_at IS NULL;

CREATE TABLE staff_notification (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id       uuid NOT NULL REFERENCES party(id),
  recipient_user_id uuid NOT NULL REFERENCES app_user(id),
  kind              text NOT NULL CHECK (kind IN ('CLOSING_REMINDER', 'CLOSING_ESCALATION')),
  event_id          uuid NOT NULL REFERENCES event(id),
  expected_step     text NOT NULL CHECK (expected_step IN ('CLOSING', 'RECONCILING', 'SETTLING', 'CLOSED')),
  reminder_no       int NOT NULL CHECK (reminder_no >= 1),
  created_at        timestamptz NOT NULL DEFAULT clock_timestamp(),
  read_at           timestamptz,
  CONSTRAINT staff_notification_idempotence UNIQUE (event_id, expected_step, kind, reminder_no, recipient_user_id)
);
CREATE INDEX staff_notification_recipient ON staff_notification (recipient_user_id, created_at DESC, id);
CREATE INDEX staff_notification_unread ON staff_notification (recipient_user_id) WHERE read_at IS NULL;

CREATE TABLE notification_delivery (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id     uuid NOT NULL REFERENCES party(id),
  notification_id uuid NOT NULL REFERENCES staff_notification(id),
  channel         text NOT NULL CHECK (channel IN ('EMAIL', 'SMS')),
  status          text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED')),
  attempts        int NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  failure_code    text CHECK (failure_code IN ('SMTP_ERROR', 'SMS_ERROR', 'TIMEOUT', 'REJECTED', 'NOT_CONFIGURED',
                                               'NO_RECIPIENT', 'SECRET_UNAVAILABLE', 'UNKNOWN')),
  claimed_until   timestamptz,
  claimed_by      text CHECK (claimed_by IS NULL OR char_length(claimed_by) BETWEEN 1 AND 64),
  next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  sent_at         timestamptz,
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT notification_delivery_unique UNIQUE (notification_id, channel),
  CONSTRAINT notification_delivery_sent CHECK ((status = 'SENT') = (sent_at IS NOT NULL))
);
CREATE INDEX notification_delivery_pending ON notification_delivery (next_attempt_at) WHERE status = 'PENDING';

ALTER TABLE event_reminder ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_reminder FORCE ROW LEVEL SECURITY;
ALTER TABLE staff_notification ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_notification FORCE ROW LEVEL SECURITY;
ALTER TABLE notification_delivery ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_delivery FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON event_reminder
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
CREATE POLICY tenant_isolation ON staff_notification
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
CREATE POLICY tenant_isolation ON notification_delivery
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON event_reminder, staff_notification, notification_delivery FROM PUBLIC;

-- Conditions de l'étape suivante remplies ? Réutilise closing_new_conditions (0084), qui appelle assert_tenant : le
-- prestataire de l'événement est posé le temps de l'appel (local à la transaction) puis remis comme avant.
-- INTERNE : jamais accordée.
CREATE FUNCTION ops_closing_conditions_met(p_event uuid, p_to event_status) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_prev text := coalesce(current_setting('app.operator_id', true), ''); v_op uuid; v_met boolean;
BEGIN
  SELECT operator_id INTO v_op FROM event WHERE id = p_event;
  IF v_op IS NULL THEN RETURN false; END IF;
  PERFORM set_config('app.operator_id', v_op::text, true);
  SELECT NOT EXISTS (SELECT 1 FROM closing_new_conditions(p_event, p_to) c WHERE NOT c.met) INTO v_met;
  PERFORM set_config('app.operator_id', v_prev, true);
  RETURN v_met;
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.operator_id', v_prev, true);
  RAISE;
END $$;
REVOKE ALL ON FUNCTION ops_closing_conditions_met(uuid, event_status) FROM PUBLIC;

-- Une notification par destinataire (ON CONFLICT DO NOTHING) et ses livraisons PENDING par canal. Rend le nombre créé.
-- INTERNE : jamais accordée.
CREATE FUNCTION ops_notify_recipients(p_event event, p_step text, p_kind text, p_no int, p_role text, p_scope_type text,
                                      p_scope uuid, p_now timestamptz) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer := 0; r record; v_id uuid;
BEGIN
  FOR r IN SELECT DISTINCT u.id FROM app_user u JOIN role_assignment a ON a.user_id = u.id AND a.revoked_at IS NULL
            WHERE u.operator_id = p_event.operator_id AND u.status = 'ACTIVE' AND a.operator_id = p_event.operator_id
              AND a.role = p_role AND a.scope_type = p_scope_type AND a.scope_id = p_scope
            ORDER BY u.id LOOP
    INSERT INTO staff_notification (operator_id, recipient_user_id, kind, event_id, expected_step, reminder_no, created_at)
    VALUES (p_event.operator_id, r.id, p_kind, p_event.id, p_step, p_no, p_now)
    ON CONFLICT DO NOTHING RETURNING id INTO v_id;
    IF v_id IS NOT NULL THEN
      INSERT INTO notification_delivery (operator_id, notification_id, channel, next_attempt_at)
      SELECT p_event.operator_id, v_id, c, p_now FROM unnest(ARRAY['EMAIL', 'SMS']) c;
      n := n + 1;
    END IF;
    v_id := NULL;
  END LOOP;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION ops_notify_recipients(event, text, text, int, text, text, uuid, timestamptz) FROM PUBLIC;

-- Passage de la tâche de rappels. p_now nul : horloge de la base (clock_timestamp). Rend le nombre de notifications créées.
CREATE FUNCTION ops_issue_closing_reminders(p_now timestamptz DEFAULT NULL) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_now timestamptz := coalesce(p_now, clock_timestamp());
  order_ constant text[] := ARRAY['DRAFT','LIVE','CLOSING','RECONCILING','SETTLING','REFUND_WINDOW','CLOSED'];
  n integer := 0; ev event%ROWTYPE; rem event_reminder%ROWTYPE;
  v_step text; v_to event_status; v_trigger text; v_first timestamptz; v_no int; v_dl timestamptz;
BEGIN
  -- Étape atteinte ou événement clos : le rappel est résolu (jamais rouvert).
  UPDATE event_reminder r SET resolved_at = v_now,
         resolved_reason = CASE WHEN e.status = 'CLOSED' THEN 'CLOSED' ELSE 'STEP_REACHED' END
    FROM event e
   WHERE e.id = r.event_id AND r.resolved_at IS NULL
     AND array_position(order_, e.status::text) >= array_position(order_, r.expected_step);
  FOR ev IN SELECT * FROM event WHERE status IN ('LIVE', 'CLOSING', 'RECONCILING', 'REFUND_WINDOW') ORDER BY id LOOP
    v_trigger := NULL;
    IF ev.status = 'LIVE' THEN
      v_step := 'CLOSING';
      IF ev.ends_at IS NULL OR v_now < ev.ends_at + interval '1 hour' THEN CONTINUE; END IF;
      v_trigger := 'LIVE_OVERDUE'; v_first := ev.ends_at + interval '1 hour';
    ELSE
      v_step := CASE ev.status WHEN 'CLOSING' THEN 'RECONCILING' WHEN 'RECONCILING' THEN 'SETTLING' ELSE 'CLOSED' END;
      v_to := v_step::event_status;
      IF ops_closing_conditions_met(ev.id, v_to) THEN
        v_trigger := 'NEXT_STEP_READY';
      ELSIF ev.status = 'RECONCILING' THEN
        v_dl := event_sync_deadline(ev.id);
        IF v_dl IS NOT NULL AND v_now >= v_dl THEN v_trigger := 'SYNC_DEADLINE'; END IF;
      END IF;
      IF v_trigger IS NULL THEN CONTINUE; END IF;
      v_first := v_now;
    END IF;
    INSERT INTO event_reminder (operator_id, event_id, expected_step, trigger, next_due_at)
    VALUES (ev.operator_id, ev.id, v_step, v_trigger, v_first) ON CONFLICT DO NOTHING;
    SELECT * INTO rem FROM event_reminder WHERE event_id = ev.id AND expected_step = v_step
      FOR UPDATE SKIP LOCKED;
    IF NOT FOUND OR rem.resolved_at IS NOT NULL OR rem.next_due_at > v_now THEN CONTINUE; END IF;
    v_no := rem.reminder_count + 1;
    n := n + ops_notify_recipients(ev, v_step, 'CLOSING_REMINDER', v_no, 'ORGANIZER_ADMIN', 'ORGANIZER',
                                   ev.organizer_id, v_now);
    IF v_no >= 4 AND rem.escalated_at IS NULL THEN
      n := n + ops_notify_recipients(ev, v_step, 'CLOSING_ESCALATION', v_no, 'OPERATOR_ADMIN', 'OPERATOR',
                                     ev.operator_id, v_now);
      UPDATE event_reminder SET escalated_at = v_now WHERE id = rem.id;
    END IF;
    UPDATE event_reminder SET reminder_count = v_no, last_sent_at = v_now, trigger = v_trigger,
           next_due_at = v_now + CASE WHEN v_trigger = 'LIVE_OVERDUE' THEN interval '6 hours' ELSE interval '1 day' END
     WHERE id = rem.id;
  END LOOP;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION ops_issue_closing_reminders(timestamptz) FROM PUBLIC;

-- Marquage lu par la personne destinataire seulement (le rôle applicatif n'a aucun droit d'écriture sur la table).
-- Rend vrai si la notification est celle de la personne (déjà lue ou non), faux sinon (l'API répond 404).
CREATE FUNCTION staff_notification_mark_read(p_user uuid, p_notification uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r staff_notification%ROWTYPE;
BEGIN
  SELECT * INTO r FROM staff_notification WHERE id = p_notification FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM assert_tenant(r.operator_id);
  IF p_user IS NULL OR r.recipient_user_id <> p_user THEN RETURN false; END IF;
  IF r.read_at IS NULL THEN UPDATE staff_notification SET read_at = clock_timestamp() WHERE id = r.id; END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION staff_notification_mark_read(uuid, uuid) FROM PUBLIC;
