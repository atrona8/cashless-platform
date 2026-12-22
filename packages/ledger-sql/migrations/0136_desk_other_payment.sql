-- 0136 : achat « Autre » (UV payées hors du système), base de données. Mission RS, lot WP03
-- (repris de la mission C, lot WP01) ; ADR-351, ADR-352, ADR-411 ; FR-102 à FR-108, NFR-001,
-- C-001, C-002, C-005, C-006, SC-002 ; écarts E1 à E4 de interfaces-guichet.md §0.
-- FICHIER A FAIRE RELIRE PAR UNE PERSONNE (post_transaction, gardes de l'argent) : l'agent qui l'a
-- écrit ne le relit pas.
-- Un grand livre LEGACY n'exécute aucune requête de plus et ne change pas d'un octet de résultat.
-- 1. journal_transaction_type_check : + TOPUP_OTHER en dernière position (NOT VALID, depuis 0107).
--    journal_transaction_check2 inchangée : TOPUP_OTHER n'est pas réservé au back-office.
-- 2. post_transaction : dernière définition 0110 (garde 5 de la caution comprise), reprise mot à
-- mot.
--    Changent seulement : refus CL093 (TOPUP_OTHER hors PLATFORM ou hors source ONLINE, avant toute
--    insertion), blocage CLOSING, garde 3, garde 2, garde 5, chacune + TOPUP_OTHER.
-- 3. check_wallet_limits : dernière définition (schéma, search_path posé ensuite), + TOPUP_OTHER
-- dans
--    les trois listes (plafond de solde, plafond mensuel : condition et total). Sans elle l'achat
--    « Autre » échapperait aux plafonds (FR-106).
-- 4. issuance_coverage : dernière définition 0110, + TOPUP_OTHER avec TOPUP et TOPUP_CASH.
-- 5. account_purpose_guard : dernière définition 0036, + OTHER_PAYMENT interdit en création
-- directe.
-- 6. ensure_other_payment_account : comptes A-AUTRE-<moyen> créés à la demande (PLATFORM
-- seulement).
-- 7. event : deux seuils (preuve 10 000, superviseur 50 000), lus à l'écriture de other_payment.
-- 8. other_payment : table, RLS du prestataire, immuabilité (sauf loss_tx_id, posé une fois), garde
--    BEFORE INSERT (CL094, CL095, session OPEN, rôle de superviseur revérifié en base :
--    renforcement), fonction d'écriture record_other_payment.
-- Aucun SQLSTATE hors CL093, CL094 et CL095 ; aucun GRANT ni nom de rôle (WP05, post-roles.sql).
-- La présence d'une photo quand proof_kind = PHOTO n'est pas contrôlée ici (WP05, contrôle
-- différé).

SET CONSTRAINTS ALL IMMEDIATE;

-- 1. Types d'écriture -----------------------------------------------------------------------------
ALTER TABLE journal_transaction DROP CONSTRAINT journal_transaction_type_check;
ALTER TABLE journal_transaction ADD CONSTRAINT journal_transaction_type_check CHECK (type IN (
  'TOPUP', 'TOPUP_CASH', 'PROMO_CREDIT', 'PROMO_EXPIRY', 'ACTIVATION_FEE', 'DEPOSIT_TAKEN',
  'DEPOSIT_REFUNDED', 'DEPOSIT_FORFEITED', 'PURCHASE', 'REVERSAL', 'PITCH_FEE', 'OPERATOR_FEE',
  'PLATFORM_FEE', 'ANOMALY_RESOLUTION', 'CASH_CLOSE', 'CASH_DEPOSIT', 'PSP_SETTLEMENT',
  'CHARGEBACK', 'WALLET_REFUND', 'BREAKAGE', 'PAYOUT_INITIATED', 'PAYOUT_CONFIRMED',
  'PAYOUT_FAILED', 'ADJUSTMENT', 'MERCHANT_DEBT_TRANSFER', 'BREAKAGE_REVERSAL',
  'DESK_DEBT_TO_OPERATOR', 'TOPUP_OTHER')) NOT VALID;

-- 2. post_transaction -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION post_transaction(p_ledger uuid, p_type text, p_key text, p_occurred timestamptz,
                                 p_source text, p_lines jsonb, p_event uuid DEFAULT NULL,
                                 p_reverses uuid DEFAULT NULL, p_created_by uuid DEFAULT NULL,
                                 p_approved_by uuid DEFAULT NULL, p_config_version uuid DEFAULT NULL,
                                 p_device uuid DEFAULT NULL, p_media uuid DEFAULT NULL,
                                 p_metadata jsonb DEFAULT '{}')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
-- Codes SQLSTATE propres (traduits un à un en ProblemCode par l'API, voir SPECIFICATION §5.7) :
--   CL001 VALIDATION_FAILED   CL002 IDEMPOTENCY_KEY_REUSED   CL003 LEDGER_LOCKED   CL004 EVENT_CLOSING
--   CL005 PERIOD_CLOSED       CL006 DEBIT_AUTHORITY_EDGE     CL007 INSUFFICIENT_FUNDS
--   CL008 WALLET_LIMIT_EXCEEDED (check_wallet_limits)        CL009 MONTHLY_TOPUP_LIMIT_EXCEEDED
DECLARE
  tx uuid; lg ledger%ROWTYPE; h text; existing_hash text;
  n int; s bigint; bad text; r record;
  v_conv uuid; v_net bigint; v_deb bigint; v_touch boolean; v_wal bigint; v_cash bigint;
  v_credit bigint; v_orig_type text; v_orig_net bigint; v_group_net bigint;
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));   -- cloisonnement : l'objet doit appartenir au prestataire de la session
  -- Garde EDGE_SYNC (0060, liste d'autorisation sur la CONNEXION, voir l'en-tête de la migration) : échec fermé.
  IF p_source = 'EDGE_SYNC' AND NOT (session_user = current_user OR session_user = 'cashless_edge') THEN
    RAISE EXCEPTION 'Source EDGE_SYNC réservée aux enveloppes de la passerelle' USING ERRCODE = '42501';
  END IF;
  -- 0104 (mission B, ADR-302/ADR-307) : plus aucune écriture de remboursement de solde ni d'annulation de casse,
  -- par aucune source, à aucun statut du grand livre. Avant toute lecture de verrou et toute écriture.
  IF p_type IN ('WALLET_REFUND','BREAKAGE_REVERSAL') THEN
    RAISE EXCEPTION 'Type d''écriture retiré : % (ADR-302)', p_type USING ERRCODE = 'CL001';
  END IF;
  -- 1. Validation du contenu (avant tout verrou)
  SELECT count(*), coalesce(sum((l->>'amount')::bigint),0),
         bool_or((l->>'amount')::bigint = 0)::text
    INTO n, s, bad FROM jsonb_array_elements(p_lines) l;
  IF n < 2 OR s <> 0 OR bad = 'true' THEN
    RAISE EXCEPTION 'Lignes invalides : % lignes, somme %, montant nul : %', n, s, bad USING ERRCODE = 'CL001';
  END IF;
  -- Empreinte de la requête (revue 2, M7) : tout ce qui change le sens de l'écriture, pas seulement les lignes
  h := encode(sha256(convert_to(concat_ws('|', p_type, p_event, p_reverses, p_device, p_media, p_lines::text), 'UTF8')), 'hex');
  -- Verrou PARTAGÉ d'autorité de débit (en mémoire, compatible entre écritures concurrentes) :
  -- une bascule CENTRAL <-> EDGE (verrou exclusif) attend la fin des écritures en vol, et aucune ne démarre pendant.
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('debit-authority:' || p_ledger, 0));

  -- 2. Idempotence, sûre en concurrence
  SELECT * INTO lg FROM ledger WHERE id = p_ledger;
  IF NOT FOUND THEN RAISE EXCEPTION 'Grand livre inconnu' USING ERRCODE = 'no_data_found'; END IF;
  -- 0136 (mission RS, WP03, ADR-351, E3) : l'achat « Autre » n'existe qu'en modèle PLATFORM et en
  -- ligne ; refusé avant toute insertion (aucune écriture, aucun verrou de solde).
  IF p_type = 'TOPUP_OTHER' AND (lg.funds_model <> 'PLATFORM' OR p_source <> 'ONLINE') THEN
    RAISE EXCEPTION 'Achat « Autre » non admis' USING ERRCODE = 'CL093';
  END IF;
  INSERT INTO journal_transaction (operator_id, ledger_id, event_id, type, idempotency_key, request_hash,
                                   occurred_at, source, reverses_id, created_by, approved_by,
                                   config_version_id, device_id, media_id, metadata)
       VALUES (lg.operator_id, p_ledger, p_event, p_type, p_key, h,
               p_occurred, p_source, p_reverses, p_created_by, p_approved_by,
               p_config_version, p_device, p_media, coalesce(p_metadata, '{}'))
  ON CONFLICT (ledger_id, idempotency_key) DO NOTHING
  RETURNING id INTO tx;
  IF tx IS NULL THEN
    SELECT id, request_hash INTO tx, existing_hash
      FROM journal_transaction WHERE ledger_id = p_ledger AND idempotency_key = p_key;
    IF existing_hash <> h THEN
      RAISE EXCEPTION 'Clé % déjà utilisée avec un contenu différent', p_key USING ERRCODE = 'CL002';
    END IF;
    RETURN tx;                                      -- rejeu identique : on renvoie l'existant
  END IF;

  -- 3. État du grand livre et période
  -- Grand livre verrouillé : fermé à toute écriture, sans exception (0104, D3 ; OP-N222 pour la contestation tardive).
  IF lg.status = 'LOCKED' THEN
    RAISE EXCEPTION 'Grand livre verrouillé' USING ERRCODE = 'CL003';
  END IF;
  IF lg.status = 'CLOSING' AND p_source = 'ONLINE'
     AND p_type IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER','PURCHASE') THEN
    RAISE EXCEPTION 'Événement en clôture : % refusé', p_type USING ERRCODE = 'CL004';
  END IF;
  -- 0107 (mission J, ADR-313) : passage en créance sur le prestataire (dette du guichet). Réservé
  -- au modèle
  -- PLATFORM et à la date d'ouverture ; deux personnes et BACKOFFICE : contraintes de
  -- journal_transaction.
  IF p_type = 'DESK_DEBT_TO_OPERATOR' THEN
    IF lg.funds_model <> 'PLATFORM' THEN
      RAISE EXCEPTION 'Passage en créance : grand livre hors modèle plateforme'
        USING ERRCODE = 'CL001';
    END IF;
    IF clock_timestamp() < desk_debt_writeoff_open_at(p_ledger) THEN
      RAISE EXCEPTION 'Passage en créance ouvert le %', desk_debt_writeoff_open_at(p_ledger)
        USING ERRCODE = 'CL019';
    END IF;
  END IF;
  IF lg.locked_until IS NOT NULL AND p_occurred <= lg.locked_until THEN
    RAISE EXCEPTION 'Période close jusqu''au %', lg.locked_until USING ERRCODE = 'CL005';
  END IF;
  -- Passerelle locale isolée : elle seule débite les portefeuilles ; le central n'accepte que les crédits
  IF lg.debit_authority = 'EDGE' AND p_source <> 'EDGE_SYNC' AND EXISTS (
       SELECT 1 FROM jsonb_array_elements(p_lines) l JOIN account a ON a.id = (l->>'account_id')::uuid
        WHERE (l->>'amount')::bigint > 0 AND a.purpose IN ('WALLET_PAID','WALLET_PROMO')) THEN
    RAISE EXCEPTION 'Débit de portefeuille refusé : autorité détenue par la passerelle locale' USING ERRCODE = 'CL006';
  END IF;

  -- 3b. Tous les comptes doivent appartenir au grand livre et être actifs
  SELECT string_agg(l->>'account_id', ', ') INTO bad
    FROM jsonb_array_elements(p_lines) l
    LEFT JOIN account a ON a.id = (l->>'account_id')::uuid AND a.ledger_id = p_ledger AND a.is_active
   WHERE a.id IS NULL;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Compte inconnu, inactif ou d''un autre grand livre : %', bad USING ERRCODE = 'CL001'; END IF;

  -- 4. Verrouillage des soldes dans un ordre stable (évite les interblocages)
  --    (les comptes "hot" sont exclus : ni cache, ni verrou)
  INSERT INTO account_balance (account_id, operator_id)
       SELECT DISTINCT a.id, lg.operator_id
         FROM jsonb_array_elements(p_lines) l JOIN account a ON a.id = (l->>'account_id')::uuid
        WHERE NOT a.hot
  ON CONFLICT (account_id) DO NOTHING;
  PERFORM 1 FROM account_balance
    WHERE account_id IN (SELECT (l->>'account_id')::uuid FROM jsonb_array_elements(p_lines) l)
    ORDER BY account_id FOR UPDATE;

  -- 5. Lignes, dans l'ordre fourni
  INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount, fee_rule_id, memo)
       SELECT lg.operator_id, p_ledger, tx, ord, (l->>'account_id')::uuid, (l->>'amount')::bigint,
              (l->>'fee_rule_id')::uuid, l->>'memo'
         FROM jsonb_array_elements(p_lines) WITH ORDINALITY AS t(l, ord);

  -- 6. Soldes en cache mis à jour par compte (montant agrégé) puis contrôle du sens
  FOR r IN
    WITH d AS (SELECT account_id, sum(amount) AS delta, max(id) AS last_id
                 FROM posting WHERE transaction_id = tx GROUP BY account_id)
    UPDATE account_balance ab SET balance = ab.balance + d.delta, last_posting_id = d.last_id
      FROM d WHERE ab.account_id = d.account_id
    RETURNING ab.account_id, ab.balance
  LOOP
    PERFORM 1 FROM account a
      WHERE a.id = r.account_id
        AND (a.allow_negative OR (a.normal_side = 'D' AND r.balance >= 0) OR (a.normal_side = 'C' AND r.balance <= 0));
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Solde interdit sur % (solde %)',
        (SELECT code FROM account WHERE id = r.account_id), r.balance USING ERRCODE = 'CL007';
    END IF;
  END LOOP;
  -- 6b. Garde de conversion (0107, mission J, ADR-313), grands livres PLATFORM seulement : un seul
  -- IF en tête,
  -- aucune requête pour un grand livre LEGACY. Place : après l'insertion des lignes et le contrôle
  -- CL007, avant
  -- les plafonds (une écriture incomplète est refusée avant tout calcul de plafond). Convention de
  -- signe :
  -- montant > 0 = débit, < 0 = crédit. Les gardes 1 et 3 se lisent dans p_lines (en mémoire) ; la
  -- seule
  -- recherche est l'identifiant de C-CONVERSION (clé unique), la garde 2 lit les comptes
  -- WALLET_PAID.
  IF lg.funds_model = 'PLATFORM' THEN
    SELECT a.id INTO v_conv FROM account a WHERE a.ledger_id = p_ledger AND a.code = 'C-CONVERSION';
    -- Un grand livre PLATFORM sans C-CONVERSION (v_conv nul) : rien ne le touche, la garde 2 refuse
    -- toute UV.
    SELECT coalesce(sum((l->>'amount')::bigint)
                    FILTER (WHERE (l->>'account_id')::uuid = v_conv), 0),
           coalesce(sum((l->>'amount')::bigint) FILTER (WHERE (l->>'account_id')::uuid = v_conv
                                                         AND (l->>'amount')::bigint > 0), 0),
           coalesce(bool_or((l->>'account_id')::uuid = v_conv), false)
      INTO v_net, v_deb, v_touch FROM jsonb_array_elements(p_lines) l;
    -- Garde 3 : seuls TOPUP, TOPUP_CASH et REVERSAL touchent C-CONVERSION.
    IF v_touch AND p_type NOT IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER', 'REVERSAL') THEN
      RAISE EXCEPTION 'Conversion en UV : écriture incomplète (type % interdit sur C-CONVERSION)',
        p_type USING ERRCODE = 'CL001';
    END IF;
    -- Garde 1 : C-CONVERSION est soldé à la fin de la transaction.
    IF v_net <> 0 THEN
      RAISE EXCEPTION 'Conversion en UV : écriture incomplète (C-CONVERSION non soldé)'
        USING ERRCODE = 'CL001';
    END IF;
    -- Garde 2 : aucune UV d'achat (crédit WALLET_PAID) sans l'argent converti dans la même
    -- transaction.
    IF p_type IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER') THEN
      SELECT coalesce(sum(-(l->>'amount')::bigint) FILTER (WHERE a.purpose = 'WALLET_PAID'
                                                            AND (l->>'amount')::bigint < 0), 0),
             coalesce(sum((l->>'amount')::bigint) FILTER (WHERE a.family = 'ASSET'
                                                           AND (l->>'amount')::bigint > 0), 0)
        INTO v_wal, v_cash
        FROM jsonb_array_elements(p_lines) l JOIN account a ON a.id = (l->>'account_id')::uuid;
      IF v_wal <> v_deb THEN
        RAISE EXCEPTION 'Conversion en UV : écriture incomplète (UV sans conversion)'
          USING ERRCODE = 'CL001';
      END IF;
      -- Renforcement (ajout à interfaces.md §1.4, signalé) : l'argent converti est entré dans un
      -- compte
      -- d'argent (famille ASSET) de la même transaction ; sans lui, la conversion serait de façade.
      IF v_deb > v_cash THEN
        RAISE EXCEPTION 'Conversion en UV : écriture incomplète (UV sans argent reçu)'
          USING ERRCODE = 'CL001';
      END IF;
    END IF;
    -- Garde 5 (0110, revue post-fusion I2, OP-N242 levé) : hors achat d'UV, aucune écriture ne
    -- crédite net les portefeuilles payés (ADJUSTMENT, ANOMALY_RESOLUTION, etc. : CL001). Un transfert
    -- entre portefeuilles (net nul) et un débit restent permis. Une contre-passation ne rend que ce
    -- que l'original a débité : le net cumulé (original et toutes ses contre-passations) ne descend
    -- pas sous le net de l'original quand celui-ci était un crédit (achat d'UV), ni sous zéro sinon.
    IF p_type NOT IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER') THEN
      SELECT coalesce(sum(-(l->>'amount')::bigint), 0) INTO v_credit
        FROM jsonb_array_elements(p_lines) l JOIN account a ON a.id = (l->>'account_id')::uuid
       WHERE a.purpose = 'WALLET_PAID';
      -- Caution rendue sur le solde (DEPOSIT_REFUNDED, mode FROM_BALANCE) : retour de ce que
      -- DEPOSIT_TAKEN a prélevé sur le même portefeuille ; le net cumulé des cautions de chaque
      -- portefeuille crédité reste un débit (>= 0).
      IF v_credit > 0 AND p_type = 'DEPOSIT_REFUNDED' THEN
        PERFORM 1 FROM jsonb_array_elements(p_lines) l
          JOIN account a ON a.id = (l->>'account_id')::uuid AND a.purpose = 'WALLET_PAID'
         WHERE (SELECT coalesce(sum(p.amount), 0) FROM posting p
                  JOIN journal_transaction t ON t.id = p.transaction_id
                 WHERE p.account_id = a.id
                   AND t.type IN ('DEPOSIT_TAKEN', 'DEPOSIT_REFUNDED')) < 0;
        IF FOUND THEN
          RAISE EXCEPTION 'Conversion en UV : écriture incomplète (caution rendue au-delà de la caution prélevée)'
            USING ERRCODE = 'CL001';
        END IF;
        v_credit := 0;
      END IF;
      IF v_credit > 0 AND p_type <> 'REVERSAL' THEN
        RAISE EXCEPTION 'Conversion en UV : écriture incomplète (UV sans conversion, type %)', p_type
          USING ERRCODE = 'CL001';
      END IF;
      IF v_credit > 0 THEN                       -- REVERSAL : borne par l'original
        SELECT o.type INTO v_orig_type FROM journal_transaction o WHERE o.id = p_reverses;
        SELECT coalesce(sum(p.amount), 0) INTO v_orig_net
          FROM posting p JOIN account a ON a.id = p.account_id AND a.purpose = 'WALLET_PAID'
         WHERE p.transaction_id = p_reverses;
        SELECT coalesce(sum(p.amount), 0) INTO v_group_net
          FROM posting p JOIN account a ON a.id = p.account_id AND a.purpose = 'WALLET_PAID'
          JOIN journal_transaction t ON t.id = p.transaction_id
         WHERE t.id = p_reverses OR t.reverses_id = p_reverses;
        IF v_orig_type IS NULL OR v_group_net < least(v_orig_net, 0) THEN
          RAISE EXCEPTION 'Conversion en UV : écriture incomplète (contre-passation au-delà de l''original)'
            USING ERRCODE = 'CL001';
        END IF;
      END IF;
    END IF;
  END IF;
  -- 7. Plafonds réglementaires sur les portefeuilles crédités (profil de législation du grand livre)
  PERFORM check_wallet_limits(p_ledger, tx, p_type, p_occurred);
  RETURN tx;
END $$;

-- 3. check_wallet_limits --------------------------------------------------------------------------
-- Dernière définition : schema_grand_livre_cashless.sql (SECURITY DEFINER), search_path posé
-- ensuite
-- à « public, pg_temp » (état de la base migrée). Corps repris, seules les listes de types
-- changent.
CREATE OR REPLACE FUNCTION check_wallet_limits(p_ledger uuid, p_tx uuid, p_type text,
                                               p_occurred timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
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
       AND r.paid_balance > cap THEN
      RAISE EXCEPTION 'Plafond de solde dépassé (% > %, identification %)', r.paid_balance, cap, r.kyc_level
        USING ERRCODE = 'CL008';
    END IF;
    IF mcap IS NOT NULL AND p_type IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER') THEN
      SELECT coalesce(-sum(p.amount), 0) INTO month_total
        FROM posting p JOIN journal_transaction t ON t.id = p.transaction_id
       WHERE p.account_id = r.account_id AND p.amount < 0
         AND t.type IN ('TOPUP','TOPUP_CASH','TOPUP_OTHER')
         AND date_trunc('month', t.occurred_at AT TIME ZONE 'UTC') = date_trunc('month', p_occurred AT TIME ZONE 'UTC');
      IF month_total > mcap THEN
        RAISE EXCEPTION 'Plafond mensuel de recharge dépassé (% > %, identification %)', month_total, mcap, r.kyc_level
          USING ERRCODE = 'CL009';
      END IF;
    END IF;
  END LOOP;
END $$;

-- 4. issuance_coverage ----------------------------------------------------------------------------
-- Dernière définition 0110 ; mêmes colonnes dans le même ordre ; droits conservés (CREATE OR
-- REPLACE).
CREATE OR REPLACE VIEW issuance_coverage WITH (security_invoker = true) AS
WITH conv AS (
  SELECT a.ledger_id,
         sum(CASE WHEN jt.type = 'REVERSAL' THEN -greatest(-p.amount, 0)
                  ELSE greatest(p.amount, 0) END)::bigint AS converted
    FROM account a
    JOIN posting p ON p.account_id = a.id
    JOIN journal_transaction jt ON jt.id = p.transaction_id
   WHERE a.code = 'C-CONVERSION'
   GROUP BY a.ledger_id),
-- Mouvement net des portefeuilles payés par écriture d'origine (une contre-passation est rangée avec
-- l'écriture qu'elle annule, sous le type de celle-ci ; la caution prise puis rendue sur le solde
-- est regroupée par portefeuille). net > 0 : crédit (UV en plus).
grp AS (
  SELECT a.ledger_id,
         CASE WHEN coalesce(o.type, jt.type) IN ('DEPOSIT_TAKEN', 'DEPOSIT_REFUNDED') THEN 'DEPOSIT'
              ELSE coalesce(o.type, jt.type) END AS etype,
         -- La caution est suivie par portefeuille (prise puis rendue : deux écritures distinctes).
         CASE WHEN coalesce(o.type, jt.type) IN ('DEPOSIT_TAKEN', 'DEPOSIT_REFUNDED') THEN 'dep:' || a.id
              ELSE coalesce(jt.reverses_id, jt.id)::text END AS gid,
         sum(-p.amount)::bigint AS net
    FROM account a
    JOIN posting p ON p.account_id = a.id
    JOIN journal_transaction jt ON jt.id = p.transaction_id
    LEFT JOIN journal_transaction o ON o.id = jt.reverses_id
   WHERE a.purpose = 'WALLET_PAID'
   GROUP BY 1, 2, 3),
w AS (
  SELECT ledger_id,
         sum(net) FILTER (WHERE etype IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER'))::bigint
           AS issued,
         sum(net)::bigint AS wallets_paid,
         sum(greatest(-net, 0)) FILTER (WHERE etype = 'PURCHASE')::bigint AS spent,
         sum(greatest(-net, 0)) FILTER (WHERE etype = 'BREAKAGE')::bigint AS breakage,
         sum(greatest(-net, 0)) FILTER (WHERE etype NOT IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER',
                                                              'PURCHASE', 'BREAKAGE'))::bigint
           AS other_out,
         sum(greatest(net, 0)) FILTER (WHERE etype NOT IN ('TOPUP', 'TOPUP_CASH',
           'TOPUP_OTHER'))::bigint
           AS credited_other
    FROM grp GROUP BY ledger_id)
SELECT l.id AS ledger_id, l.currency,
       coalesce(c.converted, 0)::bigint AS converted,
       coalesce(w.issued, 0)::bigint AS issued,
       coalesce(w.wallets_paid, 0)::bigint AS wallets_paid,
       (coalesce(c.converted, 0) - coalesce(w.wallets_paid, 0) - coalesce(w.spent, 0)
        - coalesce(w.breakage, 0) - coalesce(w.other_out, 0))::bigint AS gap,
       coalesce(w.credited_other, 0)::bigint AS credited_other,
       coalesce(w.spent, 0)::bigint AS spent,
       coalesce(w.breakage, 0)::bigint AS breakage,
       coalesce(w.other_out, 0)::bigint AS other_out
  FROM ledger l
  LEFT JOIN conv c ON c.ledger_id = l.id
  LEFT JOIN w ON w.ledger_id = l.id
 WHERE l.funds_model = 'PLATFORM';

-- 5. account_purpose_guard ------------------------------------------------------------------------
-- Dernière définition 0036 (SECURITY INVOKER, pour que current_user reste l'appelant) ; seul le
-- jeu de purposes interdits à cashless_app change : + OTHER_PAYMENT. Déclencheur et droits
-- inchangés.
CREATE OR REPLACE FUNCTION account_purpose_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user = 'cashless_app' AND NEW.purpose IN ('CASH_DESK','PSP','OTHER_PAYMENT') THEN
    RAISE EXCEPTION 'Création d''un compte de caisse ou PSP refusée au rôle applicatif'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;

-- 6. ensure_other_payment_account -----------------------------------------------------------------
-- Compte A-AUTRE-<suffixe> du grand livre, créé au premier appel (ASSET, OTHER_PAYMENT, côté D,
-- sans
-- négatif, froid), titulaire = détenteur du guichet. PLATFORM seulement (CL093). Moyen inconnu :
-- CL001.
-- Modèle : open_cash_session (0106) ; DEFINER car cashless_app n'en crée aucun directement.
CREATE FUNCTION ensure_other_payment_account(p_ledger uuid, p_method text) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  lg ledger%ROWTYPE; acc account%ROWTYPE; v_suffix text; v_owner uuid;
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));
  SELECT * INTO lg FROM ledger WHERE id = p_ledger;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF lg.funds_model <> 'PLATFORM' THEN
    RAISE EXCEPTION 'Achat « Autre » non admis' USING ERRCODE = 'CL093';
  END IF;
  v_suffix := CASE p_method WHEN 'WAVE' THEN 'WAVE' WHEN 'ORANGE_MONEY' THEN 'OM'
                WHEN 'CARD_TPE' THEN 'TPE' WHEN 'BANK_TRANSFER' THEN 'VIREMENT'
                WHEN 'OTHER' THEN 'DIVERS' END;
  IF v_suffix IS NULL THEN
    RAISE EXCEPTION 'Moyen de paiement inconnu : %', p_method USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO acc FROM account a WHERE a.ledger_id = p_ledger AND a.code = 'A-AUTRE-' || v_suffix;
  IF NOT FOUND THEN
    v_owner := ledger_desk_holder(p_ledger);
    IF v_owner IS NULL THEN
      RAISE EXCEPTION 'Guichet : détenteur introuvable' USING ERRCODE = 'CL001';
    END IF;
    INSERT INTO account (operator_id, ledger_id, code, family, purpose, owner_party_id,
                         normal_side, allow_negative, hot)
    VALUES (lg.operator_id, p_ledger, 'A-AUTRE-' || v_suffix, 'ASSET', 'OTHER_PAYMENT', v_owner,
            'D', false, false)
    ON CONFLICT (ledger_id, code) DO NOTHING;
    SELECT * INTO acc FROM account a WHERE a.ledger_id = p_ledger AND a.code = 'A-AUTRE-' ||
      v_suffix;
  END IF;
  IF acc.operator_id IS DISTINCT FROM lg.operator_id OR acc.family <> 'ASSET'
     OR acc.purpose <> 'OTHER_PAYMENT' OR NOT acc.is_active THEN
    RAISE EXCEPTION 'Compte « Autre » inutilisable' USING ERRCODE = 'CL029';
  END IF;
  INSERT INTO account_balance (account_id, operator_id) VALUES (acc.id, lg.operator_id)
  ON CONFLICT (account_id) DO NOTHING;
  RETURN acc.id;
END $$;
REVOKE ALL ON FUNCTION ensure_other_payment_account(uuid, text) FROM PUBLIC;

-- 7. Seuils de l'événement ------------------------------------------------------------------------
-- Preuve du paiement au-dessus de 10 000, superviseur au-dessus de 50 000 (bornes strictes). Les
-- événements existants lisent les défauts. Les déclencheurs de réplication de la passerelle (0063)
-- écoutent des colonnes nommées : deux colonnes de plus ne les touchent pas.
ALTER TABLE event
  ADD COLUMN other_payment_proof_threshold bigint NOT NULL DEFAULT 10000
    CONSTRAINT event_other_payment_proof_threshold_check CHECK (other_payment_proof_threshold >= 0),
  ADD COLUMN other_payment_supervisor_threshold bigint NOT NULL DEFAULT 50000
    CONSTRAINT event_other_payment_supervisor_threshold_check
      CHECK (other_payment_supervisor_threshold >= 0);

-- 8. other_payment --------------------------------------------------------------------------------
-- Un achat « Autre » : sa preuve, son approbation, sa session, sa perte confirmée (une seule, posée
-- plus tard par WP05). Aucune colonne de photo : receipt_photo est dans 0138.
CREATE TABLE other_payment (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id      uuid NOT NULL REFERENCES party(id),
  ledger_id        uuid NOT NULL REFERENCES ledger(id),
  tx_id            uuid NOT NULL UNIQUE REFERENCES journal_transaction(id),
  cash_session_id  uuid NOT NULL REFERENCES cash_session(cash_session_id),
  other_method     text NOT NULL CHECK (other_method IN
                     ('WAVE', 'ORANGE_MONEY', 'CARD_TPE', 'BANK_TRANSFER', 'OTHER')),
  amount           bigint NOT NULL CHECK (amount > 0),
  proof_kind       text CHECK (proof_kind IN ('PHOTO', 'REFERENCE_SUFFIX')),
  reference_suffix text CHECK (reference_suffix ~ '^[A-Za-z0-9]{4}$'),
  approved_by      uuid REFERENCES app_user(id),
  approval_jti     text,
  created_by       uuid NOT NULL REFERENCES app_user(id),
  loss_tx_id       uuid REFERENCES journal_transaction(id),
  created_at       timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT other_payment_suffix_iff_reference
    CHECK ((proof_kind = 'REFERENCE_SUFFIX') = (reference_suffix IS NOT NULL))
);
CREATE INDEX other_payment_session_idx ON other_payment (cash_session_id);
ALTER TABLE other_payment ENABLE ROW LEVEL SECURITY;
ALTER TABLE other_payment FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON other_payment
  USING (operator_id = current_setting('app.operator_id', true)::uuid)
  WITH CHECK (operator_id = current_setting('app.operator_id', true)::uuid);

-- Immuabilité : seul loss_tx_id passe de NULL à une valeur, une fois ; aucun DELETE, aucun
-- TRUNCATE.
CREATE FUNCTION other_payment_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.loss_tx_id IS NULL AND NEW.loss_tx_id IS NOT NULL
     AND (to_jsonb(NEW) - 'loss_tx_id') = (to_jsonb(OLD) - 'loss_tx_id') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Achat « Autre » : ligne immuable (% refusé)', TG_OP USING ERRCODE = 'CL001';
END $$;
REVOKE ALL ON FUNCTION other_payment_immutable() FROM PUBLIC;
CREATE TRIGGER other_payment_immutable BEFORE UPDATE OR DELETE ON other_payment
  FOR EACH ROW EXECUTE FUNCTION other_payment_immutable();
CREATE TRIGGER other_payment_no_truncate BEFORE TRUNCATE ON other_payment
  FOR EACH STATEMENT EXECUTE FUNCTION other_payment_immutable();

-- Garde d'écriture (BEFORE INSERT). Ordre : 1. la transaction est bien l'achat ; 2. la session est
-- ouverte, du même grand livre et du même terminal (la garde de caisse ne couvre pas A-AUTRE) ;
-- 3. seuils lus dans l'événement À L'ÉCRITURE (CL094, CL095) ; 4. approbateur distinct du caissier
-- et superviseur de l'événement, vérifié en base (renforcement ; seuil du superviseur strict).
CREATE FUNCTION other_payment_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  t journal_transaction%ROWTYPE; lg ledger%ROWTYPE; s cash_session%ROWTYPE; ev event%ROWTYPE;
  v_suffix text; v_debit bigint; v_net bigint;
BEGIN
  -- 1. La transaction
  SELECT * INTO t FROM journal_transaction WHERE id = NEW.tx_id;
  SELECT * INTO lg FROM ledger WHERE id = NEW.ledger_id;
  IF t.id IS NULL OR lg.id IS NULL OR t.type <> 'TOPUP_OTHER' OR t.ledger_id <> NEW.ledger_id
     OR t.operator_id <> NEW.operator_id OR lg.operator_id <> NEW.operator_id THEN
    RAISE EXCEPTION
      'Achat « Autre » : transaction absente, d''un autre type ou d''un autre grand livre'
      USING ERRCODE = 'CL001';
  END IF;
  v_suffix := CASE NEW.other_method WHEN 'WAVE' THEN 'WAVE' WHEN 'ORANGE_MONEY' THEN 'OM'
                WHEN 'CARD_TPE' THEN 'TPE' WHEN 'BANK_TRANSFER' THEN 'VIREMENT'
                WHEN 'OTHER' THEN 'DIVERS' END;
  SELECT coalesce(sum(p.amount) FILTER (WHERE p.amount > 0 AND a.code = 'A-AUTRE-' || v_suffix), 0),
         coalesce(sum(p.amount) FILTER (WHERE a.purpose = 'OTHER_PAYMENT'), 0)
    INTO v_debit, v_net
    FROM posting p JOIN account a ON a.id = p.account_id WHERE p.transaction_id = NEW.tx_id;
  IF v_debit <> NEW.amount OR v_net <> NEW.amount THEN
    RAISE EXCEPTION 'Achat « Autre » : montant ou moyen différents de ceux de la transaction'
      USING ERRCODE = 'CL001';
  END IF;
  -- 2. La session
  SELECT * INTO s FROM cash_session
   WHERE cash_session_id = NEW.cash_session_id AND operator_id = NEW.operator_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF s.status <> 'OPEN' OR s.ledger_id <> NEW.ledger_id
     OR (t.device_id IS NOT NULL AND t.device_id <> s.device_id) THEN
    RAISE EXCEPTION 'Achat « Autre » : session non ouverte, d''un autre grand livre ou terminal'
      USING ERRCODE = 'CL029';
  END IF;
  -- 3. Les seuils de l'événement, à l'écriture
  SELECT * INTO ev FROM event WHERE id = lg.scope_id AND lg.scope_type = 'EVENT';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Achat « Autre » : événement du grand livre introuvable' USING ERRCODE =
      'CL001';
  END IF;
  IF NEW.amount > ev.other_payment_proof_threshold AND NEW.proof_kind IS NULL THEN
    RAISE EXCEPTION 'Une preuve du paiement est exigée' USING ERRCODE = 'CL094';
  END IF;
  IF NEW.amount > ev.other_payment_supervisor_threshold AND NEW.approved_by IS NULL THEN
    RAISE EXCEPTION 'Approbation d''un superviseur exigée' USING ERRCODE = 'CL095';
  END IF;
  -- 4. L'approbateur, s'il est fourni (sous le seuil aussi : un jeton présenté est vérifié)
  IF NEW.approved_by IS NOT NULL THEN
    IF NEW.approved_by = NEW.created_by
       OR NOT cash_actor_allowed(NEW.operator_id, ev.id, NEW.approved_by, ARRAY['SUPERVISOR']) THEN
      RAISE EXCEPTION 'Approbateur : superviseur distinct du caissier exigé' USING ERRCODE =
        'CL095';
    END IF;
  END IF;
  -- 5. La session est celle de l'auteur (SPEC §5.3, FR-102) : jamais la caisse d'un autre caissier.
  IF s.opened_by IS DISTINCT FROM NEW.created_by THEN
    RAISE EXCEPTION 'Achat « Autre » : session de caisse d''une autre personne'
      USING ERRCODE = 'CL029';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION other_payment_guard() FROM PUBLIC;
CREATE TRIGGER other_payment_guard BEFORE INSERT ON other_payment
  FOR EACH ROW EXECUTE FUNCTION other_payment_guard();

-- Vente au guichet (espèces ou « Autre ») : la session doit être OUVERTE et avoir été ouverte par la
-- personne authentifiée (SPEC §3.3, §5.3, §8.5, FR-102). Verrou partagé tenu jusqu'à la fin de la
-- transaction. Session absente ou d'un autre prestataire : P0002 ; sinon CL029, rien d'écrit.
CREATE FUNCTION lock_own_cash_session(p_session uuid, p_actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  s cash_session%ROWTYPE;
BEGIN
  SELECT * INTO s FROM cash_session cs
   WHERE cs.cash_session_id = p_session AND cs.operator_id = v_operator FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF s.status <> 'OPEN' OR p_actor IS NULL OR s.opened_by IS DISTINCT FROM p_actor THEN
    RAISE EXCEPTION 'Session de caisse non ouverte par cette personne' USING ERRCODE = 'CL029';
  END IF;
END $$;
REVOKE ALL ON FUNCTION lock_own_cash_session(uuid, uuid) FROM PUBLIC;

-- Chemin d'écriture (cashless_app n'aura aucun INSERT sur la table ; droits : WP05). Appelée après
-- post_transaction dans la même transaction ; les contrôles sont ceux du déclencheur, aucun n'est
-- contourné. Rejeu : même tx_id, champs égaux -> identifiant existant ; sinon CL001. p_id :
-- identifiant de l'achat, choisi par l'API (ADR-417 : la photo chiffrée y est liée avant
-- l'écriture).
CREATE FUNCTION record_other_payment(p_id uuid, p_tx uuid, p_session uuid, p_other_method text,
                                     p_amount bigint, p_proof_kind text, p_reference_suffix text,
                                     p_approved_by uuid, p_approval_jti text, p_created_by uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  t journal_transaction%ROWTYPE; ex other_payment%ROWTYPE;
BEGIN
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Achat « Autre » : identifiant obligatoire' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO t FROM journal_transaction WHERE id = p_tx;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(tenant_of_ledger(t.ledger_id));
  SELECT * INTO ex FROM other_payment WHERE tx_id = p_tx;
  IF FOUND THEN
    IF ex.cash_session_id IS DISTINCT FROM p_session OR ex.other_method IS DISTINCT FROM
      p_other_method
       OR ex.amount IS DISTINCT FROM p_amount OR ex.proof_kind IS DISTINCT FROM p_proof_kind
       OR ex.reference_suffix IS DISTINCT FROM p_reference_suffix
       OR ex.approved_by IS DISTINCT FROM p_approved_by
       OR ex.approval_jti IS DISTINCT FROM p_approval_jti
       OR ex.created_by IS DISTINCT FROM p_created_by THEN
      RAISE EXCEPTION 'Achat « Autre » déjà enregistré avec un contenu différent'
        USING ERRCODE = 'CL001';
    END IF;
    RETURN ex.id;
  END IF;
  IF EXISTS (SELECT 1 FROM other_payment WHERE id = p_id) THEN
    RAISE EXCEPTION 'Achat « Autre » : identifiant déjà pris par une autre transaction'
      USING ERRCODE = 'CL001';
  END IF;
  INSERT INTO other_payment (id, operator_id, ledger_id, tx_id, cash_session_id, other_method,
                             amount, proof_kind, reference_suffix, approved_by, approval_jti,
                             created_by)
  VALUES (p_id, t.operator_id, t.ledger_id, p_tx, p_session, p_other_method, p_amount, p_proof_kind,
          p_reference_suffix, p_approved_by, p_approval_jti, p_created_by);
  RETURN p_id;
END $$;
REVOKE ALL ON FUNCTION record_other_payment(uuid, uuid, uuid, text, bigint, text, text, uuid, text,
                                            uuid)
  FROM PUBLIC;
