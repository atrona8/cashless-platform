-- Migration 0122 : canal WhatsApp des notifications COM-08 et registre des statuts du webhook de Meta (mission W ; décisions
-- du porteur du 10/12/2026 ; ADR-341 à ADR-343). Nouvelle migration : 0116 à 0121 ne sont jamais éditées.
--  1. notification_delivery : canal 'WHATSAPP' et code d'échec 'WHATSAPP_ERROR' admis ; chaque nouvelle notification
--     crée désormais une livraison par canal EMAIL, SMS et WHATSAPP (ops_notify_recipients). Les livraisons déjà créées
--     ne changent pas.
--  2. ops_claim_deliveries : branche WHATSAPP (numéro de la personne, `app_user.phone`, E.164). Même signature, même
--     type delivery_job : droits de post-roles.sql § 22 inchangés. Le compte WhatsApp est unique pour la plateforme
--     (environnement du processus notifier) : aucune colonne, aucun secret en base.
--  3. ops_finish_delivery : accepte 'WHATSAPP_ERROR'.
--  4. whatsapp_webhook_receipt : corps BRUT de chaque notification de statut authentifiée (signature vérifiée par l'API
--     avant tout appel), unique par empreinte (Meta réessaie pendant 7 jours : un doublon n'est pas rejoué). Rétention
--     de 30 jours, purge bornée à chaque réception. Aucun droit de table ; écriture par record_whatsapp_webhook seule,
--     accordée à cashless_app (post-roles.sql § 23). Le corps contient des numéros de destinataires : rétention courte.
-- A FAIRE RELIRE PAR UNE PERSONNE (fonctions DEFINER, droits de la base).

ALTER TABLE notification_delivery DROP CONSTRAINT notification_delivery_channel_check;
ALTER TABLE notification_delivery ADD CONSTRAINT notification_delivery_channel_check
  CHECK (channel IN ('EMAIL', 'SMS', 'WHATSAPP'));
ALTER TABLE notification_delivery DROP CONSTRAINT notification_delivery_failure_code_check;
ALTER TABLE notification_delivery ADD CONSTRAINT notification_delivery_failure_code_check
  CHECK (failure_code IN ('SMTP_ERROR', 'SMS_ERROR', 'WHATSAPP_ERROR', 'TIMEOUT', 'REJECTED', 'NOT_CONFIGURED',
                          'NO_RECIPIENT', 'SECRET_UNAVAILABLE', 'UNKNOWN'));

CREATE OR REPLACE FUNCTION ops_notify_recipients(p_event event, p_step text, p_kind text, p_no int, p_role text,
                                                 p_scope_type text, p_scope uuid, p_now timestamptz) RETURNS integer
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
      SELECT p_event.operator_id, v_id, c, p_now FROM unnest(ARRAY['EMAIL', 'SMS', 'WHATSAPP']) c;
      n := n + 1;
    END IF;
    v_id := NULL;
  END LOOP;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION ops_notify_recipients(event, text, text, int, text, text, uuid, timestamptz) FROM PUBLIC;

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
    ELSIF d.channel = 'WHATSAPP' THEN
      -- Compte WhatsApp UNIQUE de la plateforme : sa configuration vit dans l'environnement du processus, pas en base ;
      -- le processus passe la livraison en SKIPPED/NOT_CONFIGURED s'il n'est pas configuré. Seul le numéro est rendu.
      IF u.phone IS NULL THEN v_skip := 'NO_RECIPIENT';
      ELSE job.recipient_phone := u.phone;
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

CREATE OR REPLACE FUNCTION ops_finish_delivery(p_delivery uuid, p_status text, p_failure_code text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE d notification_delivery%ROWTYPE; v_now timestamptz := clock_timestamp();
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('SENT', 'FAILED', 'SKIPPED')
     OR (p_status = 'SENT' AND p_failure_code IS NOT NULL)
     OR (p_status <> 'SENT' AND (p_failure_code IS NULL OR p_failure_code NOT IN ('SMTP_ERROR', 'SMS_ERROR',
           'WHATSAPP_ERROR', 'TIMEOUT', 'REJECTED', 'NOT_CONFIGURED', 'NO_RECIPIENT', 'SECRET_UNAVAILABLE', 'UNKNOWN'))) THEN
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

-- Registre des notifications de statut de Meta (mission W). Pas de colonne de prestataire : le compte WhatsApp est celui
-- de la plateforme. RLS activée et forcée SANS politique : aucun rôle ordinaire ne lit ni n'écrit ; seule la fonction
-- ci-dessous (DEFINER) y accède.
CREATE TABLE whatsapp_webhook_receipt (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body_sha256 bytea NOT NULL UNIQUE CHECK (octet_length(body_sha256) = 32),
  raw_body    bytea NOT NULL CHECK (octet_length(raw_body) BETWEEN 1 AND 65536),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX whatsapp_webhook_receipt_received ON whatsapp_webhook_receipt (received_at);
ALTER TABLE whatsapp_webhook_receipt ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_webhook_receipt FORCE ROW LEVEL SECURITY;
REVOKE ALL ON whatsapp_webhook_receipt FROM PUBLIC;

-- Conserve le corps brut d'une notification DÉJÀ authentifiée par l'API. Rend vrai si elle est nouvelle, faux si c'est un
-- rejeu (même empreinte). Purge au plus 100 lignes de plus de 30 jours à chaque appel.
-- Erreur : CL001 (corps vide ou plus de 64 Kio).
CREATE FUNCTION record_whatsapp_webhook(p_body bytea) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_n bigint;
BEGIN
  IF p_body IS NULL OR octet_length(p_body) NOT BETWEEN 1 AND 65536 THEN
    RAISE EXCEPTION 'Webhook WhatsApp : corps invalide' USING ERRCODE = 'CL001';
  END IF;
  DELETE FROM whatsapp_webhook_receipt
   WHERE id IN (SELECT id FROM whatsapp_webhook_receipt
                 WHERE received_at < clock_timestamp() - interval '30 days' ORDER BY received_at LIMIT 100);
  INSERT INTO whatsapp_webhook_receipt (body_sha256, raw_body) VALUES (sha256(p_body), p_body)
  ON CONFLICT (body_sha256) DO NOTHING;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n > 0;
END $$;
REVOKE ALL ON FUNCTION record_whatsapp_webhook(bytea) FROM PUBLIC;
