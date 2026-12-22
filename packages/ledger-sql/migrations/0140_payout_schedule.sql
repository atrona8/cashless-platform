-- Versement unique préparé par le système et validé par la plateforme (mission RS, lot WP14 ;
-- FR-301 à FR-306 ; SPEC §11.4 ; ADR-313, ADR-397, ADR-413 ; écart accepté OP-N378 : UNE personne
-- de la plateforme valide l'initiation ; le résultat, payé comme en échec, reste à DEUX personnes).
-- AUCUN droit accordé ici : post-roles.sql, section 29.
-- A FAIRE RELIRE PAR UNE PERSONNE (argent, fonctions DEFINER, gardes) : ops_prepare_due_payouts,
-- validate_payout, enter_payout_result, validate_payout_result, settle_payout, create_payout_batch,
-- royalty_payout_link_guard, closed_day_remove_guard, payout_transition_guard.
-- Choix signalés au porteur :
--   * un versement préparé n'a ni moyen ni destination connus du système : method = BANK_TRANSFER,
--     sans IBAN (compte A-BANQUE à la confirmation) ;
--   * auteur « système » = UUID nul (payout_system_actor) ; la transaction BACKOFFICE garde deux
--     auteurs distincts (système, personne de la plateforme) ;
--   * create_payout_batch refuse, sur un grand livre PLATFORM, la seule ligne du prestataire (le
--     versement unique) : les lignes PLATFORM (redevance) et LEGAL restent au lot à deux personnes,
--     sans quoi aucun événement avec redevance ne pourrait passer CLOSED (ADR-418).
-- ADR-418 : les six étapes de clôture précèdent tout versement ; un résultat saisi se refuse.

-- 1. Colonnes -------------------------------------------------------------------------------------
ALTER TABLE contract
  ADD COLUMN payout_delay    int,
  ADD COLUMN payout_day_type text,
  ADD CONSTRAINT contract_payout_delay_range CHECK (payout_delay BETWEEN 0 AND 365),
  ADD CONSTRAINT contract_payout_day_type CHECK (payout_day_type IN ('BUSINESS', 'CALENDAR')),
  ADD CONSTRAINT contract_payout_kind CHECK (kind = 'OPERATOR_ORGANIZER'
    OR (payout_delay IS NULL AND payout_day_type IS NULL));

ALTER TABLE jurisdiction_profile
  ADD COLUMN default_payout_delay    int  NOT NULL DEFAULT 3,
  ADD COLUMN default_payout_day_type text NOT NULL DEFAULT 'BUSINESS',
  ADD COLUMN payout_delay_max        int  NOT NULL DEFAULT 30,
  ADD CONSTRAINT profile_payout_delay_max CHECK (payout_delay_max BETWEEN 0 AND 365),
  ADD CONSTRAINT profile_payout_default CHECK (default_payout_delay BETWEEN 0 AND payout_delay_max),
  ADD CONSTRAINT profile_payout_day_type
    CHECK (default_payout_day_type IN ('BUSINESS', 'CALENDAR'));

ALTER TABLE closed_day ADD COLUMN operator_id uuid REFERENCES party(id);
DROP INDEX closed_day_weekly, closed_day_fixed, closed_day_dated;
CREATE UNIQUE INDEX closed_day_weekly ON closed_day
  (country_code, weekday, coalesce(operator_id, '00000000-0000-0000-0000-000000000000'))
  WHERE kind = 'WEEKLY';
CREATE UNIQUE INDEX closed_day_fixed ON closed_day
  (country_code, month_day, coalesce(operator_id, '00000000-0000-0000-0000-000000000000'))
  WHERE kind = 'FIXED';
CREATE UNIQUE INDEX closed_day_dated ON closed_day
  (country_code, on_date, coalesce(operator_id, '00000000-0000-0000-0000-000000000000'))
  WHERE kind = 'DATED';

ALTER TABLE payout
  ADD COLUMN due_date              date,
  ADD COLUMN prepared_at           timestamptz,
  ADD COLUMN prepared_by_system    boolean NOT NULL DEFAULT false,
  ADD COLUMN dating_closed_day_ids uuid[]  NOT NULL DEFAULT '{}',
  ADD COLUMN blocked_reason        text,
  ADD COLUMN blocked_by            uuid,
  ADD COLUMN result_entered_by     uuid,
  ADD COLUMN result_entered_at     timestamptz,
  ADD COLUMN result_kind           text,
  ADD COLUMN result_ref            text,
  ADD COLUMN result_reason         text,
  -- numéro de la saisie courante : la validation et le refus portent sur la saisie lue
  ADD COLUMN result_entry_no       int NOT NULL DEFAULT 0 CHECK (result_entry_no >= 0);

ALTER TABLE payout ALTER COLUMN approved_by DROP NOT NULL;
ALTER TABLE payout
  DROP CONSTRAINT payout_status_check,
  DROP CONSTRAINT payout_destination_bank,
  DROP CONSTRAINT payout_tx_required,
  DROP CONSTRAINT payout_confirmed_pair;
ALTER TABLE payout
  ADD CONSTRAINT payout_status_check CHECK (status IN
    ('PREPARED', 'BLOCKED', 'INITIATED', 'CONFIRMED', 'FAILED')),
  ADD CONSTRAINT payout_destination_bank CHECK (method <> 'BANK_TRANSFER' OR prepared_by_system
    OR (length(btrim(coalesce(iban, ''))) > 0 AND msisdn IS NULL)) NOT VALID,
  ADD CONSTRAINT payout_prepared_shape CHECK (status NOT IN ('PREPARED', 'BLOCKED')
    OR (prepared_by_system AND approved_by IS NULL AND initiated_tx_id IS NULL
        AND settled_tx_id IS NULL AND prepared_at IS NOT NULL AND due_date IS NOT NULL)),
  ADD CONSTRAINT payout_approved_required CHECK (status IN ('PREPARED', 'BLOCKED')
    OR approved_by IS NOT NULL),
  ADD CONSTRAINT payout_tx_required CHECK (status IN ('PREPARED', 'BLOCKED')
    OR (initiated_tx_id IS NOT NULL
        AND (status = 'INITIATED' OR settled_tx_id IS NOT NULL))) NOT VALID,
  ADD CONSTRAINT payout_confirmed_pair CHECK ((status IN ('PREPARED', 'BLOCKED', 'INITIATED')) =
    (confirmed_by IS NULL AND confirmed_at IS NULL)) NOT VALID,
  ADD CONSTRAINT payout_blocked_reason CHECK ((status = 'BLOCKED') =
    (blocked_reason IS NOT NULL AND blocked_by IS NOT NULL)
    AND (blocked_reason IS NULL OR (length(btrim(blocked_reason)) > 0
                                    AND char_length(blocked_reason) <= 500))),
  ADD CONSTRAINT payout_result_entry CHECK (
    (result_kind IS NULL) = (result_entered_by IS NULL)
    AND (result_kind IS NULL) = (result_entered_at IS NULL)
    AND (result_kind IS NULL OR result_kind IN ('CONFIRMED', 'FAILED')));

-- Un seul versement préparé, bloqué ou initié par grand livre (donc par événement) et bénéficiaire.
CREATE UNIQUE INDEX payout_system_open ON payout (ledger_id, beneficiary_id)
  WHERE prepared_by_system AND status IN ('PREPARED', 'BLOCKED', 'INITIATED');

ALTER TABLE royalty_line ADD COLUMN payout_id uuid REFERENCES payout(id);
CREATE UNIQUE INDEX royalty_line_payout ON royalty_line (payout_id);

-- 2. Délai borné par le profil --------------------------------------------------------------------
-- Contrat : contre le dernier profil du pays de l'organisateur. Événement : contre son profil.
CREATE FUNCTION contract_payout_delay_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE v_max int;
BEGIN
  IF NEW.payout_delay IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT j.payout_delay_max INTO v_max FROM jurisdiction_profile j
    JOIN party p ON p.country_code = j.country_code
   WHERE p.id = NEW.counterparty_id
   ORDER BY j.version DESC LIMIT 1;
  IF NEW.payout_delay > coalesce(v_max, 30) THEN
    RAISE EXCEPTION 'Contrat : délai de versement au-delà du maximum du pays (% jours)',
      coalesce(v_max, 30) USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION contract_payout_delay_guard() FROM PUBLIC;
CREATE TRIGGER contract_payout_delay_guard BEFORE INSERT OR UPDATE ON contract
  FOR EACH ROW EXECUTE FUNCTION contract_payout_delay_guard();

CREATE FUNCTION event_payout_delay_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM contract c JOIN jurisdiction_profile j ON j.id = NEW.jurisdiction_id
              WHERE c.id = NEW.contract_id AND c.payout_delay > j.payout_delay_max) THEN
    RAISE EXCEPTION 'Événement : le délai de versement du contrat dépasse le maximum du pays'
      USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION event_payout_delay_guard() FROM PUBLIC;
CREATE TRIGGER event_payout_delay_guard BEFORE INSERT OR UPDATE OF contract_id, jurisdiction_id
  ON event FOR EACH ROW EXECUTE FUNCTION event_payout_delay_guard();

-- 3. Date due -------------------------------------------------------------------------------------
-- Fin de l'événement (ends_at, à défaut le passage en CLOSING puis en SETTLING) + délai ; jamais
-- avant l'entrée en SETTLING. due_date NULL : aucune date calculable (calendrier entièrement
-- fermé).
-- closed_ids : jours fermés qui ont repoussé la date (ils ne se retirent plus, CL100).
CREATE FUNCTION payout_schedule(p_event uuid, OUT due_date date, OUT closed_ids uuid[])
LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  ev record; v_delay int; v_type text; v_settling timestamptz; v_end timestamptz; d date;
  v_left int; v_hits uuid[];
BEGIN
  closed_ids := '{}';
  SELECT e.operator_id, e.timezone, e.ends_at, j.country_code, j.default_payout_delay,
         j.default_payout_day_type, j.payout_delay_max, c.payout_delay, c.payout_day_type
    INTO ev
    FROM event e
    JOIN jurisdiction_profile j ON j.id = e.jurisdiction_id
    LEFT JOIN contract c ON c.id = e.contract_id AND c.kind = 'OPERATOR_ORGANIZER'
   WHERE e.id = p_event;
  IF NOT FOUND THEN RETURN; END IF;
  v_delay := least(coalesce(ev.payout_delay, ev.default_payout_delay), ev.payout_delay_max);
  v_type := coalesce(ev.payout_day_type, ev.default_payout_day_type);
  SELECT min(h.changed_at) INTO v_settling FROM event_status_history h
   WHERE h.event_id = p_event AND h.to_status = 'SETTLING';
  v_end := coalesce(ev.ends_at,
    (SELECT min(h.changed_at) FROM event_status_history h
      WHERE h.event_id = p_event AND h.to_status = 'CLOSING'),
    v_settling);
  IF v_end IS NULL THEN RETURN; END IF;
  d := (v_end AT TIME ZONE ev.timezone)::date;
  IF v_type = 'CALENDAR' THEN
    d := d + v_delay;
  ELSE
    v_left := v_delay;
    FOR i IN 1 .. 1000 LOOP
      EXIT WHEN v_left = 0;
      d := d + 1;
      SELECT array_agg(x.id) INTO v_hits FROM closed_day x
       WHERE x.country_code = ev.country_code
         AND (x.operator_id IS NULL OR x.operator_id = ev.operator_id)
         AND (x.weekday = extract(isodow FROM d)::int OR x.month_day = to_char(d, 'MM-DD')
              OR x.on_date = d);
      IF v_hits IS NULL THEN
        v_left := v_left - 1;
      ELSE
        closed_ids := ARRAY(SELECT DISTINCT u FROM unnest(closed_ids || v_hits) u);
      END IF;
    END LOOP;
    IF v_left > 0 THEN RETURN; END IF;
  END IF;
  due_date := greatest(d, (v_settling AT TIME ZONE ev.timezone)::date);
END $$;
REVOKE ALL ON FUNCTION payout_schedule(uuid) FROM PUBLIC;

CREATE FUNCTION payout_due_date(p_event uuid) RETURNS date
LANGUAGE sql STABLE SET search_path = public, pg_temp AS
  $$ SELECT (payout_schedule(p_event)).due_date $$;
REVOKE ALL ON FUNCTION payout_due_date(uuid) FROM PUBLIC;

-- 4. Outils internes (aucun rôle) -----------------------------------------------------------------
CREATE FUNCTION payout_system_actor() RETURNS uuid LANGUAGE sql IMMUTABLE
  SET search_path = public, pg_temp AS $$ SELECT '00000000-0000-0000-0000-000000000000'::uuid $$;
REVOKE ALL ON FUNCTION payout_system_actor() FROM PUBLIC;

CREATE FUNCTION payout_require_platform_admin(p_actor uuid) RETURNS void
LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
BEGIN
  IF p_actor IS NULL OR NOT EXISTS (
       SELECT 1 FROM app_user u JOIN role_assignment ra ON ra.user_id = u.id
        WHERE u.id = p_actor AND u.status = 'ACTIVE' AND u.operator_id IS NULL
          AND ra.role = 'PLATFORM_ADMIN' AND ra.revoked_at IS NULL) THEN
    RAISE EXCEPTION 'Action réservée à un administrateur de la plateforme' USING ERRCODE = 'CL041';
  END IF;
END $$;
REVOKE ALL ON FUNCTION payout_require_platform_admin(uuid) FROM PUBLIC;

-- Montant du versement unique : somme signée des droits nets de toutes les parties sauf la
-- plateforme (même calcul que create_payout_batch, 0108).
CREATE FUNCTION payout_operator_entitlement(p_ledger uuid) RETURNS bigint
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT coalesce(-sum(p.amount), 0)::bigint
    FROM posting p
    JOIN account a ON a.id = p.account_id
    JOIN party pt ON pt.id = a.owner_party_id
   WHERE a.ledger_id = p_ledger AND a.family = 'CLAIM' AND pt.kind <> 'PLATFORM'
$$;
REVOKE ALL ON FUNCTION payout_operator_entitlement(uuid) FROM PUBLIC;

-- SPEC §12.1, ADR-418 : les six étapes de clôture, PUIS les versements (closing_step, ajout seul).
CREATE FUNCTION payout_closing_done(p_event uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT count(*) = 6 FROM closing_step
   WHERE event_id = p_event
     AND step IN ('BREAKAGE', 'DEPOSIT_FORFEIT', 'PROMO_EXPIRY', 'PITCH_FEES', 'OPERATOR_FEE',
                  'PLATFORM_FEE')
$$;
REVOKE ALL ON FUNCTION payout_closing_done(uuid) FROM PUBLIC;

-- 5. Justificatif ---------------------------------------------------------------------------------
-- 0108 (versement initié : lignes de PAYOUT_INITIATED) plus le versement préparé ou bloqué (droits
-- nets courants, ce que la validation soldera).
CREATE OR REPLACE VIEW operator_payout_justification WITH (security_invoker = true) AS
SELECT l.id AS ledger_id, po.id AS payout_id, a.owner_party_id AS party_id, pt.kind AS party_kind,
       a.code AS account_code, p.amount
  FROM payout po
  JOIN ledger l ON l.id = po.ledger_id AND l.funds_model = 'PLATFORM'
               AND po.beneficiary_id = l.operator_id
  JOIN posting p ON p.transaction_id = po.initiated_tx_id AND p.amount <> 0
  JOIN account a ON a.id = p.account_id AND a.owner_party_id IS NOT NULL
               AND a.owner_party_id <> l.issuer_id
  LEFT JOIN party pt ON pt.id = a.owner_party_id
UNION ALL
SELECT l.id, po.id, a.owner_party_id, pt.kind, a.code, (-sum(p.amount))::bigint
  FROM payout po
  JOIN ledger l ON l.id = po.ledger_id AND l.funds_model = 'PLATFORM'
               AND po.beneficiary_id = l.operator_id
  JOIN account a ON a.ledger_id = l.id AND a.family = 'CLAIM'
  JOIN party pt ON pt.id = a.owner_party_id AND pt.kind <> 'PLATFORM'
  JOIN posting p ON p.account_id = a.id
 WHERE po.prepared_by_system AND po.status IN ('PREPARED', 'BLOCKED')
 GROUP BY l.id, po.id, a.owner_party_id, pt.kind, a.code
HAVING sum(p.amount) <> 0;

CREATE FUNCTION operator_payout_justification_for_platform(p_operator uuid, p_event uuid)
RETURNS TABLE (ledger_id uuid, payout_id uuid, party_id uuid, party_kind party_kind,
               account_code text, amount bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT v.ledger_id, v.payout_id, v.party_id, v.party_kind, v.account_code, v.amount
    FROM operator_payout_justification v
    JOIN ledger l ON l.id = v.ledger_id
   WHERE l.operator_id = p_operator AND l.scope_type = 'EVENT' AND l.scope_id = p_event
   ORDER BY v.payout_id, v.account_code
$$;
REVOKE ALL ON FUNCTION operator_payout_justification_for_platform(uuid, uuid) FROM PUBLIC;

-- 6. Transitions ----------------------------------------------------------------------------------
-- PREPARED <-> BLOCKED ; PREPARED -> INITIATED ; INITIATED : saisie du résultat, effacée en bloc
-- par un refus, puis CONFIRMED ou FAILED. Le montant ne change que sur un versement PREPARED
-- du système.
CREATE OR REPLACE FUNCTION payout_transition_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  -- colonnes modifiables de la transition demandée ; tout le reste est figé
  v_free text[];
  v_allowed boolean := true;
BEGIN
  IF OLD.status IN ('CONFIRMED', 'FAILED') THEN
    RAISE EXCEPTION 'Versement déjà réglé (%) : aucune modification', OLD.status
      USING ERRCODE = 'CL029';
  END IF;
  IF OLD.status = 'PREPARED' AND NEW.status = 'PREPARED' THEN
    v_free := ARRAY['amount'];
  ELSIF (OLD.status = 'PREPARED' AND NEW.status = 'BLOCKED')
     OR (OLD.status = 'BLOCKED' AND NEW.status = 'PREPARED') THEN
    v_free := ARRAY['status', 'blocked_reason', 'blocked_by'];
  ELSIF OLD.status = 'PREPARED' AND NEW.status = 'INITIATED' THEN
    v_free := ARRAY['status', 'approved_by', 'initiated_tx_id', 'initiated_at'];
  ELSIF OLD.status = 'INITIATED' AND NEW.status = 'INITIATED' AND OLD.result_kind IS NULL
        AND NEW.result_kind IS NOT NULL AND NEW.result_entry_no = OLD.result_entry_no + 1 THEN
    v_free := ARRAY['result_entered_by', 'result_entered_at', 'result_kind', 'result_ref',
                    'result_reason', 'result_entry_no'];
  ELSIF OLD.status = 'INITIATED' AND NEW.status = 'INITIATED' AND OLD.result_kind IS NOT NULL
        AND NEW.result_kind IS NULL AND NEW.result_ref IS NULL AND NEW.result_reason IS NULL THEN
    v_free := ARRAY['result_entered_by', 'result_entered_at', 'result_kind', 'result_ref',
                    'result_reason'];
  ELSIF OLD.status = 'INITIATED' THEN
    v_free := ARRAY['status', 'external_ref', 'failure_reason', 'settled_at', 'settled_tx_id',
                    'confirmed_by', 'confirmed_at'];
    v_allowed := NEW.status IN ('CONFIRMED', 'FAILED');
  ELSE
    v_free := ARRAY['status'];
    v_allowed := false;
  END IF;
  IF (to_jsonb(OLD) - v_free) IS DISTINCT FROM (to_jsonb(NEW) - v_free) THEN
    RAISE EXCEPTION 'Versement : colonne figée modifiée' USING ERRCODE = 'CL001';
  END IF;
  IF NOT v_allowed THEN
    -- CL029 conservé pour un versement initié (0085, LEGACY) ; CL098 pour la préparation.
    RAISE EXCEPTION 'Versement : transition % -> % interdite', OLD.status, NEW.status
      USING ERRCODE = CASE WHEN OLD.status = 'INITIATED' THEN 'CL029' ELSE 'CL098' END;
  END IF;
  RETURN NEW;
END $$;

-- 7. Préparation par le système -------------------------------------------------------------------
-- Ne rend qu'un compteur (versements préparés ou dont le montant a été relu). Aucune écriture au
-- grand livre. p_now est borné à l'heure du serveur. Verrous : calendrier (partagé, avec le retrait
-- d'un jour fermé), puis grand livre par identifiant croissant.
CREATE FUNCTION ops_prepare_due_payouts(p_now timestamptz) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_now timestamptz := least(coalesce(p_now, clock_timestamp()), clock_timestamp());
  c record; s record; po payout%ROWTYPE; v_amount bigint; v_acc uuid; n int := 0;
BEGIN
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('closed-day-calendar', 0));
  FOR c IN
    SELECT l.id AS ledger_id, l.operator_id, e.id AS event_id, e.timezone
      FROM ledger l
      JOIN event e ON l.scope_type = 'EVENT' AND l.scope_id = e.id
     WHERE l.funds_model = 'PLATFORM' AND l.status <> 'LOCKED'
       AND e.status IN ('SETTLING', 'REFUND_WINDOW')
     ORDER BY l.id
  LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended('payout-prepare:' || c.ledger_id, 0));
    SELECT * INTO s FROM payout_schedule(c.event_id);
    CONTINUE WHEN s.due_date IS NULL OR s.due_date > (v_now AT TIME ZONE c.timezone)::date;
    CONTINUE WHEN NOT payout_closing_done(c.event_id);
    v_amount := payout_operator_entitlement(c.ledger_id);
    CONTINUE WHEN v_amount <= 0;              -- aucun versement nul ou négatif
    SELECT * INTO po FROM payout
     WHERE ledger_id = c.ledger_id AND beneficiary_id = c.operator_id AND prepared_by_system
       AND status IN ('PREPARED', 'BLOCKED', 'INITIATED')
       FOR UPDATE;
    IF FOUND THEN
      IF po.status = 'PREPARED' AND po.amount <> v_amount THEN
        UPDATE payout SET amount = v_amount WHERE id = po.id;
        n := n + 1;
      END IF;
      CONTINUE;
    END IF;
    SELECT id INTO v_acc FROM account
     WHERE ledger_id = c.ledger_id AND code = 'L-OPE-VERS' AND is_active;
    CONTINUE WHEN v_acc IS NULL;
    INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status,
                        initiated_by, initiated_at, origin_account_id, due_date, prepared_at,
                        prepared_by_system, dating_closed_day_ids)
    VALUES (c.operator_id, c.ledger_id, c.operator_id, v_amount, 'BANK_TRANSFER', 'PREPARED',
            payout_system_actor(), clock_timestamp(), v_acc, s.due_date, clock_timestamp(), true,
            s.closed_ids);
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION ops_prepare_due_payouts(timestamptz) FROM PUBLIC;

-- 8. Validation (UNE personne de la plateforme, OP-N378), blocage, déblocage ----------------------
CREATE FUNCTION validate_payout(p_payout uuid, p_actor uuid) RETURNS payout
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  po payout%ROWTYPE; lg ledger%ROWTYPE; v_amount bigint; v_pending uuid; v_lines jsonb; v_tx uuid;
BEGIN
  SELECT * INTO po FROM payout WHERE id = p_payout;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(po.operator_id);
  PERFORM payout_require_platform_admin(p_actor);
  SELECT * INTO lg FROM ledger WHERE id = po.ledger_id;

  PERFORM pg_advisory_xact_lock_shared(hashtextextended('debit-authority:' || po.ledger_id, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('payout-prepare:' || po.ledger_id, 0));
  PERFORM 1 FROM account a
   WHERE a.ledger_id = po.ledger_id AND a.family = 'CLAIM' AND a.owner_party_id IS NOT NULL
   ORDER BY a.id FOR NO KEY UPDATE;
  SELECT * INTO po FROM payout WHERE id = p_payout FOR UPDATE;

  IF po.status <> 'PREPARED' OR lg.funds_model <> 'PLATFORM' THEN
    RAISE EXCEPTION 'Versement : validation impossible depuis %', po.status USING ERRCODE = 'CL098';
  END IF;
  IF lg.scope_type <> 'EVENT' OR NOT payout_closing_done(lg.scope_id) THEN
    RAISE EXCEPTION 'Versement : les six étapes de clôture ne sont pas faites'
      USING ERRCODE = 'CL098';
  END IF;
  -- Montant relu au justificatif : il doit valoir exactement le montant préparé (les lignes soldent
  -- chaque droit). S'il a changé, le passage suivant de la préparation le relit.
  SELECT coalesce(sum(j.amount), 0)::bigint,
         jsonb_agg(jsonb_build_object('account_id', a.id, 'amount', j.amount,
                                      'memo', 'Versement initié') ORDER BY a.id)
    INTO v_amount, v_lines
    FROM operator_payout_justification j
    JOIN account a ON a.ledger_id = j.ledger_id AND a.code = j.account_code
   WHERE j.payout_id = po.id;
  IF v_amount <= 0 OR po.amount <> v_amount THEN
    RAISE EXCEPTION 'Versement préparé de % refusé : justificatif de %', po.amount, v_amount
      USING ERRCODE = 'CL055';
  END IF;
  SELECT id INTO v_pending FROM account
   WHERE ledger_id = po.ledger_id AND code = 'L-VERS-ENCOURS' AND is_active;
  IF v_pending IS NULL THEN
    RAISE EXCEPTION 'Compte des versements en cours absent du grand livre' USING ERRCODE = 'CL001';
  END IF;
  v_tx := post_transaction(po.ledger_id, 'PAYOUT_INITIATED', 'payout:' || po.id || ':validate',
            clock_timestamp(), 'BACKOFFICE',
            v_lines || jsonb_build_array(jsonb_build_object(
              'account_id', v_pending, 'amount', -v_amount, 'memo', 'Versements en cours')),
            CASE WHEN lg.scope_type = 'EVENT' THEN lg.scope_id END, NULL,
            payout_system_actor(), p_actor, NULL, NULL, NULL,
            jsonb_build_object('payout_id', po.id));
  UPDATE payout SET status = 'INITIATED', approved_by = p_actor, initiated_tx_id = v_tx,
                    initiated_at = clock_timestamp()
   WHERE id = po.id
  RETURNING * INTO po;
  RETURN po;
END $$;
REVOKE ALL ON FUNCTION validate_payout(uuid, uuid) FROM PUBLIC;

CREATE FUNCTION block_payout(p_payout uuid, p_reason text, p_actor uuid) RETURNS payout
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE po payout%ROWTYPE; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
BEGIN
  SELECT * INTO po FROM payout WHERE id = p_payout;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(po.operator_id);
  PERFORM payout_require_platform_admin(p_actor);
  IF v_reason IS NULL OR char_length(v_reason) > 500 THEN
    RAISE EXCEPTION 'Blocage : motif de 1 à 500 caractères requis' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO po FROM payout WHERE id = p_payout FOR UPDATE;
  IF po.status <> 'PREPARED' THEN
    RAISE EXCEPTION 'Versement : blocage impossible depuis %', po.status USING ERRCODE = 'CL098';
  END IF;
  UPDATE payout SET status = 'BLOCKED', blocked_reason = v_reason, blocked_by = p_actor
   WHERE id = po.id RETURNING * INTO po;
  RETURN po;
END $$;
REVOKE ALL ON FUNCTION block_payout(uuid, text, uuid) FROM PUBLIC;

CREATE FUNCTION unblock_payout(p_payout uuid, p_actor uuid) RETURNS payout
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE po payout%ROWTYPE;
BEGIN
  SELECT * INTO po FROM payout WHERE id = p_payout;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(po.operator_id);
  PERFORM payout_require_platform_admin(p_actor);
  SELECT * INTO po FROM payout WHERE id = p_payout FOR UPDATE;
  IF po.status <> 'BLOCKED' THEN
    RAISE EXCEPTION 'Versement : déblocage impossible depuis %', po.status USING ERRCODE = 'CL098';
  END IF;
  UPDATE payout SET status = 'PREPARED', blocked_reason = NULL, blocked_by = NULL
   WHERE id = po.id RETURNING * INTO po;
  RETURN po;
END $$;
REVOKE ALL ON FUNCTION unblock_payout(uuid, uuid) FROM PUBLIC;

-- 9. Résultat à deux personnes (ADR-397) ----------------------------------------------------------
-- settle_payout (0089) devient le noyau, accordé à personne ; la fonction publique du même nom
-- refuse tout grand livre PLATFORM. LEGACY : inchangé.
ALTER FUNCTION settle_payout(uuid, text, text, text, uuid) RENAME TO settle_payout_core;
CREATE FUNCTION settle_payout(p_payout uuid, p_outcome text, p_ref text, p_reason text,
                              p_actor uuid)
RETURNS payout LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE po payout%ROWTYPE;
BEGIN
  SELECT * INTO po FROM payout WHERE id = p_payout;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(po.operator_id);
  IF EXISTS (SELECT 1 FROM ledger WHERE id = po.ledger_id AND funds_model = 'PLATFORM') THEN
    RAISE EXCEPTION 'Versement : en modèle plateforme, le résultat est saisi puis validé'
      USING ERRCODE = 'CL098';
  END IF;
  RETURN settle_payout_core(p_payout, p_outcome, p_ref, p_reason, p_actor);
END $$;
REVOKE ALL ON FUNCTION settle_payout(uuid, text, text, text, uuid) FROM PUBLIC;

-- Une saisie à la fois : un rejeu identique rend la ligne ; toute autre saisie est refusée tant
-- que la précédente n'a pas été refusée (reject_payout_result).
CREATE FUNCTION enter_payout_result(p_payout uuid, p_outcome text, p_ref text, p_reason text,
                                    p_actor uuid)
RETURNS payout LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  po payout%ROWTYPE;
  v_ref text := nullif(btrim(coalesce(p_ref, '')), '');
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
BEGIN
  SELECT * INTO po FROM payout WHERE id = p_payout;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(po.operator_id);
  PERFORM payout_require_platform_admin(p_actor);
  IF p_outcome IS NULL OR p_outcome NOT IN ('CONFIRMED', 'FAILED') THEN
    RAISE EXCEPTION 'Résultat requis (CONFIRMED ou FAILED)' USING ERRCODE = 'CL001';
  END IF;
  IF (p_outcome = 'CONFIRMED' AND v_ref IS NULL)
     OR (p_outcome = 'FAILED' AND v_reason IS NULL) THEN
    RAISE EXCEPTION 'Résultat : référence (confirmé) ou motif (échec) requis'
      USING ERRCODE = 'CL001';
  END IF;
  v_ref := CASE p_outcome WHEN 'CONFIRMED' THEN v_ref END;
  v_reason := CASE p_outcome WHEN 'FAILED' THEN v_reason END;
  SELECT * INTO po FROM payout WHERE id = p_payout FOR UPDATE;
  IF po.status <> 'INITIATED'
     OR NOT EXISTS (SELECT 1 FROM ledger WHERE id = po.ledger_id AND funds_model = 'PLATFORM') THEN
    RAISE EXCEPTION 'Versement : saisie d''un résultat impossible (%)', po.status
      USING ERRCODE = 'CL098';
  END IF;
  IF po.result_kind IS NOT NULL THEN
    IF po.result_entered_by = p_actor AND po.result_kind = p_outcome
       AND po.result_ref IS NOT DISTINCT FROM v_ref
       AND po.result_reason IS NOT DISTINCT FROM v_reason THEN
      RETURN po;
    END IF;
    RAISE EXCEPTION 'Versement : un résultat est déjà saisi' USING ERRCODE = 'CL098';
  END IF;
  UPDATE payout SET result_entered_by = p_actor, result_entered_at = clock_timestamp(),
                    result_kind = p_outcome, result_ref = v_ref, result_reason = v_reason,
                    result_entry_no = result_entry_no + 1
   WHERE id = po.id RETURNING * INTO po;
  RETURN po;
END $$;
REVOKE ALL ON FUNCTION enter_payout_result(uuid, text, text, text, uuid) FROM PUBLIC;

-- Refus d'une saisie non validée (ADR-418) : la saisie est effacée et recopiée, avec le motif,
-- dans le journal d'audit (chaîné, ajout seul). Aucune écriture au grand livre. Le verrou de ligne
-- le met en série avec la validation. p_entry_no : numéro de la saisie lue (result_entry_no).
-- p_origin (adresse) et p_request_id : contexte d'audit de la requête (SPEC §13.3), comme 0027.
CREATE FUNCTION reject_payout_result(p_payout uuid, p_reason text, p_entry_no int,
                                     p_actor uuid, p_origin text DEFAULT NULL,
                                     p_request_id uuid DEFAULT NULL) RETURNS payout
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE po payout%ROWTYPE; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
BEGIN
  SELECT * INTO po FROM payout WHERE id = p_payout;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(po.operator_id);
  PERFORM payout_require_platform_admin(p_actor);
  IF v_reason IS NULL OR char_length(v_reason) > 500 THEN
    RAISE EXCEPTION 'Refus : motif de 1 à 500 caractères requis' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO po FROM payout WHERE id = p_payout FOR UPDATE;
  IF po.status <> 'INITIATED' OR po.result_kind IS NULL THEN
    RAISE EXCEPTION 'Versement : aucun résultat à refuser (%)', po.status USING ERRCODE = 'CL098';
  END IF;
  IF p_entry_no IS DISTINCT FROM po.result_entry_no THEN
    RAISE EXCEPTION 'Versement : la saisie à refuser n''est plus celle qui a été lue'
      USING ERRCODE = 'CL098';
  END IF;
  INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id, before,
                         after, origin, request_id)
  VALUES (po.operator_id, p_actor, 'PLATFORM_ADMIN', 'PAYOUT_RESULT_REJECTED', 'payout',
          po.id::text,
          jsonb_build_object('result_kind', po.result_kind, 'result_ref', po.result_ref,
            'result_reason', po.result_reason, 'result_entered_by', po.result_entered_by,
            'result_entered_at', po.result_entered_at, 'result_entry_no', po.result_entry_no),
          jsonb_build_object('reason', v_reason), left(coalesce(p_origin, 'BACKOFFICE'), 200),
          p_request_id);
  UPDATE payout SET result_entered_by = NULL, result_entered_at = NULL, result_kind = NULL,
                    result_ref = NULL, result_reason = NULL
   WHERE id = po.id RETURNING * INTO po;
  RETURN po;
END $$;
REVOKE ALL ON FUNCTION reject_payout_result(uuid, text, int, uuid, text, uuid)
  FROM PUBLIC;

-- La personne qui a saisi ne valide jamais (CL099). Échec : le noyau exige aussi un valideur
-- distinct de celui qui a validé (ou préparé) le versement (ADR-214, CL041).
CREATE FUNCTION validate_payout_result(p_payout uuid, p_entry_no int, p_actor uuid)
RETURNS payout
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE po payout%ROWTYPE;
BEGIN
  SELECT * INTO po FROM payout WHERE id = p_payout;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(po.operator_id);
  PERFORM payout_require_platform_admin(p_actor);
  -- Même ordre de verrous que le noyau : autorité, compte recrédité, puis ligne.
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('debit-authority:' || po.ledger_id, 0));
  PERFORM 1 FROM account WHERE id = po.origin_account_id FOR NO KEY UPDATE;
  SELECT * INTO po FROM payout WHERE id = p_payout FOR UPDATE;
  IF po.status <> 'INITIATED' OR po.result_kind IS NULL
     OR NOT EXISTS (SELECT 1 FROM ledger WHERE id = po.ledger_id AND funds_model = 'PLATFORM') THEN
    RAISE EXCEPTION 'Versement : aucun résultat à valider (%)', po.status USING ERRCODE = 'CL098';
  END IF;
  IF p_entry_no IS DISTINCT FROM po.result_entry_no THEN
    RAISE EXCEPTION 'Versement : la saisie à valider n''est plus celle qui a été lue'
      USING ERRCODE = 'CL098';
  END IF;
  IF po.result_entered_by = p_actor THEN
    RAISE EXCEPTION 'Le résultat ne peut être validé par la personne qui l''a saisi'
      USING ERRCODE = 'CL099';
  END IF;
  RETURN settle_payout_core(po.id, po.result_kind, po.result_ref, po.result_reason, p_actor);
END $$;
REVOKE ALL ON FUNCTION validate_payout_result(uuid, int, uuid) FROM PUBLIC;

-- 10. Lot manuel : LEGACY inchangé ; PLATFORM : la ligne du prestataire est refusée --------------
ALTER FUNCTION create_payout_batch(uuid, uuid, jsonb, uuid, uuid)
  RENAME TO create_payout_batch_core;
CREATE FUNCTION create_payout_batch(p_ledger uuid, p_approval_request uuid, p_lines jsonb,
                                    p_actor uuid, p_approver uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));
  IF EXISTS (SELECT 1 FROM ledger WHERE id = p_ledger AND funds_model = 'PLATFORM')
     AND jsonb_typeof(p_lines) = 'array'
     AND EXISTS (SELECT 1 FROM jsonb_array_elements(p_lines) e
                  WHERE e -> 'beneficiary' = '"OPERATOR"'::jsonb) THEN
    RAISE EXCEPTION 'Versement unique : préparé par le système en modèle plateforme'
      USING ERRCODE = 'CL098';
  END IF;
  RETURN create_payout_batch_core(p_ledger, p_approval_request, p_lines, p_actor, p_approver);
END $$;
REVOKE ALL ON FUNCTION create_payout_batch(uuid, uuid, jsonb, uuid, uuid) FROM PUBLIC;

-- 11. Jours fermés : retrait borné (CL100) --------------------------------------------------------
CREATE FUNCTION closed_day_remove_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  -- Exclusif : attend les préparations en cours, puis les voit.
  PERFORM pg_advisory_xact_lock(hashtextextended('closed-day-calendar', 0));
  IF OLD.on_date < (clock_timestamp() AT TIME ZONE 'UTC')::date
     OR EXISTS (SELECT 1 FROM payout WHERE status IN ('PREPARED', 'BLOCKED')
                   AND dating_closed_day_ids @> ARRAY[OLD.id]) THEN
    RAISE EXCEPTION 'Jour fermé passé ou ayant daté un versement préparé : retrait refusé'
      USING ERRCODE = 'CL100';
  END IF;
  RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION closed_day_remove_guard() FROM PUBLIC;
CREATE TRIGGER closed_day_remove_guard BEFORE DELETE ON closed_day
  FOR EACH ROW EXECUTE FUNCTION closed_day_remove_guard();

-- 12. Redevance liée à un versement (CL101) -------------------------------------------------------
-- Événement LEGACY : aucun versement lié. Événement PLATFORM : PAID exige un versement CONFIRMED au
-- bénéficiaire PLATFORM, du grand livre de l'événement, du même montant, lié à une seule ligne.
CREATE FUNCTION royalty_payout_link_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.payout_id IS DISTINCT FROM OLD.payout_id
     AND NOT (OLD.status <> 'PAID' AND NEW.status = 'PAID') THEN
    RAISE EXCEPTION 'Redevance : le versement ne se lie qu''au paiement' USING ERRCODE = 'CL101';
  END IF;
  -- La clé étrangère ignore la RLS : hors modèle plateforme, aucun versement ne se lie.
  IF NEW.payout_id IS NOT NULL AND NEW.payout_id IS DISTINCT FROM OLD.payout_id
     AND NOT EXISTS (SELECT 1 FROM event WHERE id = NEW.event_id AND funds_model = 'PLATFORM') THEN
    RAISE EXCEPTION 'Redevance : aucun versement lié hors modèle plateforme'
      USING ERRCODE = 'CL101';
  END IF;
  IF NEW.status = 'PAID' AND OLD.status <> 'PAID'
     AND EXISTS (SELECT 1 FROM event WHERE id = NEW.event_id AND funds_model = 'PLATFORM') THEN
    IF NOT EXISTS (
         SELECT 1 FROM payout po
           JOIN ledger l ON l.id = po.ledger_id
           JOIN party pt ON pt.id = po.beneficiary_id
          WHERE po.id = NEW.payout_id AND po.status = 'CONFIRMED' AND pt.kind = 'PLATFORM'
            AND po.operator_id = NEW.operator_id AND l.scope_type = 'EVENT'
            AND l.scope_id = NEW.event_id AND po.amount = NEW.amount_ttc)
       OR EXISTS (SELECT 1 FROM royalty_line x
                   WHERE x.payout_id = NEW.payout_id AND x.id <> NEW.id) THEN
      RAISE EXCEPTION 'Redevance : versement confirmé à la plateforme requis (même événement, '
        'même montant, non lié)' USING ERRCODE = 'CL101';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION royalty_payout_link_guard() FROM PUBLIC;
CREATE TRIGGER royalty_payout_link_guard BEFORE UPDATE ON royalty_line
  FOR EACH ROW EXECUTE FUNCTION royalty_payout_link_guard();

-- royalty_line_transition (0113) reprise entière avec un septième argument : le versement lié au
-- paiement. La signature à six arguments (droits de la plateforme) délègue sans versement.
CREATE FUNCTION royalty_line_transition(p_line uuid, p_action text, p_actor uuid, p_text text,
  p_paid_on date,
                                        p_ref text, p_payout uuid)
RETURNS royalty_line
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  r royalty_line%ROWTYPE;
  v_text text := nullif(btrim(p_text), '');
  v_ref text := nullif(btrim(p_ref), '');
  v_days int;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('VALIDATE', 'BLOCK', 'UNBLOCK', 'CONTEST',
    'CONFIRM_PAYMENT')
     OR p_actor IS NULL THEN
    RAISE EXCEPTION 'Ligne de redevance : action ou auteur invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO r FROM royalty_line WHERE id = p_line FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_action IN ('VALIDATE', 'BLOCK', 'UNBLOCK') THEN
    IF NOT platform_session() THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE =
      'no_data_found'; END IF;
  ELSE
    IF platform_session() THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
      END IF;
    PERFORM assert_tenant(r.operator_id);
  END IF;
  IF v_text IS NOT NULL AND char_length(v_text) NOT BETWEEN 10 AND 500 THEN
    RAISE EXCEPTION 'Ligne de redevance : texte de 10 à 500 caractères' USING ERRCODE = 'CL001';
  END IF;

  -- Échéance passée : la contestation est levée avant toute action.
  IF r.status = 'CONTESTED' AND r.contest_deadline <= v_now THEN
    UPDATE royalty_line SET status = 'TO_VALIDATE', updated_at = v_now WHERE id = r.id RETURNING *
      INTO r;
  END IF;

  IF p_action = 'VALIDATE' THEN
    IF r.status NOT IN ('TO_VALIDATE', 'CONTESTED') THEN
      RAISE EXCEPTION 'Ligne de redevance : validation impossible depuis %', r.status USING ERRCODE
        = 'CL029';
    END IF;
    IF r.status = 'CONTESTED' AND v_text IS NULL THEN
      RAISE EXCEPTION 'Ligne de redevance : note obligatoire pour valider une ligne contestée'
        USING ERRCODE = 'CL001';
    END IF;
    UPDATE royalty_line SET status = 'TO_PAY', validation_note = v_text, updated_at = v_now
     WHERE id = r.id RETURNING * INTO r;
  ELSIF p_action = 'BLOCK' THEN
    IF r.status IN ('PAID', 'BLOCKED') THEN
      RAISE EXCEPTION 'Ligne de redevance : blocage impossible depuis %', r.status USING ERRCODE =
        'CL029';
    END IF;
    IF v_text IS NULL THEN
      RAISE EXCEPTION 'Ligne de redevance : motif obligatoire' USING ERRCODE = 'CL001';
    END IF;
    UPDATE royalty_line SET status = 'BLOCKED', status_before_block = r.status, block_reason =
      v_text,
           updated_at = v_now WHERE id = r.id RETURNING * INTO r;
  ELSIF p_action = 'UNBLOCK' THEN
    IF r.status <> 'BLOCKED' THEN
      RAISE EXCEPTION 'Ligne de redevance : déblocage impossible depuis %', r.status USING ERRCODE
        = 'CL029';
    END IF;
    UPDATE royalty_line SET status = status_before_block, status_before_block = NULL, updated_at =
      v_now
     WHERE id = r.id RETURNING * INTO r;
  ELSIF p_action = 'CONTEST' THEN
    IF r.status NOT IN ('TO_VALIDATE', 'TO_PAY') THEN
      RAISE EXCEPTION 'Ligne de redevance : contestation impossible depuis %', r.status USING
        ERRCODE = 'CL029';
    END IF;
    IF v_text IS NULL THEN
      RAISE EXCEPTION 'Ligne de redevance : motif obligatoire' USING ERRCODE = 'CL001';
    END IF;
    SELECT coalesce((SELECT days FROM royalty_contest_delay WHERE operator_id = r.operator_id), 15)
      INTO v_days;
    UPDATE royalty_line SET status = 'CONTESTED', contest_reason = v_text, contested_at = v_now,
           contest_deadline = v_now + make_interval(days => v_days), updated_at = v_now
     WHERE id = r.id RETURNING * INTO r;
  ELSE  -- CONFIRM_PAYMENT
    IF r.status <> 'TO_PAY' THEN
      RAISE EXCEPTION 'Ligne de redevance : paiement impossible à confirmer depuis %', r.status
        USING ERRCODE = 'CL029';
    END IF;
    IF p_paid_on IS NULL OR v_ref IS NULL OR char_length(v_ref) > 64 THEN
      RAISE EXCEPTION 'Ligne de redevance : date ou référence de paiement invalide' USING ERRCODE =
        'CL001';
    END IF;
    UPDATE royalty_line SET status = 'PAID', paid_on = p_paid_on, payment_reference = v_ref,
      paid_by = p_actor,
           payout_id = p_payout, updated_at = v_now WHERE id = r.id RETURNING * INTO r;
  END IF;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION royalty_line_transition(uuid, text, uuid, text, date, text, uuid)
  FROM PUBLIC;

CREATE OR REPLACE FUNCTION royalty_line_transition(p_line uuid, p_action text, p_actor uuid,
                                                   p_text text, p_paid_on date, p_ref text)
RETURNS royalty_line LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS
  $$ SELECT royalty_line_transition(p_line, p_action, p_actor, p_text, p_paid_on, p_ref,
                                    NULL::uuid) $$;

-- 13. Alerte 48 h (SPEC §12.2, FR-307) : préparés ou bloqués (prepared_at) et initiés
  --------------
CREATE OR REPLACE FUNCTION ops_overdue_payouts(p_age interval)
RETURNS TABLE (payout_id uuid, ledger_id uuid, operator_id uuid, initiated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT p.id, p.ledger_id, p.operator_id, p.initiated_at
    FROM payout p
   WHERE p.status IN ('PREPARED', 'BLOCKED', 'INITIATED')
     AND p.initiated_at < clock_timestamp() - p_age
   ORDER BY p.initiated_at, p.id
$$;
