-- Migration 0119 : livraison des notifications par le processus notifier (mission 14m, lot WP02 ; COM-08 ; research R3 ;
-- interfaces-lots § 4 ; ADR-335). Le rôle de base cashless_notifier (roles.sql) n'a AUCUN droit de table : il n'exécute que
-- ops_claim_deliveries et ops_finish_delivery (post-roles.sql § 22). Aucun GRANT ici.
-- delivery_job : ce que le notifier reçoit. smtp_settings et sms_account sont des jsonb : champs du compte du prestataire,
-- SANS secret en clair (seul le secret SCELLÉ `enc:v1:...` y figure ; le scellement est ouvert par le processus).
--   smtp_settings : from_address, display_name, smtp_host, smtp_port, smtp_username, password_sealed (nul si canal SMS)
--   sms_account   : provider, sender_id, secret_sealed (nul si canal e-mail)
-- Prise : bail (claimed_until, 2 minutes), FOR UPDATE SKIP LOCKED, 5 tentatives au plus, attente croissante
-- (tentative n : n*n minutes). Un canal sans destinataire ou sans configuration active est passé en SKIPPED sans être rendu.
-- Compte e-mail « actif » : mot de passe posé et dernier essai réussi (research R3) ; compte SMS : actif.
-- Langue : aucune préférence de langue en base : 'fr' (limite signalée dans le rapport du lot).
-- Erreurs : CL001 (paramètre invalide), no_data_found (livraison inconnue).
-- A FAIRE RELIRE PAR UNE PERSONNE (fonctions DEFINER hors tenant lisant des secrets scellés).

CREATE TYPE delivery_job AS (
  delivery_id     uuid,
  channel         text,
  operator_id     uuid,
  recipient_email text,
  recipient_phone text,
  event_name      text,
  expected_step   text,
  kind            text,
  reminder_no     int,
  locale          text,
  smtp_settings   jsonb,
  sms_account     jsonb
);

CREATE FUNCTION ops_claim_deliveries(p_worker text, p_limit int) RETURNS SETOF delivery_job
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

-- Fin d'une tentative : SENT, SKIPPED (définitif) ou FAILED (échec de cette tentative : nouvelle tentative avec une attente
-- croissante tant que moins de 5 tentatives ont eu lieu, sinon FAILED définitif). Livraison déjà terminée : sans effet.
CREATE FUNCTION ops_finish_delivery(p_delivery uuid, p_status text, p_failure_code text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE d notification_delivery%ROWTYPE; v_now timestamptz := clock_timestamp();
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('SENT', 'FAILED', 'SKIPPED')
     OR (p_status = 'SENT' AND p_failure_code IS NOT NULL)
     OR (p_status <> 'SENT' AND (p_failure_code IS NULL OR p_failure_code NOT IN ('SMTP_ERROR', 'SMS_ERROR', 'TIMEOUT',
           'REJECTED', 'NOT_CONFIGURED', 'NO_RECIPIENT', 'SECRET_UNAVAILABLE', 'UNKNOWN'))) THEN
    RAISE EXCEPTION 'Livraison : statut ou code d''échec invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO d FROM notification_delivery WHERE id = p_delivery FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF d.status <> 'PENDING' THEN RETURN; END IF;
  IF p_status = 'SENT' THEN
    UPDATE notification_delivery SET status = 'SENT', sent_at = v_now, failure_code = NULL, claimed_until = NULL
     WHERE id = d.id;
  ELSIF p_status = 'SKIPPED' THEN
    UPDATE notification_delivery SET status = 'SKIPPED', failure_code = p_failure_code, claimed_until = NULL
     WHERE id = d.id;
  ELSIF d.attempts >= 5 THEN
    UPDATE notification_delivery SET status = 'FAILED', failure_code = p_failure_code, claimed_until = NULL
     WHERE id = d.id;
  ELSE
    UPDATE notification_delivery SET failure_code = p_failure_code, claimed_until = NULL,
           next_attempt_at = v_now + make_interval(mins => d.attempts * d.attempts) WHERE id = d.id;
  END IF;
END $$;
REVOKE ALL ON FUNCTION ops_finish_delivery(uuid, text, text) FROM PUBLIC;
