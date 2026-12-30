-- Liste de notifications du festivalier, jetons de ses téléphones et alertes (mission RE, lot WP06 ;
-- ADR-476 ; SPEC §13.5).
-- A FAIRE RELIRE PAR UNE PERSONNE : fonctions DEFINER, jetons de téléphone (dont le retrait d'un
-- jeton tenu par un autre compte, d'un autre prestataire compris), droits de la base.
-- La ligne de la liste ne porte que des données : aucun texte, aucun solde. Le jeton n'est rendu que
-- par la prise, au rôle cashless_notifier ; l'API l'écrit et ne le relit jamais (post-roles.sql § 43).
-- Aucune migration ne nomme un rôle. Erreurs : CL001, no_data_found.

CREATE TABLE public.customer_notification (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id   uuid        NOT NULL REFERENCES public.party (id),
  customer_id   uuid        NOT NULL REFERENCES public.party (id),
  event_id      uuid        NOT NULL REFERENCES public.event (id),
  kind          text        NOT NULL
                CHECK (kind IN ('CASH_TOPUP_CORRECTED', 'CASH_TOPUP_CANCELLED')),
  correction_id uuid        NOT NULL UNIQUE REFERENCES public.cash_topup_correction (id),
  old_amount    bigint      NOT NULL CHECK (old_amount > 0),
  new_amount    bigint      CHECK (new_amount > 0),
  currency      char(3)     NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT clock_timestamp(),
  read_at       timestamptz,
  CONSTRAINT customer_notification_amounts
    CHECK ((kind = 'CASH_TOPUP_CANCELLED') = (new_amount IS NULL))
);
CREATE INDEX customer_notification_list
  ON public.customer_notification (customer_id, created_at DESC, id DESC);
CREATE INDEX customer_notification_created ON public.customer_notification (created_at);

-- Un jeton n'appartient qu'à un compte, tous prestataires confondus (UNIQUE sans operator_id).
CREATE TABLE public.customer_push_token (
  operator_id     uuid        NOT NULL REFERENCES public.party (id),
  customer_id     uuid        NOT NULL REFERENCES public.party (id),
  installation_id text        NOT NULL CHECK (installation_id ~ '^[A-Za-z0-9._:-]{1,128}$'),
  platform        text        NOT NULL CHECK (platform IN ('ANDROID', 'IOS')),
  token           text        NOT NULL UNIQUE
                  CHECK (token ~ '^[!-~]+$' AND char_length(token) <= 2048),
  updated_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (customer_id, installation_id)
);

-- Une alerte par notification et par téléphone ; le retrait du jeton retire les alertes en attente.
CREATE TABLE public.customer_push_delivery (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id     uuid        NOT NULL REFERENCES public.party (id),
  notification_id uuid        NOT NULL
                  REFERENCES public.customer_notification (id) ON DELETE CASCADE,
  customer_id     uuid        NOT NULL,
  installation_id text        NOT NULL,
  status          text        NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN ('PENDING', 'SENT', 'SKIPPED', 'FAILED')),
  attempts        integer     NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  failure_code    text        CHECK (failure_code IN ('PUSH_ERROR', 'TIMEOUT', 'REJECTED',
                    'NOT_CONFIGURED', 'UNKNOWN')),
  next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  claimed_until   timestamptz,
  claimed_by      text,
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  finished_at     timestamptz,
  UNIQUE (notification_id, installation_id),
  FOREIGN KEY (customer_id, installation_id)
    REFERENCES public.customer_push_token (customer_id, installation_id) ON DELETE CASCADE,
  CONSTRAINT customer_push_delivery_finished CHECK ((status = 'PENDING') = (finished_at IS NULL))
);
CREATE INDEX customer_push_delivery_pending ON public.customer_push_delivery (next_attempt_at)
  WHERE status = 'PENDING';
CREATE INDEX customer_push_delivery_token
  ON public.customer_push_delivery (customer_id, installation_id);
CREATE INDEX customer_push_delivery_done ON public.customer_push_delivery (finished_at)
  WHERE finished_at IS NOT NULL;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['customer_notification', 'customer_push_token',
                           'customer_push_delivery'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON public.%I
      USING (operator_id = current_setting(''app.operator_id'', true)::uuid)
      WITH CHECK (operator_id = current_setting(''app.operator_id'', true)::uuid)', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', t);
  END LOOP;
END $$;

-- 0166 reprise : la ligne de la liste et les alertes s'écrivent pour tout compte rattaché au
-- portefeuille ; le message seulement si le numéro est vérifié. Jamais deux fois.
CREATE OR REPLACE FUNCTION public.enqueue_cash_correction_message(p_correction uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  c cash_topup_correction%ROWTYPE; v_wallet uuid; v_amount bigint; v_customer uuid;
  v_currency char(3); v_notification uuid;
BEGIN
  SELECT * INTO c FROM cash_topup_correction x
   WHERE x.id = p_correction AND x.operator_id = v_operator AND x.reversal_tx_id IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  SELECT f.wallet_id, f.amount INTO v_wallet, v_amount FROM cash_session s
   CROSS JOIN LATERAL cash_topup_shape(c.wrong_tx_id, s.cash_account_id) f
   WHERE s.cash_session_id = c.cash_session_id;
  SELECT w.customer_id INTO v_customer FROM wallet w WHERE w.id = v_wallet;
  IF v_customer IS NULL THEN RETURN; END IF;
  SELECT l.currency INTO v_currency FROM ledger l WHERE l.id = c.ledger_id;
  INSERT INTO customer_notification (operator_id, customer_id, event_id, kind, correction_id,
                                     old_amount, new_amount, currency)
  VALUES (c.operator_id, v_customer, c.event_id,
          CASE WHEN c.corrected_amount IS NULL THEN 'CASH_TOPUP_CANCELLED'
               ELSE 'CASH_TOPUP_CORRECTED' END,
          c.id, v_amount, c.corrected_amount, v_currency)
  ON CONFLICT (correction_id) DO NOTHING RETURNING id INTO v_notification;
  -- Le jeton est tenu jusqu'au COMMIT ; un jeton en cours de retrait ou de remplacement est laissé de
  -- côté : une alerte ne fait ni attendre ni échouer une écriture d'argent. La liste reste écrite.
  IF v_notification IS NOT NULL THEN
    INSERT INTO customer_push_delivery (operator_id, notification_id, customer_id, installation_id)
    SELECT k.operator_id, v_notification, k.customer_id, k.installation_id
      FROM customer_push_token k
     WHERE k.customer_id = v_customer AND k.operator_id = c.operator_id
       FOR KEY SHARE SKIP LOCKED;
  END IF;
  INSERT INTO customer_message (operator_id, correction_id, customer_id, old_amount, new_amount,
                                currency)
  SELECT c.operator_id, c.id, v_customer, v_amount, c.corrected_amount, v_currency
   WHERE EXISTS (SELECT 1 FROM customer_identity i
                  WHERE i.customer_id = v_customer AND i.operator_id = c.operator_id)
  ON CONFLICT (correction_id) DO NOTHING;
END $$;

-- Marquage lu, une seule fois, par le compte destinataire. Faux : inconnue ou d'un autre compte.
CREATE FUNCTION public.customer_notification_mark_read(p_customer uuid, p_notification uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE customer_notification SET read_at = coalesce(read_at, clock_timestamp())
   WHERE id = p_notification AND customer_id = p_customer
     AND operator_id = nullif(current_setting('app.operator_id', true), '')::uuid;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.customer_notification_mark_read(uuid, uuid) FROM PUBLIC;

-- Enregistre le jeton d'un téléphone. Il est retiré à tout autre compte ou installation qui le
-- tenait, sans que rien le dise à l'appelant. 5 téléphones par compte au plus : le plus ancien part.
CREATE FUNCTION public.register_customer_push_token(p_customer uuid, p_installation text,
  p_platform text, p_token text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM party p WHERE p.id = p_customer AND p.kind = 'CUSTOMER'
                    AND p.operator_id = v_operator) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  -- Le message d'une contrainte refusée porterait le jeton : contrôle avant toute écriture.
  IF p_installation IS NULL OR p_installation !~ '^[A-Za-z0-9._:-]{1,128}$'
     OR p_platform IS NULL OR p_platform NOT IN ('ANDROID', 'IOS')
     OR p_token IS NULL OR p_token !~ '^[!-~]+$' OR char_length(p_token) > 2048 THEN
    RAISE EXCEPTION 'Jeton de téléphone : valeur invalide' USING ERRCODE = 'CL001';
  END IF;
  -- Toujours le jeton puis le compte : pas d'interblocage.
  PERFORM pg_advisory_xact_lock(hashtextextended('push-token:' || p_token, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('push-customer:' || p_customer, 0));
  DELETE FROM customer_push_token k WHERE k.token = p_token
     AND (k.customer_id <> p_customer OR k.installation_id <> p_installation);
  INSERT INTO customer_push_token (operator_id, customer_id, installation_id, platform, token)
  VALUES (v_operator, p_customer, p_installation, p_platform, p_token)
  ON CONFLICT (customer_id, installation_id)
    DO UPDATE SET platform = excluded.platform, token = excluded.token,
                  updated_at = clock_timestamp();
  DELETE FROM customer_push_token k WHERE k.customer_id = p_customer AND k.installation_id IN (
    SELECT o.installation_id FROM customer_push_token o
     WHERE o.customer_id = p_customer AND o.installation_id <> p_installation
     ORDER BY o.updated_at DESC, o.installation_id OFFSET 4);
END $$;
REVOKE ALL ON FUNCTION public.register_customer_push_token(uuid, text, text, text) FROM PUBLIC;

CREATE FUNCTION public.delete_customer_push_token(p_customer uuid, p_installation text)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  DELETE FROM customer_push_token
   WHERE customer_id = p_customer AND installation_id = p_installation
     AND operator_id = nullif(current_setting('app.operator_id', true), '')::uuid
$$;
REVOKE ALL ON FUNCTION public.delete_customer_push_token(uuid, text) FROM PUBLIC;

-- token : seul endroit où un jeton sort.
CREATE TYPE public.customer_push_job AS (
  delivery_id   uuid,
  platform      text,
  token         text,
  locale        text,
  final_failure boolean
);

-- Fin d'une tentative : SENT, FAILED, SKIPPED, ou STALE (le fournisseur dit le jeton périmé : il est
-- retiré, avec ses alertes, s'il est toujours celui qui a été employé). Rend l'état qui en résulte.
CREATE FUNCTION public.ops_finish_customer_push(p_delivery uuid, p_status text,
  p_failure_code text, p_token text DEFAULT NULL) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE d customer_push_delivery%ROWTYPE; v_now timestamptz := clock_timestamp(); v_status text;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('SENT', 'FAILED', 'SKIPPED', 'STALE')
     OR (p_status IN ('SENT', 'STALE') AND p_failure_code IS NOT NULL)
     OR (p_status IN ('FAILED', 'SKIPPED') AND (p_failure_code IS NULL OR p_failure_code NOT IN
           ('PUSH_ERROR', 'TIMEOUT', 'REJECTED', 'NOT_CONFIGURED', 'UNKNOWN')))
     OR (p_status = 'STALE' AND p_token IS NULL) THEN
    RAISE EXCEPTION 'Alerte : statut ou code d''échec invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO d FROM customer_push_delivery WHERE id = p_delivery FOR UPDATE;
  -- Retirée entre-temps (jeton supprimé, compte fermé) : plus rien à noter.
  IF NOT FOUND THEN RETURN 'SKIPPED'; END IF;
  IF d.status <> 'PENDING' THEN RETURN d.status; END IF;
  IF p_status = 'STALE' THEN
    DELETE FROM customer_push_token
     WHERE customer_id = d.customer_id AND installation_id = d.installation_id AND token = p_token;
    IF FOUND THEN RETURN 'SKIPPED'; END IF;
    -- Jeton déjà remplacé : nouvel essai avec le nouveau.
    UPDATE customer_push_delivery SET claimed_until = NULL, next_attempt_at = v_now,
           attempts = greatest(attempts - 1, 0) WHERE id = d.id;
    RETURN 'PENDING';
  END IF;
  v_status := CASE WHEN p_status = 'FAILED' AND d.attempts < 5 THEN 'PENDING' ELSE p_status END;
  UPDATE customer_push_delivery SET status = v_status, failure_code = p_failure_code,
         claimed_until = NULL, finished_at = CASE WHEN v_status <> 'PENDING' THEN v_now END,
         next_attempt_at = CASE WHEN v_status = 'PENDING'
           THEN v_now + make_interval(mins => d.attempts * d.attempts) ELSE d.next_attempt_at END
   WHERE id = d.id;
  RETURN v_status;
END $$;
REVOKE ALL ON FUNCTION public.ops_finish_customer_push(uuid, text, text, text) FROM PUBLIC;

CREATE FUNCTION public.ops_claim_customer_pushes(p_worker text, p_limit int)
RETURNS SETOF public.customer_push_job
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  d customer_push_delivery%ROWTYPE; job customer_push_job;
BEGIN
  IF p_worker IS NULL OR char_length(p_worker) NOT BETWEEN 1 AND 64 OR p_limit IS NULL
     OR p_limit NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Alertes : travailleur ou limite invalide' USING ERRCODE = 'CL001';
  END IF;
  -- Purges bornées : envois 30 jours après l'état final, notifications après 12 mois (OP-N457).
  DELETE FROM customer_push_delivery WHERE id IN (
    SELECT x.id FROM customer_push_delivery x WHERE x.finished_at < v_now - interval '30 days'
     LIMIT 100 FOR UPDATE SKIP LOCKED);
  DELETE FROM customer_notification WHERE id IN (
    SELECT x.id FROM customer_notification x WHERE x.created_at < v_now - interval '12 months'
     LIMIT 100 FOR UPDATE SKIP LOCKED);
  -- Bail expiré après le 5e essai : échec définitif, rendu une fois pour l'alerte des journaux.
  FOR d IN SELECT x.* FROM customer_push_delivery x
            WHERE x.status = 'PENDING' AND x.attempts >= 5 AND x.claimed_until <= v_now
            FOR UPDATE SKIP LOCKED LOOP
    IF ops_finish_customer_push(d.id, 'FAILED', 'TIMEOUT') = 'FAILED' THEN
      job := ROW(d.id, NULL, NULL, 'fr', true)::customer_push_job;
      RETURN NEXT job;
    END IF;
  END LOOP;
  FOR d IN SELECT x.* FROM customer_push_delivery x
            WHERE x.status = 'PENDING' AND x.attempts < 5 AND x.next_attempt_at <= v_now
              AND (x.claimed_until IS NULL OR x.claimed_until <= v_now)
            ORDER BY x.next_attempt_at, x.id LIMIT p_limit FOR UPDATE SKIP LOCKED LOOP
    job := NULL;
    SELECT d.id, k.platform, k.token, 'fr', false INTO job
      FROM customer_push_token k
     WHERE k.customer_id = d.customer_id AND k.installation_id = d.installation_id;
    IF job.delivery_id IS NULL THEN CONTINUE; END IF;
    UPDATE customer_push_delivery SET attempts = d.attempts + 1,
           claimed_until = v_now + interval '2 minutes', claimed_by = p_worker WHERE id = d.id;
    RETURN NEXT job;
  END LOOP;
  RETURN;
END $$;
REVOKE ALL ON FUNCTION public.ops_claim_customer_pushes(text, int) FROM PUBLIC;

-- 0166 reprise : la fermeture du compte retire aussi les jetons, donc les alertes en attente.
CREATE OR REPLACE FUNCTION public.customer_message_on_identity_delete() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE customer_message SET status = 'CANCELLED', claimed_until = NULL,
         finished_at = clock_timestamp()
   WHERE customer_id = OLD.customer_id AND status = 'PENDING';
  DELETE FROM customer_push_token WHERE customer_id = OLD.customer_id;
  RETURN NULL;
END $$;
