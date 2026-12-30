-- Correction ou annulation d'une recharge en espèces (mission RE, lot WP02 ; ADR-475, ADR-471,
-- modifie ADR-447 ; SPEC §11.2, §6.3).
-- A FAIRE RELIRE PAR UNE PERSONNE : grand livre, argent, droits, plafonds.
-- La base n'admet l'annulation d'un TOPUP_CASH que sous une ligne de cash_topup_correction :
-- ouverte par begin_cash_topup_correction, complétée une fois par finish_cash_topup_correction,
-- jugée au COMMIT. L'application ne l'écrit pas elle-même (post-roles.sql § 41).
-- LIMITE ACCEPTÉE (OP-N456) : le PIN du superviseur est vérifié hors de la base ; la base
-- enregistre la validation, elle ne peut pas vérifier le PIN ni le contenu de l'empreinte.
-- Aucune migration ne nomme un rôle : les droits vont dans post-roles.sql.

CREATE TABLE public.cash_topup_correction (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id      uuid        NOT NULL REFERENCES public.party (id),
  event_id         uuid        NOT NULL REFERENCES public.event (id),
  ledger_id        uuid        NOT NULL REFERENCES public.ledger (id),
  wrong_tx_id      uuid        NOT NULL UNIQUE,
  corrected_tx_id  uuid        UNIQUE,
  corrected_amount bigint      CHECK (corrected_amount > 0),
  reversal_tx_id   uuid        UNIQUE,
  cash_session_id  uuid        NOT NULL REFERENCES public.cash_session (cash_session_id),
  device_id        uuid        NOT NULL REFERENCES public.device (id),
  media_id         uuid        NOT NULL REFERENCES public.media (id),
  requested_by     uuid        NOT NULL REFERENCES public.app_user (id),
  approved_by      uuid        NOT NULL REFERENCES public.app_user (id),
  approval_jti     text        NOT NULL UNIQUE,
  reason           text        NOT NULL
                   CHECK (reason IN ('AMOUNT_ERROR', 'WRONG_MEDIA', 'CASH_NOT_RECEIVED')),
  created_at       timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (ledger_id, wrong_tx_id) REFERENCES public.journal_transaction (ledger_id, id),
  FOREIGN KEY (ledger_id, corrected_tx_id) REFERENCES public.journal_transaction (ledger_id, id),
  FOREIGN KEY (ledger_id, reversal_tx_id) REFERENCES public.journal_transaction (ledger_id, id),
  CONSTRAINT cash_topup_correction_two_people CHECK (approved_by <> requested_by),
  -- En cours (reversal_tx_id nul) ou complète : la bonne recharge existe si un montant est donné.
  CONSTRAINT cash_topup_correction_shape CHECK (
    (reversal_tx_id IS NULL AND corrected_tx_id IS NULL)
    OR (reversal_tx_id IS NOT NULL AND (corrected_amount IS NULL) = (corrected_tx_id IS NULL)))
);
-- Vide hors d'une correction ouverte : lue par les fonctions de plafond.
CREATE INDEX cash_topup_correction_pending_idx ON public.cash_topup_correction (wrong_tx_id)
  WHERE reversal_tx_id IS NULL;
CREATE INDEX cash_topup_correction_event_idx
  ON public.cash_topup_correction (event_id, created_at DESC, id DESC);
ALTER TABLE public.cash_topup_correction ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_topup_correction FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON public.cash_topup_correction
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);
REVOKE ALL ON public.cash_topup_correction FROM PUBLIC;

-- Ajout seul, pour tout rôle (propriétaire compris) : une seule modification, celle qui complète.
CREATE FUNCTION public.cash_topup_correction_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.reversal_tx_id IS NULL AND NEW.reversal_tx_id IS NOT NULL
       AND to_jsonb(NEW) - 'reversal_tx_id' - 'corrected_tx_id'
         = to_jsonb(OLD) - 'reversal_tx_id' - 'corrected_tx_id' THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'Correction de recharge : ajout seul' USING ERRCODE = 'CL001';
END $$;
REVOKE ALL ON FUNCTION public.cash_topup_correction_append_only() FROM PUBLIC;
CREATE TRIGGER cash_topup_correction_append_only
  BEFORE UPDATE OR DELETE ON public.cash_topup_correction
  FOR EACH ROW EXECUTE FUNCTION public.cash_topup_correction_append_only();
CREATE TRIGGER cash_topup_correction_no_truncate
  BEFORE TRUNCATE ON public.cash_topup_correction
  FOR EACH STATEMENT EXECUTE FUNCTION public.cash_topup_correction_append_only();

-- Forme d'une recharge en espèces corrigeable : la caisse reçoit A, un seul portefeuille est
-- crédité de A en payé, rien sur l'offert. Aucune ligne rendue sinon (recharge avec « espèces
-- dues » d'une passerelle comprise) ou si les lignes sont invisibles.
CREATE FUNCTION public.cash_topup_shape(p_tx uuid, p_cash_account uuid)
RETURNS TABLE (wallet_id uuid, amount bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT (array_agg(a.wallet_id) FILTER (WHERE a.purpose = 'WALLET_PAID'))[1],
         (sum(p.amount) FILTER (WHERE p.account_id = p_cash_account))::bigint
    FROM posting p JOIN account a ON a.id = p.account_id
   WHERE p.transaction_id = p_tx
  HAVING sum(p.amount) FILTER (WHERE p.account_id = p_cash_account) > 0
     AND count(DISTINCT a.wallet_id) FILTER (WHERE a.purpose IN ('WALLET_PAID', 'WALLET_PROMO')) = 1
     AND count(*) FILTER (WHERE a.purpose = 'WALLET_PROMO') = 0
     AND -sum(p.amount) FILTER (WHERE a.purpose = 'WALLET_PAID')
       = sum(p.amount) FILTER (WHERE p.account_id = p_cash_account)
$$;
REVOKE ALL ON FUNCTION public.cash_topup_shape(uuid, uuid) FROM PUBLIC;

-- Vrai si la ligne de cet identifiant de transaction (xmin d'une ligne VISIBLE) a été écrite par
-- la transaction courante, sous-transactions comprises : visible, non antérieure à son identifiant
-- et encore en cours, elle ne peut être que la nôtre.
CREATE FUNCTION public.row_of_current_transaction(p_xmin xid) RETURNS boolean
LANGUAGE sql VOLATILE SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN ahead < 2147483648
              THEN pg_xact_status((top + ahead)::text::xid8) = 'in progress' ELSE false END
    FROM (SELECT top, (p_xmin::text::bigint - top % 4294967296 + 4294967296) % 4294967296 AS ahead
            FROM (SELECT pg_current_xact_id()::text::bigint AS top) x) d
$$;
REVOKE ALL ON FUNCTION public.row_of_current_transaction(xid) FROM PUBLIC;

CREATE FUNCTION public.begin_cash_topup_correction(p_wrong_tx uuid, p_corrected_amount bigint,
  p_reason text, p_session uuid, p_device uuid, p_media uuid, p_cashier uuid, p_jti text,
  p_act_hash text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  t journal_transaction%ROWTYPE; s cash_session%ROWTYPE; m media%ROWTYPE;
  v_status text; v_wallet uuid; v_amount bigint; v_approver uuid; v_id uuid; v_constraint text;
BEGIN
  IF v_operator IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_reason IS NULL
     OR p_reason NOT IN ('AMOUNT_ERROR', 'WRONG_MEDIA', 'CASH_NOT_RECEIVED') THEN
    RAISE EXCEPTION 'Correction : motif inconnu' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO t FROM journal_transaction x
   WHERE x.id = p_wrong_tx AND x.operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF t.type <> 'TOPUP_CASH' THEN
    RAISE EXCEPTION 'Correction : seule une recharge en espèces se corrige'
      USING ERRCODE = 'CL036';
  END IF;
  IF EXISTS (SELECT 1 FROM journal_transaction x WHERE x.reverses_id = p_wrong_tx) THEN
    RAISE EXCEPTION 'Recharge déjà annulée' USING ERRCODE = 'CL035';
  END IF;
  -- Session, comme lock_own_cash_session : FOR SHARE, ni comptage ni fermeture avant le COMMIT.
  SELECT * INTO s FROM cash_session x
   WHERE x.cash_session_id = p_session AND x.operator_id = v_operator FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF s.status <> 'OPEN' OR p_cashier IS NULL OR s.opened_by IS DISTINCT FROM p_cashier
     OR s.device_id IS DISTINCT FROM p_device OR t.device_id IS DISTINCT FROM p_device
     OR s.ledger_id IS DISTINCT FROM t.ledger_id OR s.event_id IS DISTINCT FROM t.event_id
     OR NOT EXISTS (SELECT 1 FROM cash_session_tx x
                     WHERE x.cash_session_id = s.cash_session_id AND x.tx_id = p_wrong_tx) THEN
    RAISE EXCEPTION 'Correction : session de caisse de la recharge non ouverte ici par ce caissier'
      USING ERRCODE = 'CL029';
  END IF;
  -- Statut de l'événement (SPEC §12.1), lu sous verrou partagé : avant tout verrou d'autorité,
  -- dans l'ordre de set_event_status.
  SELECT e.status::text INTO v_status FROM event e WHERE e.id = s.event_id FOR SHARE;
  IF (v_status = 'LIVE' OR (v_status = 'CLOSING' AND p_corrected_amount IS NULL))
     IS NOT TRUE THEN
    RAISE EXCEPTION 'Correction refusée au statut % de l''événement', v_status
      USING ERRCODE = 'CL004';
  END IF;
  SELECT f.wallet_id, f.amount INTO v_wallet, v_amount
    FROM cash_topup_shape(p_wrong_tx, s.cash_account_id) f;
  IF v_wallet IS NULL THEN
    RAISE EXCEPTION 'Correction : cette recharge ne se corrige pas' USING ERRCODE = 'CL036';
  END IF;
  IF p_corrected_amount IS NOT NULL
     AND (p_corrected_amount <= 0 OR p_corrected_amount >= v_amount) THEN
    RAISE EXCEPTION 'Correction : montant entre 0 et l''ancien, tous deux exclus'
      USING ERRCODE = 'CL001';
  END IF;
  -- Bracelet : celui de la recharge, du portefeuille rechargé, actif, et il le reste.
  SELECT * INTO m FROM media x WHERE x.id = p_media AND x.operator_id = v_operator FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF m.status <> 'ACTIVE' OR m.wallet_id IS DISTINCT FROM v_wallet
     OR t.media_id IS DISTINCT FROM p_media THEN
    RAISE EXCEPTION 'Correction : bracelet différent de celui de la recharge, ou inactif'
      USING ERRCODE = 'CL036';
  END IF;
  -- Superviseur : liaison du jeton (opération, empreinte, terminal, rôle, échéance), autre que le
  -- caissier, et jeton consommé par ce caissier DANS CETTE transaction.
  v_approver := approval_token_grant_check(p_jti, 'correctDeskTopup', p_act_hash, p_device);
  IF v_approver = p_cashier OR NOT EXISTS (
       SELECT 1 FROM approval_token_use u
        WHERE u.jti = p_jti AND u.operator_id = v_operator AND u.caller_id = p_cashier
          AND row_of_current_transaction(u.xmin)) THEN
    RAISE EXCEPTION 'Liaison du jeton d''approbation invalide' USING ERRCODE = 'CL091';
  END IF;
  BEGIN
    INSERT INTO cash_topup_correction (operator_id, event_id, ledger_id, wrong_tx_id,
      corrected_amount, cash_session_id, device_id, media_id, requested_by, approved_by,
      approval_jti, reason)
    VALUES (v_operator, s.event_id, t.ledger_id, p_wrong_tx, p_corrected_amount,
      s.cash_session_id, p_device, p_media, p_cashier, v_approver, p_jti, p_reason)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    -- Une autre correction de la même recharge (attendue puis validée), ou un jeton réutilisé.
    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    IF v_constraint = 'cash_topup_correction_approval_jti_key' THEN
      RAISE EXCEPTION 'Liaison du jeton d''approbation invalide' USING ERRCODE = 'CL091';
    END IF;
    RAISE EXCEPTION 'Recharge déjà annulée' USING ERRCODE = 'CL035';
  END;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.begin_cash_topup_correction(uuid, bigint, text, uuid, uuid, uuid,
  uuid, text, text) FROM PUBLIC;

-- Complète une fois la correction ; les écritures désignées sont jugées au COMMIT.
CREATE FUNCTION public.finish_cash_topup_correction(p_correction uuid, p_reversal_tx uuid,
  p_corrected_tx uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  c cash_topup_correction%ROWTYPE;
BEGIN
  SELECT * INTO c FROM cash_topup_correction x
   WHERE x.id = p_correction AND x.operator_id = v_operator FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF c.reversal_tx_id IS NOT NULL THEN
    RAISE EXCEPTION 'Recharge déjà annulée' USING ERRCODE = 'CL035';
  END IF;
  IF p_reversal_tx IS NULL OR (c.corrected_amount IS NULL) <> (p_corrected_tx IS NULL) THEN
    RAISE EXCEPTION 'Correction incomplète' USING ERRCODE = 'CL001';
  END IF;
  UPDATE cash_topup_correction
     SET reversal_tx_id = p_reversal_tx, corrected_tx_id = p_corrected_tx
   WHERE id = c.id;
END $$;
REVOKE ALL ON FUNCTION public.finish_cash_topup_correction(uuid, uuid, uuid) FROM PUBLIC;

-- Au COMMIT : la correction est complète, ses écritures sont les siennes. Les clés portent
-- l'identifiant de la correction, tiré dans cette transaction : elles ne désignent que des
-- écritures faites après begin, donc dans la même transaction. Échec fermé si une ligne est
-- invisible. L'inverse exact est jugé par manual_transaction_reversal_commit.
CREATE FUNCTION public.cash_topup_correction_commit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  c cash_topup_correction%ROWTYPE; s cash_session%ROWTYPE; v_wallet uuid;
  v_key text;
BEGIN
  SELECT * INTO c FROM cash_topup_correction x WHERE x.id = NEW.id;
  IF NOT FOUND OR c.reversal_tx_id IS NULL THEN
    RAISE EXCEPTION 'Correction de recharge incomplète' USING ERRCODE = 'CL001';
  END IF;
  v_key := 'cash-topup-correction:' || c.id;
  SELECT * INTO s FROM cash_session x WHERE x.cash_session_id = c.cash_session_id;
  SELECT f.wallet_id INTO v_wallet FROM cash_topup_shape(c.wrong_tx_id, s.cash_account_id) f;
  IF v_wallet IS NULL OR NOT EXISTS (
       SELECT 1 FROM journal_transaction t
         JOIN cash_session_tx x ON x.tx_id = t.id AND x.cash_session_id = c.cash_session_id
        WHERE t.id = c.reversal_tx_id AND t.type = 'REVERSAL' AND t.reverses_id = c.wrong_tx_id
          AND t.ledger_id = c.ledger_id AND t.source = 'ONLINE' AND t.device_id = c.device_id
          AND t.idempotency_key = v_key || ':reversal') THEN
    RAISE EXCEPTION 'Correction de recharge : annulation absente ou différente'
      USING ERRCODE = 'CL001';
  END IF;
  IF c.corrected_amount IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM journal_transaction t
         JOIN cash_session_tx x ON x.tx_id = t.id AND x.cash_session_id = c.cash_session_id
        CROSS JOIN LATERAL cash_topup_shape(t.id, s.cash_account_id) f
        WHERE t.id = c.corrected_tx_id AND t.type = 'TOPUP_CASH' AND t.ledger_id = c.ledger_id
          AND t.event_id = c.event_id AND t.source = 'ONLINE' AND t.device_id = c.device_id
          AND t.media_id = c.media_id AND t.idempotency_key = v_key || ':topup'
          AND f.wallet_id = v_wallet AND f.amount = c.corrected_amount) THEN
    RAISE EXCEPTION 'Correction de recharge : bonne recharge absente ou différente'
      USING ERRCODE = 'CL001';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.cash_topup_correction_commit() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER cash_topup_correction_commit_guard
  AFTER INSERT ON public.cash_topup_correction
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.cash_topup_correction_commit();

-- Plafonds sur le net (SPEC §6.3).
-- Solde payé apporté par les recharges visées par une correction en cours. Une ligne « en cours »
-- ne survit pas au COMMIT : celles qu'on voit sont de la transaction courante.
-- Une fois l'annulation écrite, le solde a déjà baissé : la recharge visée ne se déduit plus.
CREATE FUNCTION public.cash_topup_pending_credit(p_account uuid) RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce(-sum(p.amount), 0)::bigint
    FROM cash_topup_correction c
    JOIN posting p ON p.transaction_id = c.wrong_tx_id AND p.account_id = p_account
   WHERE c.reversal_tx_id IS NULL
     AND NOT EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = c.wrong_tx_id)
$$;
REVOKE ALL ON FUNCTION public.cash_topup_pending_credit(uuid) FROM PUBLIC;
-- Recharges du mois (UTC) qui ne comptent plus : annulées, ou visées par une correction en cours.
CREATE FUNCTION public.wallet_month_cancelled_topups(p_account uuid, p_occurred timestamptz)
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce(-sum(p.amount), 0)::bigint
    FROM posting p JOIN journal_transaction t ON t.id = p.transaction_id
   WHERE p.account_id = p_account AND p.amount < 0
     AND t.type IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER')
     AND date_trunc('month', t.occurred_at AT TIME ZONE 'UTC')
       = date_trunc('month', p_occurred AT TIME ZONE 'UTC')
     AND (EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = t.id)
          OR EXISTS (SELECT 1 FROM cash_topup_correction c
                      WHERE c.wrong_tx_id = t.id AND c.reversal_tx_id IS NULL))
$$;
REVOKE ALL ON FUNCTION public.wallet_month_cancelled_topups(uuid, timestamptz) FROM PUBLIC;

-- Définitions reprises de pg_get_functiondef ; seules les lignes marquées 0165 changent. SECURITY,
-- search_path, volatilité et droits inchangés (CREATE OR REPLACE).
CREATE OR REPLACE FUNCTION public.check_wallet_limits(p_ledger uuid, p_tx uuid, p_type text, p_occurred timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE j jurisdiction_profile; r record; cap bigint; mcap bigint; month_total bigint;
BEGIN
  j := ledger_jurisdiction(p_ledger);
  IF j.id IS NULL THEN RETURN; END IF;
  FOR r IN
    SELECT a.id AS account_id, w.id AS wallet_id, wallet_kyc_level(w.id, p_occurred::date) AS kyc_level, -ab.balance AS paid_balance
      FROM posting p JOIN account a ON a.id = p.account_id AND a.purpose = 'WALLET_PAID'
      JOIN wallet w ON w.id = a.wallet_id JOIN account_balance ab ON ab.account_id = a.id
     WHERE p.transaction_id = p_tx
     GROUP BY a.id, w.id, ab.balance
    HAVING sum(p.amount) < 0                                   -- portefeuille crédité par cette transaction
  LOOP
    cap  := CASE r.kyc_level WHEN 'VERIFIED' THEN j.max_wallet_balance ELSE j.unidentified_max_balance END;
    mcap := CASE r.kyc_level WHEN 'VERIFIED' THEN j.identified_monthly_limit ELSE j.unidentified_monthly_limit END;
    -- plafond de solde : seulement pour les apports d'argent nouveau (une annulation ou une caution rendue restitue un solde)
    IF cap IS NOT NULL AND p_type IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER','ADJUSTMENT')
       AND r.paid_balance > cap
       AND r.paid_balance - cash_topup_pending_credit(r.account_id) > cap THEN        -- 0165
      RAISE EXCEPTION 'Plafond de solde dépassé (% > %, identification %)', r.paid_balance, cap, r.kyc_level
        USING ERRCODE = 'CL008';
    END IF;
    IF mcap IS NOT NULL AND p_type IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER') THEN
      SELECT coalesce(-sum(p.amount), 0) INTO month_total
        FROM posting p JOIN journal_transaction t ON t.id = p.transaction_id
       WHERE p.account_id = r.account_id AND p.amount < 0
         AND t.type IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER')
         AND date_trunc('month', t.occurred_at AT TIME ZONE 'UTC') = date_trunc('month', p_occurred AT TIME ZONE 'UTC');
      -- 0165 : au-delà seulement (rien de plus sur une recharge ordinaire), les recharges annulées
      -- ou en cours de correction sont retirées.
      IF month_total > mcap THEN
        month_total := month_total - wallet_month_cancelled_topups(r.account_id, p_occurred);
      END IF;
      IF month_total > mcap THEN
        RAISE EXCEPTION 'Plafond mensuel de recharge dépassé (% > %, identification %)', month_total, mcap, r.kyc_level
          USING ERRCODE = 'CL009';
      END IF;
    END IF;
  END LOOP;
END $function$;

CREATE OR REPLACE FUNCTION public.wallet_topup_headroom(p_wallet uuid, p_occurred timestamp with time zone)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE w wallet%ROWTYPE; j jurisdiction_profile; acc uuid; lvl text; cap bigint; mcap bigint; bal bigint; mtot bigint;
        h bigint := NULL;
BEGIN
  PERFORM assert_tenant(tenant_of_wallet(p_wallet));
  IF p_occurred IS NULL THEN
    RAISE EXCEPTION 'Marge de recharge : date de l''opération obligatoire' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO w FROM wallet WHERE id = p_wallet;
  j := ledger_jurisdiction(w.ledger_id);
  IF j.id IS NULL THEN RETURN NULL; END IF;
  SELECT id INTO acc FROM account WHERE wallet_id = p_wallet AND purpose = 'WALLET_PAID';
  INSERT INTO account_balance (account_id, operator_id) VALUES (acc, w.operator_id) ON CONFLICT (account_id) DO NOTHING;
  PERFORM 1 FROM account_balance WHERE account_id = acc FOR UPDATE;
  lvl := wallet_kyc_level(p_wallet, p_occurred::date);
  cap  := CASE lvl WHEN 'VERIFIED' THEN j.max_wallet_balance ELSE j.unidentified_max_balance END;
  mcap := CASE lvl WHEN 'VERIFIED' THEN j.identified_monthly_limit ELSE j.unidentified_monthly_limit END;
  SELECT coalesce(-sum(amount), 0) INTO bal FROM posting WHERE account_id = acc;
  bal := bal - cash_topup_pending_credit(acc);                                          -- 0165
  IF cap IS NOT NULL THEN h := greatest(cap - bal, 0); END IF;
  IF mcap IS NOT NULL THEN
    SELECT coalesce(-sum(p.amount), 0) INTO mtot
      FROM posting p JOIN journal_transaction t ON t.id = p.transaction_id
     WHERE p.account_id = acc AND p.amount < 0 AND t.type IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER')
       AND date_trunc('month', t.occurred_at AT TIME ZONE 'UTC') = date_trunc('month', p_occurred AT TIME ZONE 'UTC');
    mtot := mtot - wallet_month_cancelled_topups(acc, p_occurred);                      -- 0165
    h := least(coalesce(h, greatest(mcap - mtot, 0)), greatest(mcap - mtot, 0));
  END IF;
  RETURN h;
END $function$;

CREATE OR REPLACE FUNCTION public.manual_transaction_reversal_commit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_type text; r anomaly_resolution%ROWTYPE; v_lines jsonb; v_mirror text[];
BEGIN
  SELECT type INTO v_type FROM journal_transaction WHERE id = NEW.reverses_id;
  -- Liste fermée (ADR-447). IS NOT TRUE : une origine invisible est refusée.
  -- 0165 (ADR-475) : TOPUP_CASH seulement sous la correction qui désigne CETTE annulation ; sa
  -- complétude est jugée par cash_topup_correction_commit.
  IF (v_type IN ('PURCHASE', 'TOPUP_OTHER', 'ANOMALY_RESOLUTION')
      OR (v_type = 'TOPUP_CASH' AND EXISTS (
            SELECT 1 FROM cash_topup_correction k
             WHERE k.wrong_tx_id = NEW.reverses_id AND k.reversal_tx_id = NEW.id))) IS NOT TRUE THEN
    RAISE EXCEPTION 'Contre-passation : cette écriture ne se contre-passe pas'
      USING ERRCODE = 'CL001';
  END IF;
  -- Lignes attendues : celles de l'origine, montants opposés. Une ligne par élément, triées :
  -- deux lignes sur un même compte restent deux lignes. Mêmes comptes = même grand livre (clés
  -- composites de posting). v_mirror NULL = origine invisible : sans ce test, NULL = NULL passe.
  SELECT array_agg(p.account_id::text || '|' || (-p.amount) ORDER BY p.account_id, -p.amount)
    INTO v_mirror FROM posting p WHERE p.transaction_id = NEW.reverses_id;
  IF v_mirror IS NULL
     OR v_mirror IS DISTINCT FROM
        (SELECT array_agg(p.account_id::text || '|' || p.amount ORDER BY p.account_id, p.amount)
           FROM posting p WHERE p.transaction_id = NEW.id) THEN
    RAISE EXCEPTION 'Contre-passation : miroir exact de l''écriture annulée exigé'
      USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO r FROM anomaly_resolution x
   WHERE x.form = 'SHORTFALL'
     AND (CASE WHEN v_type = 'PURCHASE' THEN x.shortfall_tx_id ELSE x.transaction_id END)
         = NEW.reverses_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v_type = 'PURCHASE' AND NOT EXISTS (SELECT 1 FROM journal_transaction t
                                          WHERE t.reverses_id = r.transaction_id) THEN
    SELECT jsonb_agg(jsonb_build_object('account_id', p.account_id, 'amount', (-p.amount)::text)
                     ORDER BY p.line_no)
      INTO v_lines FROM posting p WHERE p.transaction_id = r.transaction_id;
    -- Ses lignes n'existent pas encore au moment de son insertion : son contrôle attend, même si
    -- l'appelant a rendu les contraintes immédiates.
    SET CONSTRAINTS manual_transaction_reversal_commit_guard DEFERRED;
    PERFORM post_transaction(NEW.ledger_id, 'REVERSAL',
      'anomaly-resolution-reversal:' || r.anomaly_id, NEW.occurred_at, NEW.source, v_lines,
      NEW.event_id, r.transaction_id, NEW.created_by, NEW.approved_by, NULL, NEW.device_id, NULL,
      jsonb_build_object('anomaly_id', r.anomaly_id, 'sale_reversal_tx', NEW.id));
  END IF;
  RETURN NULL;
END $function$;
