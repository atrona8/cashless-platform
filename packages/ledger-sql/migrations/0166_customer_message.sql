-- Message au festivalier après la correction ou l'annulation d'une recharge en espèces (mission RE,
-- lot WP06 ; ADR-475 point 5, ADR-476 ; SPEC §13.5).
-- A FAIRE RELIRE PAR UNE PERSONNE : fonctions DEFINER, numéros de téléphone, droits de la base.
-- La file ne recopie aucun numéro : il est lu à la prise et ne sort que d'elle, pour le rôle
-- cashless_notifier, qui n'a aucun droit de table (post-roles.sql § 42). Même cycle que les envois au
-- personnel (0119, 0122) : bail de 2 minutes, FOR UPDATE SKIP LOCKED, 5 essais au plus par canal,
-- attente n*n minutes. WhatsApp d'abord ; SMS si WhatsApp n'est pas configuré, refuse, ou après
-- 5 essais. Livraison « au moins une fois » : un doublon rare est accepté (porteur, 29/12/2026).
-- Aucune migration ne nomme un rôle. Erreurs : CL001, no_data_found.

CREATE TABLE public.customer_message (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id     uuid        NOT NULL REFERENCES public.party (id),
  correction_id   uuid        NOT NULL UNIQUE REFERENCES public.cash_topup_correction (id),
  customer_id     uuid        NOT NULL REFERENCES public.party (id),
  channel         text        NOT NULL DEFAULT 'WHATSAPP' CHECK (channel IN ('WHATSAPP', 'SMS')),
  status          text        NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN ('PENDING', 'SENT', 'SKIPPED', 'FAILED', 'CANCELLED')),
  attempts        integer     NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  failure_code    text        CHECK (failure_code IN ('SMS_ERROR', 'WHATSAPP_ERROR', 'TIMEOUT',
                    'REJECTED', 'NOT_CONFIGURED', 'NO_RECIPIENT', 'SECRET_UNAVAILABLE', 'UNKNOWN')),
  next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  claimed_until   timestamptz,
  claimed_by      text,
  old_amount      bigint      NOT NULL CHECK (old_amount > 0),
  new_amount      bigint      CHECK (new_amount > 0),
  currency        char(3)     NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  finished_at     timestamptz,
  CONSTRAINT customer_message_finished CHECK ((status = 'PENDING') = (finished_at IS NULL))
);
CREATE INDEX customer_message_pending ON public.customer_message (next_attempt_at)
  WHERE status = 'PENDING';
CREATE INDEX customer_message_customer ON public.customer_message (customer_id)
  WHERE status = 'PENDING';
CREATE INDEX customer_message_finished_idx ON public.customer_message (finished_at)
  WHERE finished_at IS NOT NULL;
ALTER TABLE public.customer_message ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_message FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON public.customer_message
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);
REVOKE ALL ON public.customer_message FROM PUBLIC;

-- Mise en file, dans la transaction de la correction complète. Sans effet sans compte au numéro
-- vérifié ; une correction n'a jamais deux messages. Remplacée par 0167 (liste et alertes).
CREATE FUNCTION public.enqueue_cash_correction_message(p_correction uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  c cash_topup_correction%ROWTYPE; v_wallet uuid; v_amount bigint; v_customer uuid;
BEGIN
  SELECT * INTO c FROM cash_topup_correction x
   WHERE x.id = p_correction AND x.operator_id = v_operator AND x.reversal_tx_id IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  SELECT f.wallet_id, f.amount INTO v_wallet, v_amount FROM cash_session s
   CROSS JOIN LATERAL cash_topup_shape(c.wrong_tx_id, s.cash_account_id) f
   WHERE s.cash_session_id = c.cash_session_id;
  SELECT w.customer_id INTO v_customer FROM wallet w WHERE w.id = v_wallet;
  IF v_customer IS NULL THEN RETURN; END IF;
  INSERT INTO customer_message (operator_id, correction_id, customer_id, old_amount, new_amount,
                                currency)
  SELECT c.operator_id, c.id, v_customer, v_amount, c.corrected_amount, l.currency
    FROM ledger l
   WHERE l.id = c.ledger_id
     AND EXISTS (SELECT 1 FROM customer_identity i
                  WHERE i.customer_id = v_customer AND i.operator_id = c.operator_id)
  ON CONFLICT (correction_id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.enqueue_cash_correction_message(uuid) FROM PUBLIC;

-- recipient_phone : seul endroit où un numéro sort. final_failure : rien à envoyer, l'envoi vient
-- d'échouer définitivement par bail expiré (le processus l'écrit au journal).
CREATE TYPE public.customer_message_job AS (
  message_id      uuid,
  channel         text,
  operator_id     uuid,
  recipient_phone text,
  event_name      text,
  old_amount      bigint,
  new_amount      bigint,
  currency        text,
  minor_units     int,
  locale          text,
  sms_account     jsonb,
  final_failure   boolean
);

-- Fin d'une tentative (statut SENT, FAILED ou SKIPPED) sur p_channel : rend l'état qui en résulte.
-- Issue tardive d'un canal abandonné : SENT compte (le message est parti), un échec est ignoré.
CREATE FUNCTION public.ops_finish_customer_message(p_message uuid, p_status text,
                                                   p_failure_code text, p_channel text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE m customer_message%ROWTYPE; v_now timestamptz := clock_timestamp(); v_status text;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('SENT', 'FAILED', 'SKIPPED')
     OR (p_status = 'SENT' AND p_failure_code IS NOT NULL)
     OR (p_status <> 'SENT' AND (p_failure_code IS NULL OR p_failure_code NOT IN ('SMS_ERROR',
           'WHATSAPP_ERROR', 'TIMEOUT', 'REJECTED', 'NOT_CONFIGURED', 'NO_RECIPIENT',
           'SECRET_UNAVAILABLE', 'UNKNOWN'))) THEN
    RAISE EXCEPTION 'Message : statut ou code d''échec invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO m FROM customer_message WHERE id = p_message FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF m.status <> 'PENDING' THEN RETURN m.status; END IF;
  IF p_status <> 'SENT' AND m.channel IS DISTINCT FROM p_channel THEN RETURN m.status; END IF;
  IF m.channel = 'WHATSAPP' AND (p_failure_code IN ('NOT_CONFIGURED', 'REJECTED')
       OR (p_status = 'FAILED' AND m.attempts >= 5)) THEN
    UPDATE customer_message SET channel = 'SMS', attempts = 0, failure_code = p_failure_code,
           next_attempt_at = v_now, claimed_until = NULL WHERE id = m.id;
    RETURN 'PENDING';
  END IF;
  v_status := CASE WHEN p_status = 'FAILED' AND m.attempts < 5 THEN 'PENDING' ELSE p_status END;
  UPDATE customer_message SET status = v_status, failure_code = p_failure_code,
         claimed_until = NULL, finished_at = CASE WHEN v_status <> 'PENDING' THEN v_now END,
         next_attempt_at = CASE WHEN v_status = 'PENDING'
           THEN v_now + make_interval(mins => m.attempts * m.attempts) ELSE m.next_attempt_at END
   WHERE id = m.id;
  RETURN v_status;
END $$;
REVOKE ALL ON FUNCTION public.ops_finish_customer_message(uuid, text, text, text)
  FROM PUBLIC;

CREATE FUNCTION public.ops_claim_customer_messages(p_worker text, p_limit int)
RETURNS SETOF public.customer_message_job
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  m customer_message%ROWTYPE; sa operator_sms_account%ROWTYPE; job customer_message_job;
  v_phone text;
BEGIN
  IF p_worker IS NULL OR char_length(p_worker) NOT BETWEEN 1 AND 64 OR p_limit IS NULL
     OR p_limit NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Messages : travailleur ou limite invalide' USING ERRCODE = 'CL001';
  END IF;
  -- Purge bornée : 30 jours après l'état final.
  DELETE FROM customer_message WHERE id IN (
    SELECT x.id FROM customer_message x WHERE x.finished_at < v_now - interval '30 days'
     LIMIT 100 FOR UPDATE SKIP LOCKED);
  -- Bail expiré après le 5e essai : même issue qu'un échec (SMS après WhatsApp, sinon FAILED).
  FOR m IN SELECT x.* FROM customer_message x
            WHERE x.status = 'PENDING' AND x.attempts >= 5 AND x.claimed_until <= v_now
            FOR UPDATE SKIP LOCKED LOOP
    IF ops_finish_customer_message(m.id, 'FAILED', 'TIMEOUT', m.channel) = 'FAILED' THEN
      job := ROW(m.id, m.channel, m.operator_id, NULL, NULL, m.old_amount, m.new_amount,
                 m.currency, NULL, 'fr', NULL, true)::customer_message_job;
      RETURN NEXT job;
    END IF;
  END LOOP;
  FOR m IN SELECT x.* FROM customer_message x
            WHERE x.status = 'PENDING' AND x.attempts < 5 AND x.next_attempt_at <= v_now
              AND (x.claimed_until IS NULL OR x.claimed_until <= v_now)
            ORDER BY x.next_attempt_at, x.id LIMIT p_limit FOR UPDATE SKIP LOCKED LOOP
    SELECT i.phone INTO v_phone FROM customer_identity i
     WHERE i.customer_id = m.customer_id AND i.operator_id = m.operator_id;
    IF v_phone IS NULL THEN
      UPDATE customer_message SET status = 'SKIPPED', failure_code = 'NO_RECIPIENT',
             claimed_until = NULL, finished_at = v_now WHERE id = m.id;
      CONTINUE;
    END IF;
    -- Langue du festivalier inconnue de la base : français (OP-N455).
    job := ROW(m.id, m.channel, m.operator_id, v_phone, NULL, m.old_amount, m.new_amount,
               m.currency, NULL, 'fr', NULL, false)::customer_message_job;
    SELECT x.exponent INTO job.minor_units FROM currency_exponent x WHERE x.code = m.currency;
    SELECT e.name INTO job.event_name FROM cash_topup_correction c
      JOIN event e ON e.id = c.event_id WHERE c.id = m.correction_id;
    IF m.channel = 'SMS' THEN
      -- ADR-434 : compte du partenaire s'il est utilisable, sinon celui de la plateforme (NULL).
      SELECT * INTO sa FROM operator_sms_account WHERE operator_id = m.operator_id;
      IF sa.operator_id IS NOT NULL AND sa.active AND sa.secret_sealed IS NOT NULL
         AND (sa.secret_origin = 'PLATFORM' OR operator_sms_choice_open()) THEN
        job.sms_account := jsonb_build_object('provider', sa.provider, 'sender_id', sa.sender_id,
          'secret_sealed', sa.secret_sealed);
      END IF;
    END IF;
    UPDATE customer_message SET attempts = m.attempts + 1,
           claimed_until = v_now + interval '2 minutes', claimed_by = p_worker WHERE id = m.id;
    RETURN NEXT job;
  END LOOP;
  RETURN;
END $$;
REVOKE ALL ON FUNCTION public.ops_claim_customer_messages(text, int) FROM PUBLIC;

-- Fermeture du compte (le numéro vérifié disparaît) : les messages en attente sont annulés.
-- Remplacée par 0167 (jetons des téléphones).
CREATE FUNCTION public.customer_message_on_identity_delete() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE customer_message SET status = 'CANCELLED', claimed_until = NULL,
         finished_at = clock_timestamp()
   WHERE customer_id = OLD.customer_id AND status = 'PENDING';
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.customer_message_on_identity_delete() FROM PUBLIC;
CREATE TRIGGER customer_message_on_identity_delete AFTER DELETE ON public.customer_identity
  FOR EACH ROW EXECUTE FUNCTION public.customer_message_on_identity_delete();
