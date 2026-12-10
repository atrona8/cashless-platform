-- Migration 0121 : deux corrections de COM-08 relevées à la relecture de WP02 (mission 14m, lot WP05 ; research R3).
-- Nouvelle migration : 0116 à 0120 ne sont jamais éditées. CREATE OR REPLACE, mêmes signatures : les droits de
-- post-roles.sql § 22 restent ceux de 0118 et 0119 (aucun GRANT ici).
--  1. ops_closing_conditions_met lit TOUTES les conditions de l'étape suivante (event_transition_conditions : passage
--     prévu, DEVICES_CAUGHT_UP, DEBIT_AUTHORITY_CENTRAL, SUSPENSE_ZERO, PARTY_POSITIONS_ZERO, PAYOUT_PENDING_ZERO,
--     POSITIONS_SETTLED, puis closing_new_conditions) et non plus les seules conditions de closing_new_conditions : le
--     rappel « l'étape suivante est possible » ne se déclenche que si set_event_status l'accepterait.
--  2. ops_claim_deliveries passe en FAILED (TIMEOUT) une livraison PENDING dont le bail a expiré à la 5e tentative :
--     elle n'était plus reprise (attempts < 5) et restait PENDING pour toujours.
-- A FAIRE RELIRE PAR UNE PERSONNE (fonctions DEFINER hors tenant).

CREATE OR REPLACE FUNCTION ops_closing_conditions_met(p_event uuid, p_to event_status) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_prev text := coalesce(current_setting('app.operator_id', true), ''); v_op uuid; v_met boolean;
BEGIN
  SELECT operator_id INTO v_op FROM event WHERE id = p_event;
  IF v_op IS NULL THEN RETURN false; END IF;
  PERFORM set_config('app.operator_id', v_op::text, true);
  SELECT NOT EXISTS (SELECT 1 FROM event_transition_conditions(p_event, p_to) c WHERE NOT c.met) INTO v_met;
  PERFORM set_config('app.operator_id', v_prev, true);
  RETURN v_met;
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.operator_id', v_prev, true);
  RAISE;
END $$;
REVOKE ALL ON FUNCTION ops_closing_conditions_met(uuid, event_status) FROM PUBLIC;

CREATE OR REPLACE FUNCTION ops_claim_deliveries(p_worker text, p_limit int) RETURNS SETOF delivery_job
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_now timestamptz := clock_timestamp();
  d notification_delivery%ROWTYPE; nt staff_notification%ROWTYPE; u app_user%ROWTYPE; ev event%ROWTYPE;
  es operator_email_settings%ROWTYPE; sa record;
  job delivery_job; v_skip text;
BEGIN
  IF p_worker IS NULL OR char_length(p_worker) NOT BETWEEN 1 AND 64 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Livraisons : travailleur ou limite invalide' USING ERRCODE = 'CL001';
  END IF;
  -- Bail expiré après la 5e tentative (le notifier a planté en envoyant) : la livraison ne sera plus jamais reprise
  -- (attempts < 5 exigé ci-dessous) ; elle passe en FAILED au lieu de rester PENDING (relecture de WP02).
  UPDATE notification_delivery SET status = 'FAILED', failure_code = 'TIMEOUT', claimed_until = NULL
   WHERE id IN (SELECT x.id FROM notification_delivery x
                 WHERE x.status = 'PENDING' AND x.attempts >= 5 AND x.claimed_until IS NOT NULL
                   AND x.claimed_until <= v_now
                 FOR UPDATE SKIP LOCKED);
  FOR d IN SELECT x.* FROM notification_delivery x
            WHERE x.status = 'PENDING' AND x.attempts < 5 AND x.next_attempt_at <= v_now
              AND (x.claimed_until IS NULL OR x.claimed_until <= v_now)
            ORDER BY x.next_attempt_at, x.id LIMIT p_limit FOR UPDATE OF x SKIP LOCKED LOOP
    SELECT * INTO nt FROM staff_notification WHERE id = d.notification_id;
    SELECT * INTO u FROM app_user WHERE id = nt.recipient_user_id;
    SELECT * INTO ev FROM event WHERE id = nt.event_id;
    v_skip := NULL;
    job := ROW(d.id, d.channel, d.operator_id, NULL, NULL, ev.name, nt.expected_step, nt.kind, nt.reminder_no, 'fr',
               NULL, NULL)::delivery_job;
    IF u.status IS DISTINCT FROM 'ACTIVE' THEN
      v_skip := 'NO_RECIPIENT';
    ELSIF d.channel = 'EMAIL' THEN
      SELECT * INTO es FROM operator_email_settings WHERE operator_id = d.operator_id;
      IF u.email IS NULL THEN v_skip := 'NO_RECIPIENT';
      ELSIF NOT FOUND OR es.password_sealed IS NULL OR es.last_test_ok IS NOT TRUE THEN v_skip := 'NOT_CONFIGURED';
      ELSE
        job.recipient_email := u.email;
        job.smtp_settings := jsonb_build_object('from_address', es.from_address, 'display_name', es.display_name,
          'smtp_host', es.smtp_host, 'smtp_port', es.smtp_port, 'smtp_username', es.smtp_username,
          'password_sealed', es.password_sealed);
      END IF;
    ELSE
      SELECT * INTO sa FROM operator_sms_account WHERE operator_id = d.operator_id;
      IF u.phone IS NULL THEN v_skip := 'NO_RECIPIENT';
      ELSIF NOT FOUND OR NOT sa.active OR sa.secret_sealed IS NULL THEN v_skip := 'NOT_CONFIGURED';
      ELSE
        job.recipient_phone := u.phone;
        job.sms_account := jsonb_build_object('provider', sa.provider, 'sender_id', sa.sender_id,
          'secret_sealed', sa.secret_sealed);
      END IF;
    END IF;
    IF v_skip IS NOT NULL THEN
      UPDATE notification_delivery SET status = 'SKIPPED', failure_code = v_skip, claimed_until = NULL WHERE id = d.id;
    ELSE
      UPDATE notification_delivery SET attempts = attempts + 1, claimed_until = v_now + interval '2 minutes',
             claimed_by = p_worker WHERE id = d.id;
      RETURN NEXT job;
    END IF;
  END LOOP;
  RETURN;
END $$;
REVOKE ALL ON FUNCTION ops_claim_deliveries(text, int) FROM PUBLIC;
