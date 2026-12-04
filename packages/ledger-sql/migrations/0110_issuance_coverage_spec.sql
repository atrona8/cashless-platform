-- 0110 : couverture de l'émission conforme à la spec (mission J, suite de la revue post-fusion du
-- 04/12/2026, constats I1 et I2 ; ADR-316 ; lève OP-N242). Renforcement de la sécurité.
-- FICHIER A FAIRE RELIRE PAR UNE PERSONNE (invariant d'émission) : l'agent qui l'a écrit ne le relit pas.
-- 1. post_transaction : dernière définition 0107 l. 118-304. Seule change la garde 5 (après la
--    garde 2) et ses variables. La caution rendue sur le solde (DEPOSIT_REFUNDED) est bornée par la
--    caution prélevée sur le même portefeuille. Signature, retour, SECURITY DEFINER, search_path identiques.
-- 2. issuance_coverage : l'écart suit la formule de la spec (FR-008, US5) :
--    gap = converted - wallets_paid - spent - breakage - other_out, soit, à l'identique,
--    converted - issued - credited_other. credited_other est désormais le crédit net par écriture
--    (original et ses contre-passations regroupés ; caution prise et rendue regroupée par
--    portefeuille), hors achat d'UV, et entre dans l'écart.
--    Colonnes ajoutées à la fin : spent, breakage, other_out. Droits inchangés (CREATE OR REPLACE).
-- Aucun rôle nommé ici (les droits restent dans post-roles.sql).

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
  IF lg.status = 'CLOSING' AND p_source = 'ONLINE' AND p_type IN ('TOPUP','TOPUP_CASH','PURCHASE') THEN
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
    IF v_touch AND p_type NOT IN ('TOPUP', 'TOPUP_CASH', 'REVERSAL') THEN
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
    IF p_type IN ('TOPUP', 'TOPUP_CASH') THEN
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
    IF p_type NOT IN ('TOPUP', 'TOPUP_CASH') THEN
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
         sum(net) FILTER (WHERE etype IN ('TOPUP', 'TOPUP_CASH'))::bigint AS issued,
         sum(net)::bigint AS wallets_paid,
         sum(greatest(-net, 0)) FILTER (WHERE etype = 'PURCHASE')::bigint AS spent,
         sum(greatest(-net, 0)) FILTER (WHERE etype = 'BREAKAGE')::bigint AS breakage,
         sum(greatest(-net, 0)) FILTER (WHERE etype NOT IN ('TOPUP', 'TOPUP_CASH', 'PURCHASE', 'BREAKAGE'))::bigint
           AS other_out,
         sum(greatest(net, 0)) FILTER (WHERE etype NOT IN ('TOPUP', 'TOPUP_CASH'))::bigint AS credited_other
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
REVOKE ALL ON issuance_coverage FROM PUBLIC;
