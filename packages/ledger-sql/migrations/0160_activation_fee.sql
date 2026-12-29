-- Mission AL, WP20 (FR-032 ; ADR-441 ; SPECIFICATION §5.4, §7.8, §7.9) : les frais d'activation,
-- puis la caution de mode C, sont pris sur le premier crédit payé du rattachement.
-- Fichier à faire relire par une personne (argent).
-- Aucun GRANT, aucun rôle nommé : les droits sont dans post-roles.sql (section 33).

SET CONSTRAINTS ALL IMMEDIATE;

-- 1. La marque « premier crédit payé passé » vit sur le rattachement ------------------------------
-- NULL : le premier crédit payé de ce rattachement reste à venir.
ALTER TABLE media_assignment ADD COLUMN activation_settled_at timestamptz;

-- 2. Reprise de l'existant et fermeture des anciennes règles --------------------------------------
-- La RLS forcée cacherait les lignes à un propriétaire sans BYPASSRLS (cas RDS) : elle est levée
-- sous le verrou exclusif de la transaction, puis rétablie (modèles 0146 et 0152).
ALTER TABLE media_assignment NO FORCE ROW LEVEL SECURITY;
ALTER TABLE account NO FORCE ROW LEVEL SECURITY;
ALTER TABLE posting NO FORCE ROW LEVEL SECURITY;
ALTER TABLE journal_transaction NO FORCE ROW LEVEL SECURITY;
ALTER TABLE fee_rule NO FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF row_security_active('public.media_assignment') OR row_security_active('public.account')
     OR row_security_active('public.posting') OR row_security_active('public.journal_transaction')
     OR row_security_active('public.fee_rule') THEN
    RAISE EXCEPTION 'Frais d''activation : la RLS cache encore des lignes' USING ERRCODE = 'CL001';
  END IF;
END $$;

-- Déjà crédité : seul un crédit payé reçu depuis le rattachement compte (ADR-441). Un
-- remplacement prolonge le rattachement de l'ancien bracelet (même portefeuille, même instant).
WITH RECURSIVE chain AS (
  SELECT id, wallet_id, assigned_at, assigned_at AS since FROM media_assignment
  UNION
  SELECT c.id, c.wallet_id, p.assigned_at, p.assigned_at
    FROM chain c
    JOIN media_assignment p ON p.wallet_id = c.wallet_id AND p.release_reason = 'REPLACED'
                           AND p.released_at = c.since
), first AS (
  SELECT id, wallet_id, min(since) AS since FROM chain GROUP BY id, wallet_id
)
UPDATE media_assignment ma SET activation_settled_at = now()
  FROM first f
 WHERE f.id = ma.id
   AND EXISTS (SELECT 1 FROM account a
                 JOIN posting p ON p.account_id = a.id AND p.amount < 0
                 JOIN journal_transaction t ON t.id = p.transaction_id
                WHERE a.wallet_id = f.wallet_id AND a.purpose = 'WALLET_PAID'
                  AND t.type IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER')
                  AND t.recorded_at >= f.since);

-- Toutes les règles de frais de portée EVENT enregistrées avant, jamais appliquées, sont fermées
-- (réponse du porteur). La garde interdit de raccourcir une date de fin déjà posée : levée ici.
ALTER TABLE fee_rule DISABLE TRIGGER fee_rule_guard;
UPDATE fee_rule SET valid_to = greatest(clock_timestamp(), valid_from)
 WHERE scope_type = 'EVENT' AND (valid_to IS NULL OR valid_to > clock_timestamp());
ALTER TABLE fee_rule ENABLE TRIGGER fee_rule_guard;

ALTER TABLE media_assignment FORCE ROW LEVEL SECURITY;
ALTER TABLE account FORCE ROW LEVEL SECURITY;
ALTER TABLE posting FORCE ROW LEVEL SECURITY;
ALTER TABLE journal_transaction FORCE ROW LEVEL SECURITY;
ALTER TABLE fee_rule FORCE ROW LEVEL SECURITY;

-- 3. Une seule règle de frais d'activation en vigueur par événement -------------------------------
CREATE FUNCTION fee_rule_single_activation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('activation-rule:' || NEW.scope_id, 0));
  IF EXISTS (SELECT 1 FROM fee_rule f
              WHERE f.scope_type = 'EVENT' AND f.scope_id = NEW.scope_id
                AND f.payer_purpose = 'WALLET_PAID' AND f.beneficiary_purpose = 'ORG_FFEST'
                AND f.basis = 'PER_MEDIA'
                AND (f.valid_to IS NULL OR (f.valid_to > NEW.valid_from AND f.valid_to > f.valid_from))) THEN
    RAISE EXCEPTION 'Une règle de frais d''activation est déjà en vigueur pour cet événement'
      USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION fee_rule_single_activation() FROM PUBLIC;
CREATE TRIGGER fee_rule_single_activation BEFORE INSERT ON fee_rule
  FOR EACH ROW WHEN (NEW.scope_type = 'EVENT' AND NEW.payer_purpose = 'WALLET_PAID'
    AND NEW.beneficiary_purpose = 'ORG_FFEST' AND NEW.basis = 'PER_MEDIA' AND NEW.valid_to IS NULL)
  EXECUTE FUNCTION fee_rule_single_activation();

-- 4. Verrou et bracelets à payer -----------------------------------------------------------------
-- UN SEUL ORDRE pour tout prélèvement : les bracelets du portefeuille par identifiant croissant,
-- PUIS le verrou consultatif du portefeuille, PUIS les soldes. Un bracelet rattaché entre les deux
-- premières étapes : le bloc est annulé (ses verrous rendus) et recommencé, pour ne jamais prendre
-- un verrou de bracelet après le verrou consultatif. Un bracelet pas encore rattaché peut être tenu
-- avant : aucun autre prélèvement ne l'attend en tenant ceux du portefeuille.
CREATE FUNCTION lock_activation(p_wallet uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_locked uuid[];
BEGIN
  PERFORM assert_tenant(tenant_of_wallet(p_wallet));
  LOOP
    BEGIN
      v_locked := ARRAY(SELECT id FROM media WHERE wallet_id = p_wallet ORDER BY id FOR UPDATE);
      PERFORM pg_advisory_xact_lock(hashtextextended('activation:' || p_wallet, 0));
      IF EXISTS (SELECT 1 FROM media WHERE wallet_id = p_wallet AND id <> ALL (v_locked)) THEN
        RAISE EXCEPTION 'bracelet rattaché pendant le verrouillage' USING ERRCODE = 'CL161';
      END IF;
      RETURN;
    EXCEPTION WHEN SQLSTATE 'CL161' THEN
      NULL;
    END;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION lock_activation(uuid) FROM PUBLIC;

-- Seuls les bracelets utilisables comptent (ADR-441) : bloqué ou perdu, rien n'est pris ni marqué.
-- deposit_amount : caution de mode C à prendre avec les frais ; 0 si le lot n'en a pas, ou si elle
-- est déjà détenue ou DUE (ancienne règle gardée pour elle).
CREATE FUNCTION activation_pending(p_wallet uuid)
RETURNS TABLE (media_id uuid, assignment_seq integer, deposit_amount bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
BEGIN
  PERFORM assert_tenant(tenant_of_wallet(p_wallet));
  RETURN QUERY
    SELECT m.id,
           (SELECT count(*)::int FROM media_assignment a WHERE a.media_id = m.id),
           CASE WHEN b.deposit_mode = 'FROM_BALANCE' AND m.deposit_status NOT IN ('HELD', 'DUE')
                THEN b.deposit_amount ELSE 0 END
      FROM media_assignment ma
      JOIN media m ON m.id = ma.media_id AND m.wallet_id = ma.wallet_id
      LEFT JOIN media_batch b ON b.id = m.batch_id
     WHERE ma.wallet_id = p_wallet AND ma.released_at IS NULL AND ma.activation_settled_at IS NULL
       AND m.status = 'ACTIVE'
     ORDER BY m.id;
END $$;
REVOKE ALL ON FUNCTION activation_pending(uuid) FROM PUBLIC;

-- Le premier crédit payé de ces rattachements est passé : rien ne sera plus pris pour eux.
CREATE FUNCTION settle_activation(p_wallet uuid, p_media uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM assert_tenant(tenant_of_wallet(p_wallet));
  UPDATE media_assignment SET activation_settled_at = clock_timestamp()
   WHERE wallet_id = p_wallet AND media_id = ANY (p_media)
     AND released_at IS NULL AND activation_settled_at IS NULL;
END $$;
REVOKE ALL ON FUNCTION settle_activation(uuid, uuid[]) FROM PUBLIC;

-- 5. Plus aucune caution DUE nouvelle -------------------------------------------------------------
-- Définition reprise de la base ; seul le cas « solde insuffisant » change : une caution déjà DUE le
-- reste, sinon rien n'est marqué.
CREATE OR REPLACE FUNCTION public.take_deposit(p_media uuid, p_money_account uuid DEFAULT NULL::uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE d record; n int; debit_acc uuid;
BEGIN
  PERFORM assert_tenant(tenant_of_media(p_media));   -- cloisonnement : l'objet doit appartenir au prestataire de la session
  SELECT * INTO d FROM deposit_accounts(p_media);
  IF (d.b).deposit_amount = 0 THEN RETURN 'NONE'; END IF;
  IF (d.m).deposit_status = 'HELD' THEN RETURN 'HELD'; END IF;
  IF (d.b).deposit_mode = 'FROM_BALANCE' THEN
    -- seul le solde PAYÉ peut financer une caution (les crédits offerts ne sont pas de l'argent du détenteur)
    IF coalesce(-(SELECT balance FROM account_balance WHERE account_id = d.acc_wallet), 0) < (d.b).deposit_amount THEN
      RETURN CASE WHEN (d.m).deposit_status = 'DUE' THEN 'DUE' ELSE 'NONE' END;
    END IF;
    debit_acc := d.acc_wallet;
  ELSE
    IF p_money_account IS NULL THEN RAISE EXCEPTION 'Caution payée à part : compte d''encaissement requis' USING ERRCODE = 'CL001'; END IF;
    debit_acc := p_money_account;
  END IF;
  SELECT count(*) INTO n FROM media_assignment WHERE media_id = p_media;
  PERFORM post_transaction(d.lg, 'DEPOSIT_TAKEN', 'deposit:' || p_media || ':' || n, now(), 'ONLINE',
    jsonb_build_array(
      jsonb_build_object('account_id', debit_acc, 'amount', (d.b).deposit_amount, 'memo', 'Caution bracelet'),
      jsonb_build_object('account_id', d.acc_deposit, 'amount', -(d.b).deposit_amount, 'memo', 'Caution bracelet')));
  UPDATE media SET deposit_status = 'HELD', deposit_held = (d.b).deposit_amount WHERE id = p_media;
  RETURN 'HELD';
END $function$;

-- 6. Bracelet remplacé ou retrouvé : la marque suit, aucun second prélèvement ---------------------
-- Définition reprise de la base ; seule la colonne activation_settled_at est ajoutée aux deux
-- nouveaux rattachements.
CREATE OR REPLACE FUNCTION public.replace_media(p_old uuid, p_new uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE o media%ROWTYPE; n media%ROWTYPE; bo media_batch%ROWTYPE; bn media_batch%ROWTYPE;
BEGIN
  PERFORM assert_tenant(tenant_of_media(p_old)); PERFORM assert_tenant(tenant_of_media(p_new));   -- cloisonnement : l'objet doit appartenir au prestataire de la session
  SELECT * INTO o FROM media WHERE id = p_old FOR UPDATE;
  SELECT * INTO n FROM media WHERE id = p_new FOR UPDATE;
  IF o.wallet_id IS NULL THEN RAISE EXCEPTION 'L''ancien bracelet n''a pas de portefeuille' USING ERRCODE = 'CL020'; END IF;
  -- Contrôles d'état (revue 2, M5) : on remplace un bracelet en service ou déclaré perdu, par un bracelet neuf
  IF o.status NOT IN ('ACTIVE','SUSPENDED') THEN
    RAISE EXCEPTION 'Remplacement impossible : ancien bracelet %', o.status USING ERRCODE = 'CL020';
  END IF;
  IF n.status NOT IN ('PERSONALIZED','ISSUED') OR n.wallet_id IS NOT NULL OR n.deposit_status <> 'NONE' THEN
    RAISE EXCEPTION 'Le bracelet de remplacement doit être neuf (état %)', n.status USING ERRCODE = 'CL020';
  END IF;
  SELECT * INTO bo FROM media_batch WHERE id = o.batch_id;
  SELECT * INTO bn FROM media_batch WHERE id = n.batch_id;
  IF bn.organizer_id IS DISTINCT FROM bo.organizer_id THEN
    RAISE EXCEPTION 'Le bracelet de remplacement doit appartenir au même organisateur' USING ERRCODE = 'CL020';
  END IF;
  -- La caution suit le détenteur (DB-B2) : elle passe au nouveau bracelet, sinon elle ne pourrait plus être
  -- rendue ni acquise (l'ancien bracelet n'a plus de portefeuille). Même mode exigé pour la rendre correctement.
  IF o.deposit_status = 'HELD' AND bn.deposit_mode IS DISTINCT FROM bo.deposit_mode THEN
    RAISE EXCEPTION 'Caution détenue : le bracelet de remplacement doit venir d''un lot de même mode de caution'
      USING ERRCODE = 'CL020';
  END IF;
  IF o.deposit_status IN ('HELD','DUE') THEN
    UPDATE media SET deposit_status = o.deposit_status, deposit_held = o.deposit_held WHERE id = p_new;
    UPDATE media SET deposit_status = 'NONE', deposit_held = 0 WHERE id = p_old;
  END IF;
  UPDATE media SET status = 'REPLACED', wallet_id = NULL WHERE id = p_old;
  -- Pas d'activation : ni contrôle du mode d'activation, ni préchargement, ni écriture comptable (SPEC §6.1, §7.8)
  IF n.status = 'PERSONALIZED' THEN UPDATE media SET status = 'ISSUED' WHERE id = p_new; END IF;
  UPDATE media SET wallet_id = o.wallet_id, status = 'ACTIVE' WHERE id = p_new;
  -- Un bracelet qui rejoint un portefeuille passe par son verrou d'activation.
  PERFORM pg_advisory_xact_lock(hashtextextended('activation:' || o.wallet_id, 0));
  INSERT INTO media_assignment (operator_id, media_id, wallet_id, currency, token_hash, activation_settled_at)
  SELECT operator_id, id, o.wallet_id, wallet_currency(o.wallet_id), token_hash,
         (SELECT a.activation_settled_at FROM media_assignment a
           WHERE a.media_id = p_old AND a.wallet_id = o.wallet_id AND a.released_at IS NULL)
    FROM media WHERE id = p_new;
  -- Les portefeuilles des autres devises suivent aussi le nouveau bracelet
  INSERT INTO media_assignment (operator_id, media_id, wallet_id, currency, token_hash, activation_settled_at)
  SELECT a.operator_id, p_new, a.wallet_id, a.currency, (SELECT token_hash FROM media WHERE id = p_new),
         a.activation_settled_at
    FROM media_assignment a WHERE a.media_id = p_old AND a.released_at IS NULL AND a.wallet_id <> o.wallet_id;
  UPDATE media_assignment SET released_at = now(), release_reason = 'REPLACED'
   WHERE media_id = p_old AND released_at IS NULL;
END $function$;

-- 7. Motif d'échec BELOW_MINIMUM : crédit PSP encaissé mais sous le minimum ------------------------
ALTER TABLE psp_topup DROP CONSTRAINT psp_topup_failure_reason;
ALTER TABLE psp_topup ADD CONSTRAINT psp_topup_failure_reason CHECK (failure_reason IS NULL OR
  failure_reason = ANY (ARRAY['THREE_DS', 'NO_FINGERPRINT', 'CARD_DAILY_LIMIT', 'LEDGER_STATUS',
    'WALLET_LIMIT', 'MONTHLY_LIMIT', 'WALLET_BLOCKED', 'PERIOD_CLOSED', 'DEBIT_AUTHORITY_EDGE',
    'FEES_EXCEED_AMOUNT', 'ACCOUNT_INACTIVE', 'PSP_FAILED', 'EXPIRED', 'CANCELLED',
    'BELOW_MINIMUM']));

-- Définition reprise de la base ; seul le motif BELOW_MINIMUM est ajouté à la liste admise.
CREATE OR REPLACE FUNCTION public.fail_psp_topup(p_psp_topup uuid, p_reason text, p_paid boolean, p_anomaly_kind text DEFAULT 'PSP_TOPUP_NOT_CREDITED'::text, p_card_fingerprint text DEFAULT NULL::text, p_three_ds text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_operator uuid := psp_session_operator();
  t psp_topup%ROWTYPE;
  v_anomaly uuid;
BEGIN
  IF p_psp_topup IS NULL THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  SELECT * INTO t FROM psp_topup y WHERE y.psp_topup_id = p_psp_topup AND y.operator_id = v_operator
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_reason IS NULL OR p_reason NOT IN (
       'THREE_DS','NO_FINGERPRINT','CARD_DAILY_LIMIT','LEDGER_STATUS','WALLET_LIMIT','MONTHLY_LIMIT',
       'WALLET_BLOCKED','PERIOD_CLOSED','DEBIT_AUTHORITY_EDGE','FEES_EXCEED_AMOUNT',
       'ACCOUNT_INACTIVE','PSP_FAILED','EXPIRED','CANCELLED','BELOW_MINIMUM') THEN
    RAISE EXCEPTION 'Recharge PSP : motif d''échec inconnu' USING ERRCODE = 'CL001';
  END IF;
  IF p_anomaly_kind IS NULL OR p_anomaly_kind NOT IN ('PSP_TOPUP_NOT_CREDITED','PSP_TOPUP_OVER_LIMIT') THEN
    RAISE EXCEPTION 'Recharge PSP : nature d''anomalie inconnue' USING ERRCODE = 'CL001';
  END IF;
  IF p_paid IS NULL THEN
    RAISE EXCEPTION 'Recharge PSP : argent encaissé ou non ?' USING ERRCODE = 'CL001';
  END IF;
  IF t.status = 'SUCCEEDED' THEN
    RAISE EXCEPTION 'Recharge PSP : déjà créditée' USING ERRCODE = 'CL029';
  END IF;
  IF (p_card_fingerprint IS NOT NULL OR p_three_ds IS NOT NULL) AND t.method <> 'CARD' THEN
    RAISE EXCEPTION 'Recharge PSP : empreinte et 3-D Secure ne valent que pour une carte'
      USING ERRCODE = 'CL001';
  END IF;
  IF p_three_ds IS NOT NULL AND p_three_ds NOT IN ('SUCCEEDED','FAILED','NOT_PERFORMED') THEN
    RAISE EXCEPTION 'Recharge PSP : état 3-D Secure inconnu' USING ERRCODE = 'CL001';
  END IF;
  IF t.status = 'PENDING' THEN
    UPDATE psp_topup SET status = 'FAILED', failure_reason = p_reason,
           card_fingerprint = coalesce(p_card_fingerprint, card_fingerprint),
           three_ds = coalesce(p_three_ds, three_ds)
     WHERE psp_topup_id = t.psp_topup_id;
  ELSE
    UPDATE psp_topup SET card_fingerprint = coalesce(p_card_fingerprint, card_fingerprint),
           three_ds = coalesce(p_three_ds, three_ds)
     WHERE psp_topup_id = t.psp_topup_id;
  END IF;
  v_anomaly := t.anomaly_id;
  IF p_paid AND v_anomaly IS NULL THEN
    INSERT INTO anomaly (operator_id, ledger_id, kind, amount, status)
    VALUES (v_operator, t.ledger_id, p_anomaly_kind, t.amount, 'OPEN')
    RETURNING id INTO v_anomaly;
    UPDATE psp_topup SET anomaly_id = v_anomaly WHERE psp_topup_id = t.psp_topup_id;
  END IF;
  RETURN v_anomaly;
END $function$;

-- 8. Frais et caution jamais au-dessus du plafond anonyme de l'événement (ADR-441) ----------------
-- Refusé à l'enregistrement, quel que soit le réglage changé en dernier : règle de frais
-- d'activation, caution ou organisateur d'un lot, création d'un événement, profil ou organisateur
-- d'un événement, psp_fee_bearer (événement, organisateur, prestataire), règle de frais d'une
-- configuration PSP, activation ou réactivation d'une configuration PSP.
-- psp_fee_bearer est lu dans la cascade config_version, comme le calcul réel des recharges. La SPEC
-- (§4.2, ADR-391) le place au contrat : pas encore codé ; la garde suivra le calcul.
-- L'état est jugé maintenant et à chaque date d'effet à venir (réglage, règle, configuration).
--
-- Verrous consultatifs de transaction, pris avant toute lecture de l'état contrôlé :
--   first-credit-cap:operator:<id>   partagé ; exclusif pour un changement du prestataire ;
--   first-credit-cap:organizer:<id>  exclusif.
-- Une écriture de portée événement prend d'abord la ligne de l'événement FOR SHARE : un changement
-- d'organisateur en cours est attendu avant de lire l'organisateur.
-- Place dans l'ordre : après les verrous de ligne de l'écriture (événement, lot, configuration PSP,
-- demande, règle de frais) et les verrous consultatifs « config: », « fee-rule: » et
-- « activation-rule: » ; avant « audit-chain: ». La garde ne fait ensuite que lire : qui la tient
-- ne demande aucune ligne existante. Elle ne croise ni terminal, ni bracelet, ni « activation: », ni
-- « debit-authority: ».
-- READ COMMITTED : chaque lecture faite après le verrou voit la transaction qui l'a rendu.
CREATE FUNCTION lock_first_credit_cap(p_operator uuid, p_organizer uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF p_organizer IS NULL THEN
    PERFORM pg_advisory_xact_lock(
      hashtextextended('first-credit-cap:operator:' || p_operator, 0));
    RETURN;
  END IF;
  PERFORM pg_advisory_xact_lock_shared(
    hashtextextended('first-credit-cap:operator:' || p_operator, 0));
  PERFORM pg_advisory_xact_lock(
    hashtextextended('first-credit-cap:organizer:' || p_organizer, 0));
END $$;
REVOKE ALL ON FUNCTION lock_first_credit_cap(uuid, uuid) FROM PUBLIC;

CREATE FUNCTION assert_first_credit_under_cap(p_event uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  e record;
  r record;
  v_cap bigint;
  v_deposit bigint;
  v_at timestamptz;
  v_due bigint;
  v_gross bigint;
  v_pay bigint;
  v_fee bigint;
  v_bearer text;
  v_now timestamptz := clock_timestamp();
BEGIN
  SELECT * INTO e FROM event WHERE id = p_event;
  IF NOT FOUND OR e.status::text NOT IN ('DRAFT', 'LIVE') THEN RETURN; END IF;
  SELECT least(unidentified_max_balance, unidentified_monthly_limit) INTO v_cap
    FROM jurisdiction_profile WHERE id = e.jurisdiction_id;
  IF v_cap IS NULL THEN RETURN; END IF;
  v_deposit := coalesce((SELECT max(deposit_amount) FROM media_batch
                          WHERE organizer_id = e.organizer_id
                            AND (event_id IS NULL OR event_id = p_event)
                            AND deposit_mode = 'FROM_BALANCE' AND status::text <> 'CLOSED'), 0);
  -- Maintenant, puis chaque date à venir où un réglage, une règle ou une configuration prend effet.
  FOR v_at IN
    SELECT v_now
    UNION
    SELECT valid_from FROM config_version
     WHERE valid_from > v_now
       AND ((scope_type = 'EVENT' AND scope_id = p_event)
         OR (scope_type = 'ORGANIZER' AND scope_id = e.organizer_id)
         OR (scope_type = 'OPERATOR' AND scope_id = e.operator_id))
    UNION
    SELECT valid_from FROM fee_rule
     WHERE valid_from > v_now
       AND ((scope_type = 'EVENT' AND scope_id = p_event)
         OR (scope_type = 'PSP_CONFIGURATION' AND scope_id IN
              (SELECT psp_configuration_id FROM psp_configuration
                WHERE organizer_id = e.organizer_id)))
    UNION
    SELECT valid_from FROM psp_configuration
     WHERE organizer_id = e.organizer_id AND valid_from > v_now
  LOOP
    v_due := v_deposit + coalesce((SELECT fixed_amount FROM fee_rule
        WHERE scope_type = 'EVENT' AND scope_id = p_event
          AND payer_purpose = 'WALLET_PAID' AND beneficiary_purpose = 'ORG_FFEST'
          AND basis = 'PER_MEDIA' AND valid_from <= v_at
          AND (valid_to IS NULL OR valid_to > v_at)
        ORDER BY version DESC LIMIT 1), 0);
    CONTINUE WHEN v_due = 0;
    v_gross := v_due;
    -- Cascade : par niveau, la dernière version en vigueur ; le niveau le plus précis qui porte la
    -- clé l'emporte (CascadeService).
    SELECT v.settings ->> 'psp_fee_bearer' INTO v_bearer
      FROM (SELECT DISTINCT ON (scope_type) scope_type, settings FROM config_version
             WHERE valid_from <= v_at
               AND ((scope_type = 'EVENT' AND scope_id = p_event)
                 OR (scope_type = 'ORGANIZER' AND scope_id = e.organizer_id)
                 OR (scope_type = 'OPERATOR' AND scope_id = e.operator_id))
             ORDER BY scope_type, valid_from DESC, version DESC) v
     WHERE v.settings ? 'psp_fee_bearer'
     ORDER BY array_position(ARRAY['EVENT', 'ORGANIZER', 'OPERATOR'], v.scope_type::text)
     LIMIT 1;
    IF v_bearer = 'CUSTOMER' THEN
      -- Toute configuration active de l'organisateur : le choix par événement et le défaut peuvent
      -- changer ensuite sans repasser par la garde.
      FOR r IN
        SELECT DISTINCT ON (c.psp_configuration_id)
               f.rate_bps, f.fixed_amount, f.min_amount, f.max_amount
          FROM psp_configuration c JOIN fee_rule f
            ON f.scope_type = 'PSP_CONFIGURATION' AND f.scope_id = c.psp_configuration_id
         WHERE c.organizer_id = e.organizer_id AND c.status::text = 'ACTIVE'
           AND c.valid_from <= v_at AND (c.valid_until IS NULL OR c.valid_until > v_at)
           AND f.basis = 'TOPUP_AMOUNT' AND f.valid_from <= v_at
           AND (f.valid_to IS NULL OR f.valid_to > v_at)
         ORDER BY c.psp_configuration_id, f.version DESC
      LOOP
        v_pay := v_due;
        FOR i IN 1..64 LOOP
          v_fee := round(v_pay * coalesce(r.rate_bps, 0) / 10000.0) + coalesce(r.fixed_amount, 0);
          v_fee := greatest(v_fee, coalesce(r.min_amount, v_fee));
          v_fee := least(v_fee, coalesce(r.max_amount, v_fee));
          EXIT WHEN v_pay - v_fee >= v_due;
          v_pay := v_pay + (v_due - (v_pay - v_fee));
        END LOOP;
        v_gross := greatest(v_gross, v_pay);
      END LOOP;
    END IF;
    IF v_gross > v_cap THEN
      RAISE EXCEPTION 'Frais d''activation et caution au-dessus du plafond anonyme de l''événement'
        USING ERRCODE = 'CL160';
    END IF;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION assert_first_credit_under_cap(uuid) FROM PUBLIC;

-- Verrouille, puis contrôle chaque événement touché. Un changement d'organisateur ou de prestataire
-- ne parcourt que les événements DRAFT ou LIVE qui ont des frais d'activation ou une caution.
CREATE FUNCTION first_credit_cap_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_event uuid;
  v_only uuid;
  v_operator uuid;
  v_organizer uuid;
BEGIN
  IF TG_TABLE_NAME = 'event' THEN
    PERFORM lock_first_credit_cap(NEW.operator_id, NEW.organizer_id);
    PERFORM assert_first_credit_under_cap(NEW.id);
    RETURN NULL;
  ELSIF TG_TABLE_NAME = 'config_version' THEN
    -- Une version qui garde le psp_fee_bearer de la précédente du niveau ne change rien.
    IF (NEW.settings ->> 'psp_fee_bearer') IS NOT DISTINCT FROM
       (SELECT settings ->> 'psp_fee_bearer' FROM config_version
         WHERE scope_type = NEW.scope_type AND scope_id = NEW.scope_id AND version < NEW.version
         ORDER BY version DESC LIMIT 1) THEN
      RETURN NULL;
    END IF;
  END IF;
  IF TG_TABLE_NAME = 'media_batch' THEN
    v_operator := NEW.operator_id;
    v_organizer := NEW.organizer_id;
    v_only := NEW.event_id;
    IF v_only IS NOT NULL THEN
      PERFORM 1 FROM event WHERE id = v_only FOR SHARE;
    END IF;
  ELSIF TG_TABLE_NAME = 'psp_configuration' THEN
    v_operator := NEW.operator_id;
    v_organizer := NEW.organizer_id;
  ELSIF NEW.scope_type = 'EVENT' THEN
    v_only := NEW.scope_id;
    SELECT operator_id, organizer_id INTO v_operator, v_organizer
      FROM event WHERE id = v_only FOR SHARE;
  ELSIF NEW.scope_type = 'ORGANIZER' THEN
    v_operator := NEW.operator_id;
    v_organizer := NEW.scope_id;
  ELSIF NEW.scope_type = 'OPERATOR' THEN
    v_operator := NEW.scope_id;
  ELSE -- règle de frais PSP_CONFIGURATION ; l'organisateur d'une configuration ne change pas
    SELECT operator_id, organizer_id INTO v_operator, v_organizer
      FROM psp_configuration WHERE psp_configuration_id = NEW.scope_id;
  END IF;
  PERFORM lock_first_credit_cap(v_operator, v_organizer);
  FOR v_event IN
    SELECT e.id FROM event e
     WHERE e.operator_id = v_operator
       AND (v_organizer IS NULL OR e.organizer_id = v_organizer)
       AND (v_only IS NULL OR e.id = v_only)
       AND e.status::text IN ('DRAFT', 'LIVE')
       AND (EXISTS (SELECT 1 FROM fee_rule f WHERE f.scope_type = 'EVENT' AND f.scope_id = e.id
                       AND f.payer_purpose = 'WALLET_PAID' AND f.beneficiary_purpose = 'ORG_FFEST'
                       AND f.basis = 'PER_MEDIA'
                       AND (f.valid_to IS NULL OR f.valid_to > clock_timestamp()))
         OR EXISTS (SELECT 1 FROM media_batch b WHERE b.organizer_id = e.organizer_id
                       AND (b.event_id IS NULL OR b.event_id = e.id)
                       AND b.deposit_mode = 'FROM_BALANCE' AND b.deposit_amount > 0
                       AND b.status::text <> 'CLOSED'))
     ORDER BY e.id
  LOOP PERFORM assert_first_credit_under_cap(v_event); END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION first_credit_cap_guard() FROM PUBLIC;
CREATE TRIGGER first_credit_cap_fee AFTER INSERT ON fee_rule
  FOR EACH ROW WHEN (NEW.scope_type = 'PSP_CONFIGURATION' OR (NEW.scope_type = 'EVENT'
    AND NEW.payer_purpose = 'WALLET_PAID' AND NEW.beneficiary_purpose = 'ORG_FFEST'
    AND NEW.basis = 'PER_MEDIA' AND NEW.valid_to IS NULL))
  EXECUTE FUNCTION first_credit_cap_guard();
CREATE TRIGGER first_credit_cap_batch
  AFTER INSERT OR UPDATE OF deposit_amount, deposit_mode, event_id, organizer_id ON media_batch
  FOR EACH ROW WHEN (NEW.deposit_mode = 'FROM_BALANCE' AND NEW.deposit_amount > 0)
  EXECUTE FUNCTION first_credit_cap_guard();
CREATE TRIGGER first_credit_cap_event AFTER UPDATE OF jurisdiction_id, organizer_id ON event
  FOR EACH ROW WHEN (OLD.jurisdiction_id IS DISTINCT FROM NEW.jurisdiction_id
    OR OLD.organizer_id IS DISTINCT FROM NEW.organizer_id)
  EXECUTE FUNCTION first_credit_cap_guard();
CREATE TRIGGER first_credit_cap_event_created AFTER INSERT ON event
  FOR EACH ROW EXECUTE FUNCTION first_credit_cap_guard();
CREATE TRIGGER first_credit_cap_config AFTER INSERT ON config_version
  FOR EACH ROW WHEN (NEW.scope_type IN ('OPERATOR', 'ORGANIZER', 'EVENT'))
  EXECUTE FUNCTION first_credit_cap_guard();
CREATE TRIGGER first_credit_cap_psp AFTER UPDATE OF status ON psp_configuration
  FOR EACH ROW WHEN (NEW.status = 'ACTIVE' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION first_credit_cap_guard();
