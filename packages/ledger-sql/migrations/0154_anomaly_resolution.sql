-- 0154 : résolution d'une anomalie, écriture manuelle bornée par la base.
-- Mission AL (alignement-spec-01MAR4RK), lot WP07 ; FR-003 à FR-005, C-001, C-003 ; ADR-433 ;
-- SPEC §3.4, §5.3, §9.6, §12.1 ; sync_protocol §7.2, §7.3.
-- FICHIER A FAIRE RELIRE PAR UNE PERSONNE (argent, débit de portefeuille, fonctions SECURITY
-- DEFINER, immuabilité, RLS) : l'agent qui l'a écrit ne le relit pas (OP-N407).
-- 1. anomaly_resolution : en ajout seul ; une ligne par anomalie, demande, écriture, et par
--    opération de terminal.
-- 2. Données de l'anomalie (commerçant, point de vente, portefeuille) posées par la base.
-- 3. Calcul du montant et des lignes par la base, puis record_anomaly_resolution (seul chemin).
-- 4. Gardes : aucun ADJUSTMENT ni ANOMALY_RESOLUTION sans résolution (ou perte « Autre »), aucune
--    contre-passation d'une écriture manuelle ; la vente dont le manque est soldé est
--    contre-passée avec sa résolution, par la base.
-- 5. Faits d'une opération refusée (montant figé, lecture du bracelet), plafond par règlement.
-- Aucun GRANT ni nom de rôle (post-roles.sql, section 32).

-- 1. anomaly_resolution ---------------------------------------------------------------------------
CREATE TABLE anomaly_resolution (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id         uuid NOT NULL REFERENCES party(id),
  ledger_id           uuid NOT NULL REFERENCES ledger(id),
  anomaly_id          uuid NOT NULL REFERENCES anomaly(id),
  approval_request_id uuid NOT NULL REFERENCES approval_request(id),
  transaction_id      uuid,
  form                text NOT NULL CHECK (form IN ('SHORTFALL', 'LATE_SALE', 'INDEMNITY')),
  amount              bigint NOT NULL CHECK (amount > 0),
  debited_party       text NOT NULL CHECK (debited_party IN ('OPERATOR', 'ORGANIZER', 'MERCHANT')),
  wallet_debit        bigint NOT NULL DEFAULT 0 CHECK (wallet_debit >= 0),
  software_fault      boolean NOT NULL DEFAULT false,
  device_id           uuid REFERENCES device(id),
  seq                 bigint,
  shortfall_tx_id     uuid REFERENCES journal_transaction(id),
  created_by          uuid NOT NULL REFERENCES app_user(id),
  approved_by         uuid NOT NULL REFERENCES app_user(id),
  created_at          timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT anomaly_resolution_two_persons CHECK (created_by <> approved_by),
  -- Seul cas sans écriture : la perte reste au commerçant (§9.6). Les deux sens.
  CONSTRAINT anomaly_resolution_transaction_presence CHECK (
    (transaction_id IS NULL) = (form = 'INDEMNITY' AND debited_party = 'MERCHANT')),
  CONSTRAINT anomaly_resolution_merchant_only CHECK (
    debited_party <> 'MERCHANT' OR (form = 'INDEMNITY' AND NOT software_fault)),
  CONSTRAINT anomaly_resolution_wallet_late_sale_only CHECK (
    wallet_debit = 0 OR (form = 'LATE_SALE' AND wallet_debit <= amount)),
  CONSTRAINT anomaly_resolution_operation CHECK (
    CASE WHEN form = 'SHORTFALL' THEN shortfall_tx_id IS NOT NULL
         ELSE shortfall_tx_id IS NULL AND device_id IS NOT NULL AND seq IS NOT NULL END),
  CONSTRAINT anomaly_resolution_transaction_fk
    FOREIGN KEY (ledger_id, transaction_id) REFERENCES journal_transaction (ledger_id, id)
);
CREATE UNIQUE INDEX anomaly_resolution_anomaly_once ON anomaly_resolution (anomaly_id);
CREATE UNIQUE INDEX anomaly_resolution_request_once ON anomaly_resolution (approval_request_id);
CREATE UNIQUE INDEX anomaly_resolution_transaction_once ON anomaly_resolution (transaction_id);
-- Deux anomalies pour la même opération ou le même manque ne paient pas deux fois.
CREATE UNIQUE INDEX anomaly_resolution_operation_once ON anomaly_resolution (device_id, seq)
  WHERE form <> 'SHORTFALL';
CREATE UNIQUE INDEX anomaly_resolution_shortfall_once ON anomaly_resolution (shortfall_tx_id)
  WHERE form = 'SHORTFALL';
ALTER TABLE anomaly_resolution ENABLE ROW LEVEL SECURITY;
ALTER TABLE anomaly_resolution FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON anomaly_resolution
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

CREATE TRIGGER anomaly_resolution_immutable BEFORE UPDATE OR DELETE ON anomaly_resolution
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER anomaly_resolution_no_truncate BEFORE TRUNCATE ON anomaly_resolution
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();

-- 2. Données de l'anomalie ------------------------------------------------------------------------
-- A qui revient l'argent : lu en base depuis le terminal et le bracelet, jamais reçu de
-- l'appelant. `operation` et `occurred_at` (heure corrigée) viennent du traitement du lot.
CREATE FUNCTION anomaly_resolution_context() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  d record; v_wallet uuid; v_at timestamptz;
BEGIN
  IF NEW.detail IS NULL THEN RETURN NEW; END IF;
  NEW.detail := NEW.detail - 'merchant_id' - 'pos_id' - 'wallet_id';
  IF NEW.detail ->> 'operation' IS NULL OR NEW.device_id IS NULL THEN RETURN NEW; END IF;

  SELECT dv.provided_by, pos.id AS pos_id, mp.merchant_id INTO d
    FROM device dv
    LEFT JOIN point_of_sale pos ON pos.id = dv.pos_id AND pos.operator_id = dv.operator_id
    LEFT JOIN merchant_participation mp ON mp.id = pos.participation_id
     AND mp.event_id = (SELECT l.scope_id FROM ledger l
                         WHERE l.id = NEW.ledger_id AND l.scope_type = 'EVENT')
   WHERE dv.id = NEW.device_id AND dv.operator_id = NEW.operator_id;
  IF NOT FOUND THEN RETURN NEW; END IF;

  IF d.merchant_id IS NOT NULL THEN
    NEW.detail := NEW.detail
      || jsonb_build_object('merchant_id', d.merchant_id, 'pos_id', d.pos_id);
  END IF;
  -- Porteur de la perte d'une opération non conforme : celui qui a fourni le terminal (ADR-58).
  IF NEW.kind = 'NON_COMPLIANT_OPERATION' THEN
    NEW.loss_bearer := CASE d.provided_by WHEN 'ORGANIZER' THEN 'ORGANIZER'
                                          WHEN 'MERCHANT' THEN 'MERCHANT' ELSE 'OPERATOR' END;
  END IF;
  v_at := (NEW.detail ->> 'occurred_at')::timestamptz;
  IF NEW.media_id IS NOT NULL AND v_at IS NOT NULL THEN
    SELECT ma.wallet_id INTO v_wallet
      FROM media_assignment ma
      JOIN wallet w ON w.id = ma.wallet_id AND w.ledger_id = NEW.ledger_id
     WHERE ma.media_id = NEW.media_id AND ma.operator_id = NEW.operator_id
       -- Tolérance d'horloge de 120 s (§9.6) ; un rattachement exact passe devant.
       AND ma.assigned_at <= v_at + interval '120 seconds'
       AND (ma.released_at IS NULL OR ma.released_at > v_at)
     ORDER BY (ma.assigned_at <= v_at) DESC, ma.assigned_at DESC LIMIT 1;
    IF v_wallet IS NOT NULL THEN
      NEW.detail := NEW.detail || jsonb_build_object('wallet_id', v_wallet);
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION anomaly_resolution_context() FROM PUBLIC;
CREATE TRIGGER anomaly_resolution_context BEFORE INSERT ON anomaly
  FOR EACH ROW WHEN (NEW.kind IN ('LATE_OFFLINE_SYNC', 'NON_COMPLIANT_OPERATION'))
  EXECUTE FUNCTION anomaly_resolution_context();

-- Faits de l'opération refusée -------------------------------------------------------------------
-- Ecrits une fois, à la réception, avec la trace REJECTED du registre : montant figé, et lecture
-- du bracelet jugée par la base. Une opération reçue sans ces faits ne se règle pas.
-- « Ecrite à l'instant » se juge à la transaction qui a écrit la trace, jamais à l'horloge, qui
-- peut reculer : pg_current_xact_id() donne la transaction de tête, points de sauvegarde compris.
-- Les traces antérieures restent NULL, et le registre refuse toute mise à jour.
ALTER TABLE device_seq_registry ADD COLUMN recorded_xid xid8;
ALTER TABLE device_seq_registry ALTER COLUMN recorded_xid SET DEFAULT pg_current_xact_id();
CREATE TABLE offline_operation_fact (
  device_id    uuid NOT NULL,
  seq          bigint NOT NULL,
  operator_id  uuid NOT NULL REFERENCES party(id),
  amount       bigint NOT NULL CHECK (amount > 0),
  media_id     uuid REFERENCES media(id),
  tap_result   text,
  recorded_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (device_id, seq),
  FOREIGN KEY (device_id, seq) REFERENCES device_seq_registry (device_id, seq)
);
ALTER TABLE offline_operation_fact ENABLE ROW LEVEL SECURITY;
ALTER TABLE offline_operation_fact FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON offline_operation_fact
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);
CREATE TRIGGER offline_operation_fact_immutable BEFORE UPDATE OR DELETE ON offline_operation_fact
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER offline_operation_fact_no_truncate BEFORE TRUNCATE ON offline_operation_fact
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();

-- p_token_hash NULL : pas de lecture à juger (indemnisation). Sinon register_tap juge la lecture,
-- comme pour une vente écrite. Rend le bracelet reconnu.
CREATE FUNCTION record_offline_operation_fact(
  p_batch uuid, p_seq bigint, p_amount bigint, p_token_hash bytea DEFAULT NULL,
  p_uid bytea DEFAULT NULL, p_counter bigint DEFAULT NULL,
  p_occurred timestamptz DEFAULT NULL, p_signature bytea DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  b offline_batch%ROWTYPE; m media%ROWTYPE; v_result text;
BEGIN
  SELECT * INTO b FROM offline_batch WHERE id = p_batch;
  PERFORM assert_tenant(b.operator_id);
  -- Trace écrite par cette transaction : aucune opération ancienne ne reçoit un montant après coup.
  PERFORM 1 FROM device_seq_registry r
   WHERE r.device_id = b.device_id AND r.seq = p_seq AND r.batch_id = b.id
     AND r.channel = 'BATCH' AND r.outcome = 'REJECTED'
     AND r.recorded_xid = pg_current_xact_id()
     -- Jamais après le résultat écrit de l'opération (écrit après les faits).
     AND NOT EXISTS (SELECT 1 FROM offline_op_result o WHERE o.batch_id = b.id AND o.seq = p_seq);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Faits d''opération : aucune vente refusée à l''instant sous ce numéro'
      USING ERRCODE = 'CL001';
  END IF;
  IF p_token_hash IS NOT NULL THEN
    SELECT t.result INTO v_result FROM register_tap(b.operator_id, p_token_hash, p_uid, p_counter,
      p_occurred, b.device_id, 'OFFLINE', NULL, NULL, p_signature) t;
    SELECT * INTO m FROM media WHERE operator_id = b.operator_id AND token_hash = p_token_hash;
    IF NOT FOUND THEN
      SELECT m2.* INTO m FROM media_identity_history h JOIN media m2 ON m2.id = h.media_id
       WHERE h.operator_id = b.operator_id AND h.token_hash = p_token_hash LIMIT 1;
    END IF;
    -- register_tap répond sans comparer l'UID ni la signature pour un bracelet remplacé ou
    -- retiré : comparés ici.
    IF m.id IS NOT NULL AND v_result NOT IN ('CLONE_SUSPECTED', 'UID_MISMATCH',
                                             'SIGNATURE_MISMATCH') THEN
      IF m.nfc_uid IS NOT NULL AND m.nfc_uid IS DISTINCT FROM p_uid THEN
        v_result := 'UID_MISMATCH';
      ELSIF p_signature IS NOT NULL AND m.originality_sig_sha256 IS NOT NULL
            AND sha256(p_signature) <> m.originality_sig_sha256 THEN
        v_result := 'SIGNATURE_MISMATCH';
      END IF;
    END IF;
  END IF;
  INSERT INTO offline_operation_fact (device_id, seq, operator_id, amount, media_id, tap_result)
  VALUES (b.device_id, p_seq, b.operator_id, p_amount, m.id, v_result);
  RETURN m.id;
END $$;
REVOKE ALL ON FUNCTION record_offline_operation_fact(
  uuid, bigint, bigint, bytea, bytea, bigint, timestamptz, bytea) FROM PUBLIC;

-- Bracelet (ou son lot) bloqué avant la vente, à la tolérance d'horloge de 120 s près, lu dans
-- l'historique : un bracelet débloqué depuis reste bloqué à l'heure de la vente. Interne.
CREATE FUNCTION media_blocked_before_sale(p_media uuid, p_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH h AS (
    SELECT 'M' AS src, at, to_status IN ('SUSPENDED', 'BLACKLISTED', 'REPLACED', 'RELEASED',
                                         'RETIRED', 'DESTROYED') AS b
      FROM media_status_history WHERE media_id = p_media
    UNION ALL
    SELECT 'L', s.at, s.to_status IN ('SUSPENDED', 'CLOSED')
      FROM media_batch_status_history s JOIN media m ON m.batch_id = s.batch_id
     WHERE m.id = p_media)
  SELECT EXISTS (
    SELECT 1 FROM h k
     WHERE k.b AND k.at + interval '120 seconds' <= p_at
       AND NOT EXISTS (SELECT 1 FROM h u
                        WHERE u.src = k.src AND NOT u.b AND u.at > k.at AND u.at <= p_at))
$$;
REVOKE ALL ON FUNCTION media_blocked_before_sale(uuid, timestamptz) FROM PUBLIC;

-- Plafond par règlement d'une vente tardive ou d'une indemnisation, par devise (ADR-433). Réglé
-- par set_edge_setting (outil tools/edge-admin), audit compris ; devise sans plafond : refus.
ALTER TABLE edge_platform_setting DROP CONSTRAINT edge_platform_setting_key_check;
ALTER TABLE edge_platform_setting ADD CONSTRAINT edge_platform_setting_key_check CHECK (
  key ~ '^(replay_max_per_sale|replay_max_per_terminal_hour|replay_max_per_cash_topup)(\.[A-Z]{3})?$'
  OR key ~ '^anomaly_settlement_max\.[A-Z]{3}$'
  OR key IN ('pack_delay_seconds', 'desk_debt_writeoff_delay_days'));
SELECT set_config('app.edge_setting_write', 'on', true);
INSERT INTO edge_platform_setting (key, value, updated_by_label)
VALUES ('anomaly_settlement_max.XOF', 50000, 'porteur 2026-12-27 (ADR-433)');
SELECT set_config('app.edge_setting_write', 'off', true);

-- set_edge_setting : dernière définition (0107) reprise à l'identique, seule la liste des clés s'élargit.
CREATE OR REPLACE FUNCTION public.set_edge_setting(p_key text, p_value bigint, p_label text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_before bigint;
BEGIN
  IF p_label IS NULL OR length(btrim(p_label)) = 0 THEN
    RAISE EXCEPTION 'Réglage : libellé de l''auteur obligatoire' USING ERRCODE = 'CL001';
  END IF;
  IF p_value IS NULL OR p_value <= 0 THEN
    RAISE EXCEPTION 'Réglage : valeur strictement positive obligatoire' USING ERRCODE = 'CL001';
  END IF;
  IF p_key IS NULL OR NOT (p_key ~ '^(replay_max_per_sale|replay_max_per_terminal_hour|replay_max_per_cash_topup)(\.[A-Z]{3})?$'
                           OR p_key ~ '^anomaly_settlement_max\.[A-Z]{3}$'
                           OR p_key IN ('pack_delay_seconds', 'desk_debt_writeoff_delay_days')) THEN
    RAISE EXCEPTION 'Réglage : clé inconnue' USING ERRCODE = 'CL001';
  END IF;
  SELECT s.value INTO v_before FROM edge_platform_setting s WHERE s.key = p_key;
  PERFORM set_config('app.edge_setting_write', 'on', true);
  INSERT INTO edge_platform_setting (key, value, updated_by_label)
  VALUES (p_key, p_value, btrim(p_label))
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = clock_timestamp(),
                                  updated_by_label = EXCLUDED.updated_by_label;
  PERFORM set_config('app.edge_setting_write', 'off', true);
  INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id, before, after, origin)
  VALUES (NULL, NULL, session_user::text, 'EDGE_SETTING_CHANGED', 'EDGE_PLATFORM_SETTING', p_key,
          CASE WHEN v_before IS NULL THEN NULL ELSE jsonb_build_object('value', v_before) END,
          jsonb_build_object('value', p_value, 'label', btrim(p_label)), 'edge-admin');
END $function$;

-- 3. Calcul ---------------------------------------------------------------------------------------
-- Seul endroit où se décident le montant, la partie débitée et les lignes. Interne : aucun rôle ne
-- l'exécute. p_exclude_tx : écriture de la résolution déjà passée, retirée des soldes relus.
-- p_lock : verrouille les soldes touchés (ordre de post_transaction), avant de les lire.
CREATE FUNCTION anomaly_resolution_compute(p_anomaly uuid, p_software_fault boolean,
                                           p_exclude_tx uuid, p_lock boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  a anomaly%ROWTYPE; lg ledger%ROWTYPE; ev event%ROWTYPE; ct contract%ROWTYPE;
  dv device%ROWTYPE; reg device_seq_registry%ROWTYPE; fr fee_rule%ROWTYPE;
  fact offline_operation_fact%ROWTYPE; v_no_debit boolean; v_cap bigint; v_wallet_status text;
  v_form text; v_type text; v_party text; v_key text; v_at timestamptz; v_real bigint;
  v_wallet uuid; v_pos uuid; v_part uuid; v_merchant uuid; v_owner uuid;
  v_acc_merchant uuid; v_acc_loss uuid; v_acc_promo uuid; v_acc_paid uuid; v_acc_suspense uuid;
  v_acc_com uuid; v_acc_tax uuid;
  v_promo bigint := 0; v_paid bigint := 0; v_covered bigint := 0; v_from_promo bigint := 0;
  v_fee bigint := 0; v_tax bigint := 0; v_bps int := 0; v_taxes jsonb; v_vat jsonb; v_n int;
  v_rule uuid; v_lines jsonb := '[]'::jsonb;
BEGIN
  PERFORM assert_tenant(v_operator);
  SELECT * INTO a FROM anomaly WHERE id = p_anomaly AND operator_id = v_operator;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Anomalie introuvable' USING ERRCODE = 'CL066';
  END IF;
  IF a.status <> 'OPEN' THEN
    RAISE EXCEPTION 'Anomalie déjà traitée' USING ERRCODE = 'CL068';
  END IF;
  CASE a.kind
    WHEN 'OFFLINE_SHORTFALL' THEN v_form := 'SHORTFALL'; v_type := 'ANOMALY_RESOLUTION';
    WHEN 'LATE_OFFLINE_SYNC' THEN v_form := 'LATE_SALE'; v_type := 'ADJUSTMENT';
    WHEN 'NON_COMPLIANT_OPERATION' THEN v_form := 'INDEMNITY'; v_type := 'ADJUSTMENT';
    ELSE RAISE EXCEPTION 'Résolution : type d''anomalie non résolvable (%)', a.kind
           USING ERRCODE = 'CL001';
  END CASE;

  SELECT * INTO lg FROM ledger WHERE id = a.ledger_id AND scope_type = 'EVENT';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Résolution : grand livre d''événement absent' USING ERRCODE = 'CL001';
  END IF;
  IF lg.status = 'LOCKED' THEN
    RAISE EXCEPTION 'Grand livre verrouillé' USING ERRCODE = 'CL003';
  END IF;
  SELECT * INTO ev FROM event WHERE id = lg.scope_id AND operator_id = v_operator;
  -- Statuts de l'événement admis par SPEC §12.1 pour le type d'écriture.
  IF NOT (ev.status::text IN ('LIVE', 'RECONCILING')
          OR (ev.status::text = 'SETTLING' AND v_type = 'ADJUSTMENT')) THEN
    RAISE EXCEPTION 'Résolution : % non admis, événement %', v_type, ev.status
      USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO ct FROM contract
   WHERE id = ev.contract_id AND operator_id = v_operator AND kind = 'OPERATOR_ORGANIZER';
  IF NOT FOUND OR ct.offline_loss_bearer IS NULL THEN
    RAISE EXCEPTION 'Résolution : contrat de l''événement absent' USING ERRCODE = 'CL001';
  END IF;

  IF v_form = 'SHORTFALL' THEN
    -- Reste dû réel : la part de la vente au compte d'attente, annulations déduites.
    SELECT coalesce(sum(p.amount), 0) INTO v_real
      FROM journal_transaction t
      JOIN posting p ON p.transaction_id = t.id
      JOIN account s ON s.id = p.account_id AND s.purpose = 'SUSPENSE'
     WHERE t.ledger_id = lg.id
       AND (t.id = a.transaction_id OR t.reverses_id = a.transaction_id);
    PERFORM 1 FROM journal_transaction t
     WHERE t.id = a.transaction_id AND t.ledger_id = lg.id AND t.type = 'PURCHASE';
    IF NOT FOUND OR a.amount <= 0 OR v_real <> a.amount THEN
      RAISE EXCEPTION 'Résolution : montant différent du reste dû en attente'
        USING ERRCODE = 'CL001';
    END IF;
    v_party := ct.offline_loss_bearer;
  ELSE
    IF a.detail ->> 'operation' IS DISTINCT FROM 'PURCHASE' THEN
      RAISE EXCEPTION 'Résolution : seule une vente peut être écrite ou indemnisée'
        USING ERRCODE = 'CL001';
    END IF;
    v_at := (a.detail ->> 'occurred_at')::timestamptz;
    v_pos := (a.detail ->> 'pos_id')::uuid;
    v_merchant := (a.detail ->> 'merchant_id')::uuid;
    IF v_at IS NULL OR v_pos IS NULL OR v_merchant IS NULL OR a.amount <= 0
       OR a.detail ->> 'currency' IS DISTINCT FROM lg.currency::text THEN
      RAISE EXCEPTION 'Résolution : données de la vente absentes de l''anomalie'
        USING ERRCODE = 'CL001';
    END IF;
    SELECT * INTO dv FROM device WHERE id = a.device_id AND operator_id = v_operator;
    SELECT * INTO reg FROM device_seq_registry WHERE device_id = a.device_id AND seq = a.seq;
    IF reg.device_id IS NULL OR reg.outcome <> 'REJECTED'
       OR (v_form = 'LATE_SALE') IS DISTINCT FROM (reg.reason = 'SYNC_DEADLINE_PASSED') THEN
      RAISE EXCEPTION 'Résolution : aucune vente refusée de ce terminal sous ce numéro'
        USING ERRCODE = 'CL001';
    END IF;
    -- Seule l'anomalie désignée par le résultat écrit de l'opération se règle, pour le montant
    -- figé à sa réception.
    SELECT * INTO fact FROM offline_operation_fact
     WHERE device_id = a.device_id AND seq = a.seq AND operator_id = v_operator;
    IF NOT FOUND OR fact.amount <> a.amount THEN
      RAISE EXCEPTION 'Résolution : montant différent de celui figé à la réception'
        USING ERRCODE = 'CL001';
    END IF;
    PERFORM 1 FROM offline_op_result o
     WHERE o.batch_id = reg.batch_id AND o.seq = a.seq
       AND o.result ->> 'anomaly_id' = a.id::text;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Résolution : anomalie différente de celle de l''opération'
        USING ERRCODE = 'CL001';
    END IF;
    v_key := dv.serial || ':' || CASE WHEN length(a.seq::text) < 4
                                      THEN lpad(a.seq::text, 4, '0') ELSE a.seq::text END;
    IF a.detail ->> 'written_tx_id' IS NOT NULL OR a.transaction_id IS NOT NULL
       OR EXISTS (SELECT 1 FROM journal_transaction t
                   WHERE t.ledger_id = lg.id AND t.idempotency_key = v_key) THEN
      RAISE EXCEPTION 'Résolution : vente déjà écrite' USING ERRCODE = 'CL001';
    END IF;
    -- Une annulation de cette vente a été reçue et refusée : la SPEC ne dit pas comment l'écrire.
    IF EXISTS (SELECT 1 FROM anomaly r
                WHERE r.device_id = a.device_id AND r.operator_id = v_operator
                  AND r.detail ->> 'operation' = 'REVERSAL'
                  AND r.detail ->> 'reverses_seq' = a.seq::text) THEN
      RAISE EXCEPTION 'Résolution : vente annulée par le terminal' USING ERRCODE = 'CL001';
    END IF;
    SELECT mp.id INTO v_part
      FROM point_of_sale pos
      JOIN merchant_participation mp ON mp.id = pos.participation_id
     WHERE pos.id = v_pos AND pos.operator_id = v_operator AND mp.event_id = ev.id
       AND mp.merchant_id = v_merchant;
    SELECT id INTO v_acc_merchant FROM account
     WHERE ledger_id = lg.id AND purpose = 'MERCHANT' AND participation_id = v_part;
    IF v_part IS NULL OR v_acc_merchant IS NULL THEN
      RAISE EXCEPTION 'Résolution : commerçant de la vente introuvable' USING ERRCODE = 'CL001';
    END IF;

    IF v_form = 'INDEMNITY' THEN
      v_party := a.loss_bearer;
      IF v_party IS NULL THEN
        RAISE EXCEPTION 'Résolution : porteur de la perte absent' USING ERRCODE = 'CL001';
      END IF;
      -- Défaut du logiciel établi par l'enquête : la perte passe du commerçant au prestataire.
      IF v_party = 'MERCHANT' AND coalesce(p_software_fault, false) THEN
        v_party := 'OPERATOR';
      END IF;
    ELSE
      v_party := ct.offline_loss_bearer;
    END IF;
  END IF;

  IF v_form = 'LATE_SALE' OR (v_form = 'INDEMNITY' AND v_party <> 'MERCHANT') THEN
    SELECT s.value INTO v_cap FROM edge_platform_setting s
     WHERE s.key = 'anomaly_settlement_max.' || lg.currency::text;
    IF v_cap IS NULL OR a.amount > v_cap THEN
      -- Nom lu par l'API (WP08) pour un refus clair, sans code nouveau ni lecture du réglage.
      RAISE EXCEPTION 'Résolution : montant au-dessus du plafond par règlement, ou sans plafond'
        USING ERRCODE = 'CL001', CONSTRAINT = 'anomaly_settlement_cap';
    END IF;
  END IF;

  IF v_party <> 'MERCHANT' THEN
    v_owner := CASE v_party WHEN 'OPERATOR' THEN ev.operator_id ELSE ev.organizer_id END;
    SELECT id INTO v_acc_loss FROM account
     WHERE ledger_id = lg.id AND owner_party_id = v_owner
       AND purpose = CASE v_party WHEN 'OPERATOR' THEN 'OPE_PERTES' ELSE 'ORG_PERTES' END;
    IF v_acc_loss IS NULL THEN
      RAISE EXCEPTION 'Résolution : compte de pertes absent' USING ERRCODE = 'CL001';
    END IF;
  END IF;

  IF v_form = 'SHORTFALL' THEN
    SELECT id INTO v_acc_suspense FROM account WHERE ledger_id = lg.id AND purpose = 'SUSPENSE';
    v_lines := jsonb_build_array(
      jsonb_build_object('account_id', v_acc_loss, 'amount', a.amount::text),
      jsonb_build_object('account_id', v_acc_suspense, 'amount', (-a.amount)::text));
  ELSIF v_form = 'INDEMNITY' THEN
    IF v_party <> 'MERCHANT' THEN
      v_lines := jsonb_build_array(
        jsonb_build_object('account_id', v_acc_loss, 'amount', a.amount::text),
        jsonb_build_object('account_id', v_acc_merchant, 'amount', (-a.amount)::text));
    END IF;
  ELSE
    v_wallet := (a.detail ->> 'wallet_id')::uuid;
    SELECT w.status INTO v_wallet_status FROM wallet w
     WHERE w.id = v_wallet AND w.operator_id = v_operator AND w.ledger_id = lg.id;
    -- Bracelet inconnu, non activé ou d'un autre événement : terminal non conforme (§9.6).
    IF v_wallet_status IS NULL OR a.media_id IS DISTINCT FROM fact.media_id
       OR coalesce(fact.tap_result, 'UNKNOWN') IN ('UNKNOWN', 'NOT_ACTIVATED', 'WRONG_EVENT') THEN
      RAISE EXCEPTION 'Résolution : lecture du bracelet ou portefeuille absent'
        USING ERRCODE = 'CL001';
    END IF;
    -- Tableau du §9.6 : rien n'est prélevé, tout va au porteur de la perte.
    v_no_debit := v_wallet_status <> 'ACTIVE'
      OR fact.tap_result IN ('CLONE_SUSPECTED', 'UID_MISMATCH', 'SIGNATURE_MISMATCH')
      OR media_blocked_before_sale(a.media_id, v_at);
    SELECT id INTO v_acc_promo FROM account
     WHERE ledger_id = lg.id AND wallet_id = v_wallet AND purpose = 'WALLET_PROMO';
    SELECT id INTO v_acc_paid FROM account
     WHERE ledger_id = lg.id AND wallet_id = v_wallet AND purpose = 'WALLET_PAID';

    -- Commission d'une vente (§5.3, §5.5, ADR-49) : règle et taxe à la date de la vente. Deux
    -- règles en vigueur : même choix que la vente ordinaire (sql-config-resolver.ts, la version
    -- la plus basse).
    SELECT f.* INTO fr FROM fee_rule f
     WHERE f.scope_type = 'PARTICIPATION' AND f.scope_id = v_part
       AND f.beneficiary_purpose = 'ORG_COM' AND f.basis = 'SALE_AMOUNT'
       AND f.valid_from <= v_at AND (f.valid_to IS NULL OR f.valid_to > v_at)
     ORDER BY f.version, f.valid_from, f.id LIMIT 1;
    IF FOUND THEN
      v_rule := fr.id;
      v_fee := round(a.amount::numeric * fr.rate_bps / 10000)::bigint 
        + coalesce(fr.fixed_amount, 0);
      IF fr.min_amount IS NOT NULL AND v_fee < fr.min_amount THEN v_fee := fr.min_amount; END IF;
      IF fr.max_amount IS NOT NULL AND v_fee > fr.max_amount THEN v_fee := fr.max_amount; END IF;
    END IF;
    IF v_fee > 0 THEN
      SELECT jp.rules -> 'taxes' INTO v_taxes FROM jurisdiction_profile jp
       WHERE jp.id = ev.jurisdiction_id;
      IF v_taxes IS NOT NULL AND jsonb_typeof(v_taxes) = 'object' THEN
        SELECT count(*) INTO v_n FROM jsonb_object_keys(v_taxes);
        IF v_n = 1 THEN SELECT e.value INTO v_vat FROM jsonb_each(v_taxes) e;
        ELSIF v_n > 1 THEN
          v_vat := v_taxes -> 'VAT';
          IF v_vat IS NULL THEN
            RAISE EXCEPTION 'Résolution : taxe du profil ambiguë' USING ERRCODE = 'CL001';
          END IF;
        END IF;
      END IF;
      IF v_vat IS NOT NULL THEN
        IF coalesce(v_vat ->> 'rate_bps', '') !~ '^[0-9]{1,5}$' THEN
          RAISE EXCEPTION 'Résolution : taux de taxe invalide' USING ERRCODE = 'CL001';
        END IF;
        v_bps := (v_vat ->> 'rate_bps')::int;
      END IF;
      v_tax := round(v_fee::numeric * v_bps / (10000 + v_bps))::bigint;
      SELECT id INTO v_acc_com FROM account
       WHERE ledger_id = lg.id AND purpose = 'ORG_COM' AND owner_party_id = ev.organizer_id;
      SELECT id INTO v_acc_tax FROM account
       WHERE ledger_id = lg.id AND purpose = 'ORG_TAX' AND owner_party_id = ev.organizer_id;
    END IF;

    -- Verrous dans l'ordre de post_transaction : autorité de débit (partagée), puis soldes par
    -- account_id, relus ensuite. La part du porteur de la perte dépend du solde : son compte est
    -- verrouillé même si elle est nulle.
    IF p_lock THEN
      PERFORM pg_advisory_xact_lock_shared(hashtextextended('debit-authority:' || lg.id, 0));
      INSERT INTO account_balance (account_id, operator_id)
        SELECT x.id, v_operator FROM account x
         WHERE x.id IN (v_acc_promo, v_acc_paid, v_acc_loss, v_acc_merchant, v_acc_com, v_acc_tax)
           AND NOT x.hot
      ON CONFLICT (account_id) DO NOTHING;
      PERFORM 1 FROM account_balance
        WHERE account_id IN (v_acc_promo, v_acc_paid, v_acc_loss, v_acc_merchant, v_acc_com,
                             v_acc_tax)
        ORDER BY account_id FOR UPDATE;
    END IF;
    -- Convention de signe : un portefeuille crédité a un solde négatif. L'écriture de la
    -- résolution, si elle est déjà passée, est retirée.
    SELECT greatest(0, -(coalesce(ab.balance, 0)
             - coalesce((SELECT sum(p.amount) FROM posting p
                          WHERE p.transaction_id = p_exclude_tx
                            AND p.account_id = v_acc_promo), 0)))
      INTO v_promo FROM account_balance ab WHERE ab.account_id = v_acc_promo;
    SELECT greatest(0, -(coalesce(ab.balance, 0)
             - coalesce((SELECT sum(p.amount) FROM posting p
                          WHERE p.transaction_id = p_exclude_tx AND p.account_id = v_acc_paid), 0)))
      INTO v_paid FROM account_balance ab WHERE ab.account_id = v_acc_paid;
    v_promo := coalesce(v_promo, 0);
    v_paid := coalesce(v_paid, 0);
    v_covered := CASE WHEN v_no_debit THEN 0 ELSE least(a.amount, v_promo + v_paid) END;
    v_from_promo := CASE WHEN edge_spend_promo_first(lg.id, v_at) THEN least(v_covered, v_promo)
                         ELSE greatest(0, v_covered - v_paid) END;

    SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
             'account_id', l.account_id, 'amount', l.amount::text, 'fee_rule_id', l.rule))
             ORDER BY l.n), '[]'::jsonb) INTO v_lines
      FROM (VALUES
        (1, v_acc_promo, v_from_promo, NULL::uuid),
        (2, v_acc_paid, v_covered - v_from_promo, NULL),
        (3, v_acc_loss, a.amount - v_covered, NULL),
        (4, v_acc_merchant, -a.amount, NULL),
        (5, v_acc_merchant, v_fee, v_rule),
        (6, v_acc_com, -(v_fee - v_tax), v_rule),
        (7, v_acc_tax, -v_tax, v_rule)) AS l(n, account_id, amount, rule)
     WHERE l.amount <> 0;
  END IF;

  -- Désignation de chaque compte (le moteur résout ses comptes par fonction et titulaire).
  SELECT coalesce(jsonb_agg(l.value || jsonb_strip_nulls(jsonb_build_object(
           'purpose', x.purpose, 'owner_party_id', x.owner_party_id, 'wallet_id', x.wallet_id,
           'participation_id', x.participation_id)) ORDER BY l.ordinality), '[]'::jsonb)
    INTO v_lines
    FROM jsonb_array_elements(v_lines) WITH ORDINALITY AS l
    JOIN account x ON x.id = (l.value ->> 'account_id')::uuid;

  RETURN jsonb_build_object(
    'form', v_form, 'type', v_type, 'action', v_type, 'debited_party', v_party,
    'amount', a.amount::text, 'wallet_debit', v_covered::text,
    'ledger_id', lg.id, 'event_id', ev.id, 'currency', lg.currency,
    'idempotency_key', 'anomaly-resolution:' || a.id,
    'occurred_at', CASE WHEN v_form = 'LATE_SALE' THEN a.detail ->> 'occurred_at' END,
    'lines', v_lines);
END $$;
REVOKE ALL ON FUNCTION anomaly_resolution_compute(uuid, boolean, uuid, boolean) FROM PUBLIC;

-- Ordre des verrous d'une vente : terminal, puis bracelet, puis les soldes. Sans lui, la clé
-- étrangère de anomaly_resolution prendrait le terminal après les soldes (interblocage). Interne.
CREATE FUNCTION anomaly_resolution_lock(p_anomaly uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_device uuid; v_media uuid;
BEGIN
  SELECT a.device_id, coalesce(a.media_id, t.media_id) INTO v_device, v_media
    FROM anomaly a LEFT JOIN journal_transaction t ON t.id = a.transaction_id
   WHERE a.id = p_anomaly
     AND a.operator_id = nullif(current_setting('app.operator_id', true), '')::uuid;
  PERFORM 1 FROM device WHERE id = v_device FOR SHARE;
  PERFORM 1 FROM media WHERE id = v_media FOR SHARE;
END $$;
REVOKE ALL ON FUNCTION anomaly_resolution_lock(uuid) FROM PUBLIC;

-- Ce que la résolution écrirait, pour l'API : montant, partie débitée, lignes. p_lock = vrai dans
-- la transaction qui va écrire : les soldes restent verrouillés jusqu'à sa fin. N'écrit aucun
-- solde.
CREATE FUNCTION anomaly_resolution_plan(p_anomaly uuid, p_software_fault boolean DEFAULT false,
                                        p_lock boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM assert_tenant(nullif(current_setting('app.operator_id', true), '')::uuid);
  IF p_lock THEN PERFORM anomaly_resolution_lock(p_anomaly); END IF;
  RETURN anomaly_resolution_compute(p_anomaly, p_software_fault, NULL, p_lock);
END $$;
REVOKE ALL ON FUNCTION anomaly_resolution_plan(uuid, boolean, boolean) FROM PUBLIC;

-- Seul chemin qui ferme une anomalie par une écriture. Auteur, valideur, motif et défaut du
-- logiciel sont lus dans la demande approuvée. La base croit les identités que l'API y a posées.
-- Ordre des verrous : soldes (post_transaction, ou le plan), puis l'anomalie, comme une
-- annulation ; la chaîne d'audit vient après, dans l'API.
CREATE FUNCTION record_anomaly_resolution(p_anomaly uuid, p_approval_request uuid,
                                          p_transaction uuid DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  a anomaly%ROWTYPE; ar approval_request%ROWTYPE;
  v_plan jsonb; v_fault boolean; v_reason text; v_expected text[]; v_written text[]; v_id uuid;
BEGIN
  PERFORM assert_tenant(v_operator);
  PERFORM anomaly_resolution_lock(p_anomaly);
  SELECT * INTO a FROM anomaly WHERE id = p_anomaly AND operator_id = v_operator FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Anomalie introuvable' USING ERRCODE = 'CL066';
  END IF;
  IF a.status <> 'OPEN' THEN
    RAISE EXCEPTION 'Anomalie déjà traitée' USING ERRCODE = 'CL068';
  END IF;

  SELECT * INTO ar FROM approval_request
   WHERE id = p_approval_request AND operator_id = v_operator FOR UPDATE;
  v_reason := btrim(ar.payload ->> 'reason');
  IF ar.id IS NULL OR ar.status <> 'APPROVED' OR ar.target_id IS DISTINCT FROM a.id
     OR ar.action <> (CASE WHEN a.kind = 'OFFLINE_SHORTFALL' THEN 'ANOMALY_RESOLUTION'
                           ELSE 'ADJUSTMENT' END)
     OR ar.decided_by IS NULL OR ar.decided_by = ar.requested_by
     OR jsonb_typeof(ar.payload -> 'reason') IS DISTINCT FROM 'string'
     OR v_reason IS NULL OR char_length(v_reason) NOT BETWEEN 1 AND 500
     OR coalesce(jsonb_typeof(ar.payload -> 'software_fault'), 'boolean') <> 'boolean' THEN
    RAISE EXCEPTION 'Résolution : la demande ne correspond pas' USING ERRCODE = 'CL023';
  END IF;
  IF (SELECT count(DISTINCT u.id) FROM app_user u
        JOIN role_assignment ra ON ra.user_id = u.id
       WHERE u.id IN (ar.requested_by, ar.decided_by) AND u.status = 'ACTIVE'
         AND u.operator_id = v_operator AND ra.operator_id = v_operator
         AND ra.role = 'OPERATOR_ADMIN' AND ra.revoked_at IS NULL) <> 2 THEN
    RAISE EXCEPTION 'Résolution : deux administrateurs du prestataire exigés'
      USING ERRCODE = 'CL023';
  END IF;

  v_fault := coalesce((ar.payload ->> 'software_fault')::boolean, false);
  v_plan := anomaly_resolution_compute(a.id, v_fault, p_transaction, true);

  IF jsonb_array_length(v_plan -> 'lines') = 0 THEN
    IF p_transaction IS NOT NULL THEN
      RAISE EXCEPTION 'Résolution : perte au commerçant, aucune écriture' USING ERRCODE = 'CL001';
    END IF;
  ELSE
    PERFORM 1 FROM journal_transaction t
     WHERE t.id = p_transaction AND t.ledger_id = a.ledger_id AND t.type = v_plan ->> 'type'
       AND t.source = 'BACKOFFICE' AND t.idempotency_key = v_plan ->> 'idempotency_key'
       AND t.event_id = (v_plan ->> 'event_id')::uuid AND t.reverses_id IS NULL
       AND t.created_by = ar.requested_by AND t.approved_by = ar.decided_by
       AND t.metadata ->> 'anomaly_id' = a.id::text
       AND t.metadata ->> 'approval_request_id' = ar.id::text;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Résolution : l''écriture ne correspond pas' USING ERRCODE = 'CL001';
    END IF;
    -- Lignes exactement celles du calcul : comptes, montants, règle de frais.
    SELECT array_agg(k ORDER BY k) INTO v_expected FROM (
      SELECT concat_ws('|', l ->> 'account_id', l ->> 'amount', l ->> 'fee_rule_id') AS k
        FROM jsonb_array_elements(v_plan -> 'lines') l) x;
    SELECT array_agg(k ORDER BY k) INTO v_written FROM (
      SELECT concat_ws('|', p.account_id, p.amount, p.fee_rule_id) AS k
        FROM posting p WHERE p.transaction_id = p_transaction) x;
    IF v_written IS DISTINCT FROM v_expected THEN
      RAISE EXCEPTION 'Résolution : lignes différentes du montant ou des comptes de l''anomalie'
        USING ERRCODE = 'CL001';
    END IF;
  END IF;

  BEGIN
    INSERT INTO anomaly_resolution (operator_id, ledger_id, anomaly_id, approval_request_id,
      transaction_id, form, amount, debited_party, wallet_debit, software_fault, device_id, seq,
      shortfall_tx_id, created_by, approved_by)
    VALUES (v_operator, a.ledger_id, a.id, ar.id, p_transaction, v_plan ->> 'form', a.amount,
      v_plan ->> 'debited_party', (v_plan ->> 'wallet_debit')::bigint,
      v_fault AND v_plan ->> 'form' = 'INDEMNITY', a.device_id, a.seq,
      CASE WHEN v_plan ->> 'form' = 'SHORTFALL' THEN a.transaction_id END,
      ar.requested_by, ar.decided_by)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Résolution : anomalie, demande ou opération déjà résolue'
      USING ERRCODE = 'CL068';
  END;
  UPDATE anomaly SET status = 'RESOLVED', resolution_tx_id = p_transaction WHERE id = a.id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION record_anomaly_resolution(uuid, uuid, uuid) FROM PUBLIC;

-- Annulation entre-temps : un manque déjà soldé par décision ne se réécrit plus. Dernière
-- définition 0047, reprise à l'identique (lignes longues comprises) ; seul le test sur
-- anomaly_resolution est ajouté.
CREATE OR REPLACE FUNCTION public.reduce_offline_shortfall(p_original_tx uuid, p_amount bigint, p_reversal_tx uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_op uuid;
  a anomaly%ROWTYPE;
BEGIN
  SELECT operator_id INTO v_op FROM journal_transaction WHERE id = p_original_tx;
  PERFORM assert_tenant(v_op);
  IF p_reversal_tx IS NULL
     OR NOT EXISTS (SELECT 1 FROM journal_transaction WHERE id = p_reversal_tx AND operator_id = v_op) THEN
    RAISE EXCEPTION 'Réduction du manque : annulation absente ou d''un autre prestataire' USING ERRCODE = 'CL001';
  END IF;

  SELECT * INTO a FROM anomaly
   WHERE operator_id = v_op AND kind = 'OFFLINE_SHORTFALL' AND transaction_id = p_original_tx
   ORDER BY (status = 'OPEN') DESC, created_at, id LIMIT 1
   FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM anomaly_resolution r WHERE r.anomaly_id = a.id) THEN RETURN; END IF;

  -- Rejeu de la même annulation : aucun second effet
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(a.detail -> 'reductions', '[]'::jsonb)) e
              WHERE e ->> 'reversal_tx' = p_reversal_tx::text) THEN
    RETURN;
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > a.amount THEN
    RAISE EXCEPTION 'Réduction du manque : montant % hors 1..% (reste du manque)', p_amount, a.amount
      USING ERRCODE = 'CL001';
  END IF;

  UPDATE anomaly SET
    amount = a.amount - p_amount,
    status = CASE WHEN a.amount - p_amount = 0 THEN 'RESOLVED' ELSE a.status END,
    resolution_tx_id = CASE WHEN a.amount - p_amount = 0 THEN p_reversal_tx ELSE a.resolution_tx_id END,
    detail = jsonb_set(coalesce(a.detail, '{}'::jsonb), '{reductions}',
               coalesce(a.detail -> 'reductions', '[]'::jsonb)
               || jsonb_build_array(jsonb_build_object('reversal_tx', p_reversal_tx, 'amount', p_amount,
                                                       'at', clock_timestamp())))
   WHERE id = a.id;
END $function$;

-- 4. Gardes de l'écriture manuelle ----------------------------------------------------------------
-- Au COMMIT au plus tard : l'écriture et sa résolution naissent dans la même transaction.
CREATE FUNCTION manual_transaction_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM anomaly_resolution r WHERE r.transaction_id = NEW.id)
     OR (NEW.type = 'ADJUSTMENT'
         AND EXISTS (SELECT 1 FROM other_payment o
                      WHERE o.loss_tx_id = NEW.id AND o.operator_id = NEW.operator_id)) THEN
    RETURN NULL;
  END IF;
  RAISE EXCEPTION 'Écriture manuelle sans résolution d''anomalie ni perte confirmée'
    USING ERRCODE = 'CL001';
END $$;
REVOKE ALL ON FUNCTION manual_transaction_guard() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER manual_transaction_guard AFTER INSERT ON journal_transaction
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  WHEN (NEW.type IN ('ADJUSTMENT', 'ANOMALY_RESOLUTION'))
  EXECUTE FUNCTION manual_transaction_guard();

-- Contre-passations. Une écriture manuelle ne se contre-passe pas, sauf la résolution d'un manque
-- avec la vente qu'elle a soldée : la base écrit elle-même l'inverse de la résolution, dans la
-- même transaction, quelle que soit la voie de l'annulation, et exige deux miroirs exacts.
CREATE FUNCTION manual_transaction_reversal_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_type text;
BEGIN
  SELECT type INTO v_type FROM journal_transaction WHERE id = NEW.reverses_id;
  IF v_type = 'ADJUSTMENT' OR (v_type = 'ANOMALY_RESOLUTION' AND NOT EXISTS (
       SELECT 1 FROM anomaly_resolution r
         JOIN journal_transaction s ON s.reverses_id = r.shortfall_tx_id
        WHERE r.transaction_id = NEW.reverses_id)) THEN
    RAISE EXCEPTION 'Une écriture manuelle ne se contre-passe pas' USING ERRCODE = 'CL001';
  END IF;
  -- Vente avec un manque : soldes de l'union (vente, comptes de pertes) pris d'avance dans l'ordre
  -- d'account_id ; une résolution ne peut plus se valider entre cette écriture et son COMMIT.
  IF v_type = 'PURCHASE' AND EXISTS (SELECT 1 FROM anomaly a
                                      WHERE a.kind = 'OFFLINE_SHORTFALL'
                                        AND a.transaction_id = NEW.reverses_id) THEN
    -- Ordre d'une vente : terminal, bracelet, soldes. Les clés étrangères de l'insertion
    -- demanderaient les deux premiers après les soldes : interblocage avec une vente en cours.
    PERFORM 1 FROM device WHERE id = NEW.device_id FOR KEY SHARE;
    PERFORM 1 FROM media WHERE id = NEW.media_id FOR KEY SHARE;
    INSERT INTO account_balance (account_id, operator_id)
      SELECT x.id, NEW.operator_id FROM account x
       WHERE x.ledger_id = NEW.ledger_id AND x.purpose IN ('OPE_PERTES', 'ORG_PERTES')
         AND NOT x.hot
    ON CONFLICT (account_id) DO NOTHING;
    PERFORM 1 FROM account_balance ab
     WHERE ab.account_id IN (
       SELECT p.account_id FROM posting p WHERE p.transaction_id = NEW.reverses_id
       UNION
       SELECT x.id FROM account x
        WHERE x.ledger_id = NEW.ledger_id AND x.purpose IN ('OPE_PERTES', 'ORG_PERTES'))
     ORDER BY ab.account_id FOR UPDATE;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION manual_transaction_reversal_guard() FROM PUBLIC;
CREATE TRIGGER manual_transaction_reversal_guard BEFORE INSERT ON journal_transaction
  FOR EACH ROW WHEN (NEW.type = 'REVERSAL')
  EXECUTE FUNCTION manual_transaction_reversal_guard();

CREATE FUNCTION manual_transaction_reversal_commit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_type text; r anomaly_resolution%ROWTYPE; v_lines jsonb;
BEGIN
  SELECT type INTO v_type FROM journal_transaction WHERE id = NEW.reverses_id;
  SELECT * INTO r FROM anomaly_resolution x
   WHERE x.form = 'SHORTFALL'
     AND (CASE WHEN v_type = 'PURCHASE' THEN x.shortfall_tx_id ELSE x.transaction_id END)
         = NEW.reverses_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  -- Miroir exact de l'écriture contre-passée : mêmes comptes, montants opposés.
  IF (SELECT array_agg(p.account_id::text || '|' || p.amount ORDER BY p.account_id, p.amount)
        FROM posting p WHERE p.transaction_id = NEW.id)
     IS DISTINCT FROM
     (SELECT array_agg(p.account_id::text || '|' || (-p.amount) ORDER BY p.account_id, -p.amount)
        FROM posting p WHERE p.transaction_id = NEW.reverses_id) THEN
    RAISE EXCEPTION 'Contre-passation d''un manque soldé : miroir exact exigé'
      USING ERRCODE = 'CL001';
  END IF;
  IF v_type = 'PURCHASE' AND NOT EXISTS (SELECT 1 FROM journal_transaction t
                                          WHERE t.reverses_id = r.transaction_id) THEN
    SELECT jsonb_agg(jsonb_build_object('account_id', p.account_id, 'amount', (-p.amount)::text)
                     ORDER BY p.line_no)
      INTO v_lines FROM posting p WHERE p.transaction_id = r.transaction_id;
    PERFORM post_transaction(NEW.ledger_id, 'REVERSAL',
      'anomaly-resolution-reversal:' || r.anomaly_id, NEW.occurred_at, NEW.source, v_lines,
      NEW.event_id, r.transaction_id, NEW.created_by, NEW.approved_by, NULL, NEW.device_id, NULL,
      jsonb_build_object('anomaly_id', r.anomaly_id, 'sale_reversal_tx', NEW.id));
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION manual_transaction_reversal_commit() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER manual_transaction_reversal_commit_guard
  AFTER INSERT ON journal_transaction
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  WHEN (NEW.type = 'REVERSAL')
  EXECUTE FUNCTION manual_transaction_reversal_commit();
