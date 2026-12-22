-- 0137 : comptage et fermeture de caisse par moyen « Autre », dette du guichet. Mission RS, WP04
-- (repris de la mission C, lot WP02) ; ADR-351, ADR-352, ADR-411 ; FR-110 à FR-112, NFR-001, C-001,
-- C-005, C-006 ; écarts E1 à E4 de interfaces-guichet.md §0.
-- FICHIER A FAIRE RELIRE PAR UNE PERSONNE (begin_cash_close et finish_cash_close, SECURITY DEFINER
-- sur le chemin des verrous et de l'argent) : l'agent qui l'a écrit ne le relit pas.
-- 1. cash_session_other_count : total déclaré par moyen, au comptage, à l'aveugle ; RLS du
--    prestataire ; immuable (déclencheur : renforcement léger, cash_session_count n'en a pas).
-- 2. record_other_counts : seul chemin d'écriture (DEFINER ; droits : WP05).
-- 3. cash_session_other_totals : attendu par moyen utilisé (achats rattachés moins
--    contre-passations).
-- 4. begin_cash_close : dernière définition 0059, + refus CL096 si un moyen utilisé n'est pas
--    déclaré au dernier comptage.
-- 5. finish_cash_close : dernière définition 0036 (0040 ne la redéfinit pas), + transit = compté +
--    déclarés, total de la transaction par moyen, « rien à écrire » seulement si tout est nul.
-- 6. desk_debt : dernière définition 0108, + A-AUTRE-% ; closing_new_conditions : dernière
--    définition 0107, + A-AUTRE-% dans DESK_DEBT_OPEN.
-- 7. Comptage périmé (ADR-421, WP19) : repère d'activité posé au comptage, contrôlé par
--    begin_cash_close sous verrou (CL102) ; count_cash_session (0036) redéfinie ici.
-- Aucun GRANT ni nom de rôle (WP05, post-roles.sql). SQLSTATE nouveaux : CL096 et CL102.

-- 1. cash_session_other_count ---------------------------------------------------------------------
CREATE TABLE cash_session_other_count (
  cash_session_id uuid NOT NULL,
  count_no        int NOT NULL,
  other_method    text NOT NULL CHECK (other_method IN
                    ('WAVE', 'ORANGE_MONEY', 'CARD_TPE', 'BANK_TRANSFER', 'OTHER')),
  declared_amount bigint NOT NULL CHECK (declared_amount >= 0),
  operator_id     uuid NOT NULL REFERENCES party(id),
  PRIMARY KEY (cash_session_id, count_no, other_method),
  FOREIGN KEY (cash_session_id, count_no) REFERENCES cash_session_count (cash_session_id, count_no)
);
ALTER TABLE cash_session_other_count ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_session_other_count FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON cash_session_other_count
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

CREATE FUNCTION cash_session_other_count_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'Total déclaré par moyen : ligne immuable (% refusé)', TG_OP
    USING ERRCODE = 'CL001';
END $$;
REVOKE ALL ON FUNCTION cash_session_other_count_immutable() FROM PUBLIC;
CREATE TRIGGER cash_session_other_count_immutable BEFORE UPDATE OR DELETE
  ON cash_session_other_count FOR EACH ROW
  EXECUTE FUNCTION cash_session_other_count_immutable();
CREATE TRIGGER cash_session_other_count_no_truncate BEFORE TRUNCATE ON cash_session_other_count
  FOR EACH STATEMENT EXECUTE FUNCTION cash_session_other_count_immutable();

-- 3. cash_session_other_totals (avant record_other_counts, qui s'en sert)
-- --------------------------
-- Un moyen est utilisé s'il a une ligne other_payment pour la session. Attendu = écritures sur le
-- compte A-AUTRE du moyen des achats de la session, moins leurs contre-passations (partielles
-- comprises). Jamais account_balance : le compte cumule toutes les sessions.
CREATE FUNCTION cash_session_other_totals(p_session uuid)
RETURNS TABLE (other_method text, account_id uuid, expected bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT m.other_method, a.id,
         coalesce((SELECT sum(p.amount)
                     FROM other_payment o
                     JOIN journal_transaction t ON t.id = o.tx_id
                                                OR t.reverses_id = o.tx_id
                     JOIN posting p ON p.transaction_id = t.id AND p.account_id = a.id
                    WHERE o.cash_session_id = p_session AND o.other_method = m.other_method), 0)
           ::bigint
    FROM (SELECT DISTINCT o.other_method, o.ledger_id FROM other_payment o
           WHERE o.cash_session_id = p_session) m
    JOIN account a ON a.ledger_id = m.ledger_id
                  AND a.code = 'A-AUTRE-' || CASE m.other_method
                       WHEN 'WAVE' THEN 'WAVE' WHEN 'ORANGE_MONEY' THEN 'OM'
                       WHEN 'CARD_TPE' THEN 'TPE' WHEN 'BANK_TRANSFER' THEN 'VIREMENT'
                       ELSE 'DIVERS' END
$$;
REVOKE ALL ON FUNCTION cash_session_other_totals(uuid) FROM PUBLIC;

-- 2. record_other_counts --------------------------------------------------------------------------
-- p_lines = [{"other_method": "...", "amount": n}, ...]. Même contrôle de session que
-- count_cash_session ; le comptage est de cette session et de p_actor ; un moyen sans achat dans la
-- session est refusé ; un comptage ne se complète pas. Rend le nombre de lignes écrites.
CREATE FUNCTION record_other_counts(p_session uuid, p_count_no int, p_actor uuid, p_lines jsonb)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  s cash_session%ROWTYPE;
  l jsonb;
  v_method text;
  v_amount bigint;
  v_seen text[] := ARRAY[]::text[];
  v_n int := 0;
BEGIN
  IF v_operator IS NULL OR p_session IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO s FROM cash_session cs
   WHERE cs.cash_session_id = p_session AND cs.operator_id = v_operator FOR NO KEY UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF s.status <> 'OPEN' THEN
    RAISE EXCEPTION 'Session de caisse non ouverte' USING ERRCODE = 'CL029';
  END IF;
  IF p_actor IS NULL
     OR NOT cash_actor_allowed(v_operator, s.event_id, p_actor, ARRAY['CASHIER','SUPERVISOR']) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM cash_session_count c
                  WHERE c.cash_session_id = s.cash_session_id AND c.count_no = p_count_no
                    AND c.counted_by = p_actor AND c.operator_id = v_operator) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' THEN
    RAISE EXCEPTION 'Totaux par moyen : tableau requis' USING ERRCODE = 'CL001';
  END IF;
  IF EXISTS (SELECT 1 FROM cash_session_other_count o
              WHERE o.cash_session_id = s.cash_session_id AND o.count_no = p_count_no) THEN
    RAISE EXCEPTION 'Totaux par moyen : le comptage est déjà déclaré' USING ERRCODE = 'CL001';
  END IF;
  FOR l IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
    IF jsonb_typeof(l) <> 'object' OR jsonb_typeof(l -> 'other_method') <> 'string'
       OR jsonb_typeof(l -> 'amount') <> 'number' THEN
      RAISE EXCEPTION 'Totaux par moyen : ligne invalide' USING ERRCODE = 'CL001';
    END IF;
    v_method := l ->> 'other_method';
    IF (l ->> 'amount') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Totaux par moyen : montant entier positif ou nul requis'
        USING ERRCODE = 'CL001';
    END IF;
    v_amount := (l ->> 'amount')::bigint;
    IF v_method = ANY (v_seen) THEN
      RAISE EXCEPTION 'Totaux par moyen : moyen en double' USING ERRCODE = 'CL001';
    END IF;
    IF v_method NOT IN ('WAVE', 'ORANGE_MONEY', 'CARD_TPE', 'BANK_TRANSFER', 'OTHER')
       OR NOT EXISTS (SELECT 1 FROM cash_session_other_totals(s.cash_session_id) t
                       WHERE t.other_method = v_method) THEN
      RAISE EXCEPTION 'Totaux par moyen : moyen inconnu ou sans achat dans la session'
        USING ERRCODE = 'CL001';
    END IF;
    v_seen := v_seen || v_method;
    INSERT INTO cash_session_other_count (cash_session_id, count_no, other_method, declared_amount,
                                          operator_id)
    VALUES (s.cash_session_id, p_count_no, v_method, v_amount, v_operator);
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION record_other_counts(uuid, int, uuid, jsonb) FROM PUBLIC;

-- 7. Comptage périmé (ADR-421) -------------------------------------------------------------------
-- Repère d'une session : nombre de lignes du grand livre sur sa caisse, d'achats « Autre » de la
-- session et de contre-passations de ces achats. Les trois ne font que croître (ajout seul) :
-- repère égal = rien n'a touché la session. Il ne dépend d'aucune heure (now() est celle du début
-- de la transaction, deux transactions se croisent). Au comptage, la session est verrouillée : une
-- vente en cours est attendue, ou, si elle ne prend pas ce verrou et valide après, absente du
-- repère, qui est alors périmé à la fermeture. À la fermeture, il est relu après les verrous de la
-- session ET du solde de la caisse. JAMAIS rendu au client : il dirait l'activité de la caisse à
-- qui compte à l'aveugle (cashless_app n'a pas le droit de lire la colonne, post-roles.sql).
CREATE FUNCTION cash_session_activity(p_session uuid) RETURNS bigint
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT (SELECT count(*) FROM posting p JOIN cash_session s ON s.cash_account_id = p.account_id
           WHERE s.cash_session_id = p_session)
       + (SELECT count(*) FROM other_payment o WHERE o.cash_session_id = p_session)
       + (SELECT count(*) FROM other_payment o
            JOIN journal_transaction r ON r.reverses_id = o.tx_id
           WHERE o.cash_session_id = p_session)
$$;
REVOKE ALL ON FUNCTION cash_session_activity(uuid) FROM PUBLIC;

-- Comptage sans repère (antérieur à cette migration) : périmé. La borne de 10 comptages passe dans
-- la fonction : au-delà, un comptage n'est admis que si le précédent est périmé.
ALTER TABLE cash_session_count ADD COLUMN activity_mark bigint;
ALTER TABLE cash_session_count DROP CONSTRAINT cash_session_count_no;
ALTER TABLE cash_session_count ADD CONSTRAINT cash_session_count_no CHECK (count_no >= 1);

CREATE FUNCTION cash_session_count_stale(p_session uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT c.activity_mark IS DISTINCT FROM cash_session_activity(p_session)
                     FROM cash_session_count c
                    WHERE c.cash_session_id = p_session ORDER BY c.count_no DESC LIMIT 1), false)
$$;
REVOKE ALL ON FUNCTION cash_session_count_stale(uuid) FROM PUBLIC;

-- count_cash_session : dernière définition 0036, reprise à l'identique ; seuls ajouts : la borne
-- de 10 (ADR-421) et le repère. Droits inchangés (CREATE OR REPLACE).
CREATE OR REPLACE FUNCTION count_cash_session(p_session uuid, p_amount bigint, p_actor uuid,
                                   p_device uuid DEFAULT NULL, p_note text DEFAULT NULL)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  s cash_session%ROWTYPE;
  v_note text := nullif(btrim(p_note), '');
  v_no int;
BEGIN
  IF v_operator IS NULL OR p_session IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO s FROM cash_session
   WHERE cash_session_id = p_session AND operator_id = v_operator FOR NO KEY UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF s.status <> 'OPEN' THEN
    RAISE EXCEPTION 'Session de caisse non ouverte' USING ERRCODE = 'CL029';
  END IF;
  IF p_device IS NOT NULL AND p_device <> s.device_id THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_actor IS NULL
     OR NOT cash_actor_allowed(v_operator, s.event_id, p_actor, ARRAY['CASHIER','SUPERVISOR']) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_amount IS NULL OR p_amount < 0 THEN
    RAISE EXCEPTION 'Comptage : montant positif ou nul requis' USING ERRCODE = 'CL001';
  END IF;
  IF v_note IS NOT NULL AND length(v_note) > 200 THEN
    RAISE EXCEPTION 'Comptage : note de 200 caractères au plus' USING ERRCODE = 'CL001';
  END IF;
  SELECT coalesce(max(c.count_no), 0) + 1 INTO v_no
    FROM cash_session_count c WHERE c.cash_session_id = s.cash_session_id;
  IF v_no > 10 AND NOT cash_session_count_stale(s.cash_session_id) THEN
    RAISE EXCEPTION 'Session de caisse : 10 comptages au plus' USING ERRCODE = 'CL029';
  END IF;
  INSERT INTO cash_session_count (cash_session_id, count_no, counted_amount, counted_by, note,
                                  operator_id, activity_mark)
  VALUES (s.cash_session_id, v_no, p_amount, p_actor, v_note, v_operator,
          cash_session_activity(s.cash_session_id));
  RETURN v_no;
END $$;

-- 4. begin_cash_close -----------------------------------------------------------------------------
-- Dernière définition : 0059 (§4), reprise mot à mot. Seuls ajouts, après le verrou du solde :
-- « d1 », le comptage n'est pas périmé (CL102, ADR-421) ; « c2 », chaque moyen utilisé de la
-- session a une ligne au DERNIER comptage, sinon CL096. L'ordre des verrous (terminal, session,
-- solde) est inchangé.
CREATE OR REPLACE FUNCTION begin_cash_close(p_session uuid, p_closer uuid)
RETURNS TABLE (cash_session_id uuid, cash_account_id uuid, account_code text, ledger_id uuid,
               event_id uuid, device_id uuid, counted_amount bigint, expected_amount bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  s cash_session%ROWTYPE;
  v_counted bigint;
  v_expected bigint;
  v_code text;
  v_device uuid;
  v_last_no int;
BEGIN
  IF v_operator IS NULL OR p_session IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  -- a0. Terminal de la session, verrouillé EN PREMIER (ordre global : terminal d'abord).
  SELECT cs.device_id INTO v_device FROM cash_session cs
   WHERE cs.cash_session_id = p_session AND cs.operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM 1 FROM device d WHERE d.id = v_device FOR NO KEY UPDATE;
  -- a. Session du prestataire, verrouillée.
  SELECT * INTO s FROM cash_session cs
   WHERE cs.cash_session_id = p_session AND cs.operator_id = v_operator FOR NO KEY UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF s.status <> 'OPEN' THEN
    RAISE EXCEPTION 'Session de caisse non ouverte' USING ERRCODE = 'CL029';
  END IF;
  -- b. Fermeur SUPERVISOR de l'événement.
  IF p_closer IS NULL
     OR NOT cash_actor_allowed(v_operator, s.event_id, p_closer, ARRAY['SUPERVISOR']) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  -- c. Au moins un comptage ; le fermeur n'en a fait aucun ; le dernier est retenu.
  SELECT c.counted_amount, c.count_no INTO v_counted, v_last_no FROM cash_session_count c
   WHERE c.cash_session_id = s.cash_session_id ORDER BY c.count_no DESC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fermeture : aucun comptage' USING ERRCODE = 'CL029';
  END IF;
  IF EXISTS (SELECT 1 FROM cash_session_count c
              WHERE c.cash_session_id = s.cash_session_id AND c.counted_by = p_closer) THEN
    RAISE EXCEPTION 'Fermeture : le fermeur a compté cette session' USING ERRCODE = 'CL041';
  END IF;
  -- d. Théorique = solde de la caisse lu sous verrou (après la session, jamais avant).
  INSERT INTO account_balance (account_id, operator_id) VALUES (s.cash_account_id, v_operator)
  ON CONFLICT (account_id) DO NOTHING;
  SELECT b.balance INTO v_expected FROM account_balance b
   WHERE b.account_id = s.cash_account_id FOR UPDATE;
  -- d1. NOUVEAU (ADR-421) : rien n'a touché la session depuis le dernier comptage. APRÈS les
  --     verrous de la session et du solde : une vente en cours a été attendue et se voit.
  IF cash_session_count_stale(s.cash_session_id) THEN
    RAISE EXCEPTION 'Fermeture : comptage périmé' USING ERRCODE = 'CL102';
  END IF;
  -- c2. NOUVEAU (WP04) : un total déclaré au dernier comptage pour chaque moyen « Autre » utilisé.
  IF EXISTS (SELECT 1 FROM cash_session_other_totals(s.cash_session_id) t
              WHERE NOT EXISTS (SELECT 1 FROM cash_session_other_count o
                                 WHERE o.cash_session_id = s.cash_session_id
                                   AND o.count_no = v_last_no
                                   AND o.other_method = t.other_method)) THEN
    RAISE EXCEPTION 'Fermeture : total déclaré manquant pour un moyen' USING ERRCODE = 'CL096';
  END IF;
  -- d2. L'autorité de débit doit être au central, sans bascule ouverte. Lecture faite APRÈS la
  --     prise du verrou d'autorité (instruction distincte : elle voit une bascule validée
  --     entre-temps).
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('debit-authority:' || s.ledger_id, 0));
  IF EXISTS (SELECT 1 FROM ledger l WHERE l.id = s.ledger_id AND l.debit_authority <> 'CENTRAL')
     OR EXISTS (SELECT 1 FROM debit_authority_handover h
                 WHERE h.ledger_id = s.ledger_id
                   AND h.status IN ('GRANTED','ACTIVE','RELEASE_REQUESTED','RELEASING')) THEN
    RAISE EXCEPTION 'Fermeture de caisse impossible : l''autorité de débit n''est pas au central'
      USING ERRCODE = 'CL029';
  END IF;
  -- e. Session -> CLOSING.
  UPDATE cash_session cs
     SET status = 'CLOSING', closed_by = p_closer, counted_amount = v_counted,
         expected_amount = v_expected
   WHERE cs.cash_session_id = s.cash_session_id AND cs.operator_id = v_operator;
  SELECT a.code INTO v_code FROM account a WHERE a.id = s.cash_account_id;
  RETURN QUERY SELECT s.cash_session_id, s.cash_account_id, v_code, s.ledger_id, s.event_id,
                      s.device_id, v_counted, v_expected;
END $$;

-- 5. finish_cash_close ----------------------------------------------------------------------------
-- Dernière définition : 0036 §4. Changements : (a) « aucune écriture » seulement si théorique,
-- compté,
-- attendus « Autre » et déclarés sont tous nuls ; (b) transit = compté + déclarés (dernier
-- comptage) ;
-- (c) pour chaque moyen, les lignes de la transaction sur son compte valent -attendu, et aucune
-- ligne
-- sur un autre compte « Autre ». Le reste est identique (CASH_DIFF sur l'écart d'espèces seul).
CREATE OR REPLACE FUNCTION finish_cash_close(p_session uuid, p_closer uuid,
                                             p_close_tx uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  s cash_session%ROWTYPE;
  t journal_transaction%ROWTYPE;
  r record;
  v_anomaly uuid;
  v_cash_sum bigint;
  v_transit_sum bigint;
  v_balance bigint;
  v_exp_sum bigint;
  v_decl_sum bigint;
  v_line_sum bigint;
BEGIN
  IF v_operator IS NULL OR p_session IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO s FROM cash_session cs
   WHERE cs.cash_session_id = p_session AND cs.operator_id = v_operator FOR NO KEY UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF s.status <> 'CLOSING' OR p_closer IS DISTINCT FROM s.closed_by THEN
    RAISE EXCEPTION 'Session de caisse : fermeture non commencée par ce fermeur'
      USING ERRCODE = 'CL029';
  END IF;
  SELECT coalesce(sum(x.expected), 0) INTO v_exp_sum FROM cash_session_other_totals(
    s.cash_session_id) x;
  SELECT coalesce(sum(o.declared_amount), 0) INTO v_decl_sum FROM cash_session_other_count o
   WHERE o.cash_session_id = s.cash_session_id
     AND o.count_no = (SELECT max(c.count_no) FROM cash_session_count c
                        WHERE c.cash_session_id = s.cash_session_id);
  -- Théorique, compté, attendus « Autre » et déclarés tous nuls : aucune écriture.
  IF s.expected_amount = 0 AND s.counted_amount = 0 AND v_exp_sum = 0 AND v_decl_sum = 0 THEN
    IF p_close_tx IS NOT NULL THEN
      RAISE EXCEPTION 'Fermeture : aucune écriture attendue' USING ERRCODE = 'CL001';
    END IF;
    UPDATE cash_session cs SET status = 'CLOSED', closed_at = clock_timestamp()
     WHERE cs.cash_session_id = s.cash_session_id AND cs.operator_id = v_operator;
    RETURN NULL;
  END IF;
  -- Transaction de fermeture : même grand livre, type, clé, montants, caisse à zéro.
  IF p_close_tx IS NULL THEN
    RAISE EXCEPTION 'Fermeture : transaction CASH_CLOSE requise' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO t FROM journal_transaction x
   WHERE x.id = p_close_tx AND x.ledger_id = s.ledger_id AND x.operator_id = v_operator;
  IF NOT FOUND OR t.type <> 'CASH_CLOSE'
     OR t.idempotency_key <> 'cash-close:' || s.cash_session_id THEN
    RAISE EXCEPTION 'Fermeture : transaction CASH_CLOSE invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT coalesce(sum(p.amount) FILTER (WHERE p.account_id = s.cash_account_id), 0),
         coalesce(sum(p.amount) FILTER (WHERE a.purpose = 'CASH_TRANSIT'), 0)
    INTO v_cash_sum, v_transit_sum
    FROM posting p JOIN account a ON a.id = p.account_id
   WHERE p.transaction_id = t.id;
  SELECT b.balance INTO v_balance FROM account_balance b WHERE b.account_id = s.cash_account_id;
  IF v_cash_sum <> -s.expected_amount OR v_transit_sum <> s.counted_amount + v_decl_sum
     OR coalesce(v_balance, 0) <> 0 THEN
    RAISE EXCEPTION 'Fermeture : montants de CASH_CLOSE invalides' USING ERRCODE = 'CL001';
  END IF;
  -- Par moyen : le total de la transaction sur le compte « Autre » vaut -attendu. Le compte est
  -- partagé par les sessions : on contrôle la transaction, pas le solde.
  FOR r IN SELECT * FROM cash_session_other_totals(s.cash_session_id) LOOP
    SELECT coalesce(sum(p.amount), 0) INTO v_line_sum FROM posting p
     WHERE p.transaction_id = t.id AND p.account_id = r.account_id;
    IF v_line_sum <> -r.expected THEN
      RAISE EXCEPTION 'Fermeture : montants de CASH_CLOSE invalides' USING ERRCODE = 'CL001';
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM posting p JOIN account a ON a.id = p.account_id
              WHERE p.transaction_id = t.id AND a.purpose = 'OTHER_PAYMENT'
                AND p.account_id NOT IN (SELECT x.account_id
                                          FROM cash_session_other_totals(s.cash_session_id) x))
  THEN
    RAISE EXCEPTION 'Fermeture : montants de CASH_CLOSE invalides' USING ERRCODE = 'CL001';
  END IF;
  -- Écart d'espèces : anomalie CASH_DIFF (le signe se déduit de counted - expected de la session).
  -- Aucune anomalie pour un écart « Autre » : il est imputé au payeur dans CASH_CLOSE.
  IF s.counted_amount <> s.expected_amount THEN
    INSERT INTO anomaly (operator_id, ledger_id, kind, device_id, transaction_id, amount, status)
    VALUES (v_operator, s.ledger_id, 'CASH_DIFF', s.device_id, t.id,
            abs(s.counted_amount - s.expected_amount), 'OPEN')
    RETURNING id INTO v_anomaly;
  END IF;
  INSERT INTO cash_session_tx (cash_session_id, tx_id, operator_id)
  VALUES (s.cash_session_id, t.id, v_operator);
  UPDATE cash_session cs
     SET status = 'CLOSED', closed_at = clock_timestamp(), close_tx_id = t.id,
         cash_diff_anomaly_id = v_anomaly
   WHERE cs.cash_session_id = s.cash_session_id AND cs.operator_id = v_operator;
  RETURN v_anomaly;
END $$;

-- 6. desk_debt ------------------------------------------------------------------------------------
-- Dernière définition 0108. Colonne in_other_accounts ajoutée À LA FIN (une vue ne se refait pas
-- autrement) ; outstanding = espèces + « Autre » + transit ; security_invoker conservé.
CREATE OR REPLACE VIEW desk_debt WITH (security_invoker = true) AS
SELECT l.id AS ledger_id,
       CASE WHEN l.scope_type = 'EVENT' THEN l.scope_id END AS event_id,
       d.desk_holder_id, d.in_cash_desks, d.in_transit, d.deposited, d.written_off,
       d.in_cash_desks + d.in_other_accounts + d.in_transit AS outstanding,
       d.in_other_accounts
  FROM ledger l
  CROSS JOIN LATERAL (
    SELECT (SELECT t.owner_party_id FROM account t
             WHERE t.ledger_id = l.id AND t.code = 'A-TRANSIT') AS desk_holder_id,
           coalesce(sum(p.amount) FILTER (WHERE a.code LIKE 'A-CAISSE-%'), 0)::bigint
             AS in_cash_desks,
           coalesce(sum(p.amount) FILTER (WHERE a.code LIKE 'A-AUTRE-%'), 0)::bigint
             AS in_other_accounts,
           coalesce(sum(p.amount) FILTER (WHERE a.code = 'A-TRANSIT'), 0)::bigint AS in_transit,
           coalesce(-sum(p.amount) FILTER (WHERE jt.type = 'CASH_DEPOSIT'), 0)::bigint AS deposited,
           coalesce(-sum(p.amount) FILTER (WHERE jt.type = 'DESK_DEBT_TO_OPERATOR'), 0)::bigint
             AS written_off
      FROM account a
      JOIN posting p ON p.account_id = a.id
      JOIN journal_transaction jt ON jt.id = p.transaction_id
     WHERE a.ledger_id = l.id
       AND (a.code = 'A-TRANSIT' OR a.code LIKE 'A-CAISSE-%' OR a.code LIKE 'A-AUTRE-%')) d
 WHERE l.funds_model = 'PLATFORM';

-- closing_new_conditions : dernière définition 0107 (§5), seul le filtre de DESK_DEBT_OPEN change.
CREATE OR REPLACE FUNCTION closing_new_conditions(p_event uuid, p_to event_status)
RETURNS TABLE (code text, met boolean, detail text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  steps constant text[] := ARRAY['BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES',
                                 'OPERATOR_FEE', 'PLATFORM_FEE'];
  n bigint; missing text; v bigint; cur text;
BEGIN
  PERFORM assert_tenant(tenant_of_event(p_event));
  IF p_to = 'RECONCILING' THEN
    SELECT count(*) INTO n FROM cash_session s
     WHERE s.event_id = p_event AND s.status IN ('OPEN', 'CLOSING');
    code := 'NO_OPEN_CASH_SESSION';
    met := n = 0;
    detail := CASE WHEN met THEN 'Aucune session de caisse ouverte'
                   ELSE format('%s session(s) de caisse ouverte(s) ou en cours de fermeture', n)
              END;
    RETURN NEXT;
  END IF;
  IF p_to = 'SETTLING' THEN
    SELECT count(*) INTO n
      FROM ledger l CROSS JOIN LATERAL account_reconciliation(l.id) r
     WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event AND r.code LIKE 'A-PSP-%'
       AND NOT r.reconciled;
    code := 'PSP_RECONCILED';
    met := n = 0;
    detail := CASE WHEN met THEN 'Comptes PSP rapprochés'
                   ELSE format('%s compte(s) PSP non rapproché(s) avec le relevé', n) END;
    RETURN NEXT;
    -- 0107 (mission J) : dette du guichet = solde de A-TRANSIT, des A-CAISSE-* et (0137) des
    -- A-AUTRE-* des grands livres PLATFORM.
    -- Aucune ligne pour un événement sans grand livre PLATFORM (LEGACY inchangé).
    SELECT count(*), coalesce(sum(d.debt), 0), max(d.currency) INTO n, v, cur
      FROM (SELECT l.currency, coalesce(sum(b.balance), 0) AS debt
              FROM ledger l
              JOIN account a ON a.ledger_id = l.id
                            AND (a.code = 'A-TRANSIT' OR a.code LIKE 'A-CAISSE-%'
                                 OR a.code LIKE 'A-AUTRE-%')
              LEFT JOIN account_balance b ON b.account_id = a.id
             WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event AND l.funds_model = 'PLATFORM'
             GROUP BY l.id, l.currency) d;
    IF n > 0 THEN
      code := 'DESK_DEBT_OPEN';
      met := v = 0;
      detail := CASE WHEN met THEN 'Dette du guichet soldée'
                     ELSE format('Dette du guichet non soldée : %s %s', v, cur) END;
      RETURN NEXT;
    END IF;
  END IF;
  IF p_to = 'CLOSED' THEN
    SELECT string_agg(s, ', ' ORDER BY array_position(steps, s)) INTO missing
      FROM unnest(steps) s
     WHERE NOT EXISTS (SELECT 1 FROM closing_step c
                        WHERE c.event_id = p_event AND c.step = s
                          AND c.status IN ('DONE', 'NOT_APPLICABLE'));
    code := 'CLOSING_STEPS_DONE';
    met := missing IS NULL;
    detail := CASE WHEN met THEN 'Étapes de clôture faites ou sans objet'
                   ELSE format('Étapes de clôture à faire : %s', missing) END;
    RETURN NEXT;
  END IF;
END $$;
