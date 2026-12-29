-- Écriture de versement liée à son ordre (mission AL, lot WP23 ; ADR-448, OP-N420 ;
-- SPEC §3.4, §5.4, §11.4).
-- A FAIRE RELIRE PAR UNE PERSONNE : grand livre, versements.
--
-- `cashless_app` ne fait que lire `payout` : seules des fonctions SECURITY DEFINER y écrivent. Une
-- ligne de `payout` est donc la preuve qu'une écriture directe ne fabrique pas.
--   1. Au COMMIT, une PAYOUT_INITIATED est celle d'un ou plusieurs ordres (`initiated_tx_id`), une
--      PAYOUT_CONFIRMED ou PAYOUT_FAILED celle d'un seul (`settled_tx_id`, statut du même nom) ;
--      grand livre, prestataire, comptes, montants et personnes concordent. Sinon CL001.
--   2. Seuls ces trois types écrivent sur un compte PAYOUT_PENDING (dans `post_transaction`, seule
--      fonction qui insère des lignes).
--   3. Les clés d'idempotence que les fonctions de versement construisent (`payout-batch:<uuid>`,
--      `payout:<uuid>:validate`, `payout:<uuid>:settle`) sont réservées au type qu'elles écrivent
--      (dans `post_transaction`, avant toute insertion, CL001) : sinon une petite écriture faite
--      d'avance sous cette clé faisait échouer le vrai versement en CL002. Formes exactes, jamais
--      les préfixes (un terminal peut s'appeler « payout »). Les autres clés prévisibles (dépôts,
--      clôture, préchargements…) restent à la mission FE.
-- Personnes (ADR-413, ADR-397, ADR-214) : un versement préparé par le système est validé par une
-- personne ; un versement demandé l'est à deux ; un résultat est saisi puis validé par deux
-- personnes, et un échec n'est validé ni par le préparateur ni par le valideur (CL041).
-- Limite : la base n'authentifie pas les personnes (OP-N56) ; les fonctions de versement restent
-- appelables au nom d'autrui. Forme des autres écritures : ADR-449, OP-N421.
-- Coût : deux déclencheurs filtrés sur les trois types PAYOUT_* ; sur une vente ou une recharge,
-- une colonne de plus dans une requête de `post_transaction` et la comparaison de la clé, en
-- mémoire.

-- Recherche des ordres d'une écriture au COMMIT, sans parcours de tous les versements.
CREATE INDEX payout_initiated_tx_idx ON payout (initiated_tx_id) WHERE initiated_tx_id IS NOT NULL;
CREATE INDEX payout_settled_tx_idx ON payout (settled_tx_id) WHERE settled_tx_id IS NOT NULL;

-- Les fonctions de versement écrivent le grand livre AVANT la ligne de `payout` : le contrôle doit
-- attendre le COMMIT, même si l'appelant a rendu les contraintes immédiates. Il reste possible de
-- l'avancer après l'écriture : il refuse alors tant que l'ordre n'est pas là (échec fermé).
CREATE FUNCTION payout_entry_defer() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  SET CONSTRAINTS payout_entry_guard DEFERRED;
  RETURN NEW;
END $$;

-- SECURITY DEFINER : l'ordre et les lignes se lisent quelle que soit la session de l'appelant ;
-- sous un propriétaire soumis à la RLS, un ordre ou des lignes invisibles refusent l'écriture.
CREATE FUNCTION payout_entry_commit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_pending uuid; v_lines text[]; v_expected text[]; o payout%ROWTYPE;
  v_n int; v_total bigint; v_status text; v_credit uuid; v_ok boolean;
BEGIN
  SELECT id INTO v_pending FROM account
   WHERE ledger_id = NEW.ledger_id AND code = 'L-VERS-ENCOURS' AND purpose = 'PAYOUT_PENDING';

  IF NEW.type = 'PAYOUT_INITIATED' THEN
    -- Tous les ordres liés à l'écriture : un lot entier, ou le versement préparé par le système.
    -- `bool_and` de conditions IS TRUE : une valeur absente refuse.
    SELECT count(*), sum(x.amount), bool_and((
             x.ledger_id = NEW.ledger_id AND x.operator_id = NEW.operator_id
             AND x.approved_by <> x.initiated_by AND x.approved_by <> payout_system_actor()
             AND NEW.created_by = x.initiated_by AND NEW.approved_by = x.approved_by
             AND CASE WHEN x.prepared_by_system THEN x.initiated_by = payout_system_actor()
                      ELSE x.initiated_by <> payout_system_actor()
                           AND x.approval_request_id IS NOT NULL END) IS TRUE)
      INTO v_n, v_total, v_ok
      FROM payout x WHERE x.initiated_tx_id = NEW.id;
    IF v_n = 0 OR v_ok IS NOT TRUE THEN
      RAISE EXCEPTION 'Versement : écriture sans ordre concordant' USING ERRCODE = 'CL001';
    END IF;
    -- Lignes. Ordre d'un lot (redevance, compte légal) : une ligne exacte sur son compte d'origine.
    -- Versement unique du prestataire (origine L-OPE-VERS) : les autres lignes, sur des comptes de
    -- droits de parties autres que la plateforme, totalisent son montant. En cours : le total.
    -- Lignes exactes et total du versement unique se recoupent (la somme d'une écriture est
    -- nulle) : les deux restent écrits, l'un suffit.
    WITH l AS (
      SELECT p.account_id, p.amount FROM posting p WHERE p.transaction_id = NEW.id),
    fixed AS (
      SELECT x.origin_account_id AS account_id, x.amount FROM payout x
        JOIN account a ON a.id = x.origin_account_id
       WHERE x.initiated_tx_id = NEW.id AND a.code <> 'L-OPE-VERS'
      UNION ALL SELECT v_pending, -v_total),
    missing AS (SELECT * FROM fixed EXCEPT ALL SELECT * FROM l),
    rest AS (SELECT * FROM l EXCEPT ALL SELECT * FROM fixed),
    unique_part AS (
      SELECT sum(x.amount) AS amount FROM payout x
        JOIN account a ON a.id = x.origin_account_id
       WHERE x.initiated_tx_id = NEW.id AND a.code = 'L-OPE-VERS')
    SELECT NOT EXISTS (SELECT 1 FROM missing)
       AND coalesce((SELECT sum(r.amount) FROM rest r), 0) = coalesce(u.amount, 0)
       AND NOT EXISTS (
             SELECT 1 FROM rest r
              WHERE u.amount IS NULL
                 OR NOT EXISTS (SELECT 1 FROM account a JOIN party pt ON pt.id = a.owner_party_id
                                 WHERE a.id = r.account_id AND a.ledger_id = NEW.ledger_id
                                   AND a.family = 'CLAIM' AND pt.kind <> 'PLATFORM'))
      INTO v_ok FROM unique_part u;
    IF v_ok IS NOT TRUE THEN
      RAISE EXCEPTION 'Versement : lignes différentes de l''ordre' USING ERRCODE = 'CL001';
    END IF;
    RETURN NULL;
  END IF;

  -- Résultat : un seul ordre, au statut du même nom.
  v_status := CASE NEW.type WHEN 'PAYOUT_CONFIRMED' THEN 'CONFIRMED' ELSE 'FAILED' END;
  SELECT count(*) INTO v_n FROM payout x WHERE x.settled_tx_id = NEW.id;
  SELECT * INTO o FROM payout x WHERE x.settled_tx_id = NEW.id LIMIT 1;
  IF v_n <> 1 OR (
       o.status = v_status AND o.ledger_id = NEW.ledger_id AND o.operator_id = NEW.operator_id
       AND o.initiated_tx_id IS NOT NULL AND o.approved_by IS NOT NULL
       AND o.result_kind = v_status AND o.confirmed_by <> o.result_entered_by
       AND CASE v_status
             WHEN 'CONFIRMED' THEN NEW.created_by = o.confirmed_by
                  AND NEW.approved_by = CASE WHEN o.confirmed_by = o.approved_by
                                             THEN o.initiated_by ELSE o.approved_by END
             ELSE o.confirmed_by <> o.initiated_by AND o.confirmed_by <> o.approved_by
                  AND NEW.created_by = o.initiated_by AND NEW.approved_by = o.confirmed_by
           END) IS NOT TRUE THEN
    RAISE EXCEPTION 'Versement : résultat sans ordre concordant' USING ERRCODE = 'CL001';
  END IF;
  IF v_status = 'CONFIRMED' THEN
    SELECT id INTO v_credit FROM account
     WHERE ledger_id = NEW.ledger_id
       AND code = CASE o.method WHEN 'BANK_TRANSFER' THEN 'A-BANQUE' WHEN 'WAVE' THEN 'A-PSP-WAVE'
                                WHEN 'ORANGE_MONEY' THEN 'A-PSP-OM' END;
  ELSE
    v_credit := o.origin_account_id;
  END IF;
  -- NULL (compte absent, lignes invisibles) : IS DISTINCT FROM refuse.
  SELECT array_agg(p.account_id::text || '|' || p.amount ORDER BY p.amount)
    INTO v_lines FROM posting p WHERE p.transaction_id = NEW.id;
  v_expected := ARRAY[v_credit::text || '|' || (-o.amount), v_pending::text || '|' || o.amount];
  IF v_credit IS NULL OR v_pending IS NULL OR v_lines IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'Versement : lignes différentes de l''ordre' USING ERRCODE = 'CL001';
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER payout_entry_defer BEFORE INSERT ON journal_transaction
  FOR EACH ROW WHEN (NEW.type IN ('PAYOUT_INITIATED', 'PAYOUT_CONFIRMED', 'PAYOUT_FAILED'))
  EXECUTE FUNCTION payout_entry_defer();
CREATE CONSTRAINT TRIGGER payout_entry_guard AFTER INSERT ON journal_transaction
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (NEW.type IN ('PAYOUT_INITIATED', 'PAYOUT_CONFIRMED', 'PAYOUT_FAILED'))
  EXECUTE FUNCTION payout_entry_commit();

REVOKE ALL ON FUNCTION payout_entry_defer(), payout_entry_commit() FROM PUBLIC;

-- Dernière définition (0147), reprise par pg_get_functiondef ; seuls ajouts : les clés de versement
-- (avant le bloc 1) et le compte des versements en cours (bloc 3b). SECURITY DEFINER,
-- search_path et droits inchangés (CREATE OR REPLACE).
CREATE OR REPLACE FUNCTION public.post_transaction(p_ledger uuid, p_type text, p_key text, p_occurred timestamp with time zone, p_source text, p_lines jsonb, p_event uuid DEFAULT NULL::uuid, p_reverses uuid DEFAULT NULL::uuid, p_created_by uuid DEFAULT NULL::uuid, p_approved_by uuid DEFAULT NULL::uuid, p_config_version uuid DEFAULT NULL::uuid, p_device uuid DEFAULT NULL::uuid, p_media uuid DEFAULT NULL::uuid, p_metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- Codes SQLSTATE propres (traduits un à un en ProblemCode par l'API, voir SPECIFICATION §5.7) :
--   CL001 VALIDATION_FAILED   CL002 IDEMPOTENCY_KEY_REUSED   CL003 LEDGER_LOCKED   CL004 EVENT_CLOSING
--   CL005 PERIOD_CLOSED       CL006 DEBIT_AUTHORITY_EDGE     CL007 INSUFFICIENT_FUNDS
--   CL008 WALLET_LIMIT_EXCEEDED (check_wallet_limits)        CL009 MONTHLY_TOPUP_LIMIT_EXCEEDED
DECLARE
  tx uuid; lg ledger%ROWTYPE; h text; existing_hash text;
  n int; s bigint; bad text; r record;
  v_conv uuid; v_net bigint; v_deb bigint; v_touch boolean; v_wal bigint; v_cash bigint;
  v_credit bigint; v_orig_type text; v_orig_net bigint; v_group_net bigint;
  v_payout_pending boolean;                             -- 0164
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
  -- 0164 (ADR-448) : les clés des fonctions de versement, formes exactes, ne servent qu'au type
  -- qu'elles écrivent. Avant toute insertion : la clé reste libre pour le vrai versement.
  IF p_key ~ replace('^(payout-batch:U|payout:U:(validate|settle))$', 'U',
       '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}') THEN
    IF NOT (CASE WHEN p_key LIKE '%:settle'
                 THEN p_type IN ('PAYOUT_CONFIRMED', 'PAYOUT_FAILED')
                 ELSE p_type = 'PAYOUT_INITIATED' END) THEN
      RAISE EXCEPTION 'Clé de versement réservée (type %)', p_type USING ERRCODE = 'CL001';
    END IF;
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
  -- 0136 (mission RS, WP03, ADR-351, E3) : l'achat « Autre » n'existe qu'en
  -- ligne ; refusé avant toute insertion (aucune écriture, aucun verrou de solde).
  IF p_type = 'TOPUP_OTHER' AND p_source <> 'ONLINE' THEN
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
  -- à la date d'ouverture ; deux personnes et BACKOFFICE : contraintes de
  -- journal_transaction.
  IF p_type = 'DESK_DEBT_TO_OPERATOR' THEN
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
  SELECT string_agg(l->>'account_id', ', ') FILTER (WHERE a.id IS NULL),
         coalesce(bool_or(a.purpose = 'PAYOUT_PENDING'), false)
    INTO bad, v_payout_pending
    FROM jsonb_array_elements(p_lines) l
    LEFT JOIN account a ON a.id = (l->>'account_id')::uuid AND a.ledger_id = p_ledger AND a.is_active;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Compte inconnu, inactif ou d''un autre grand livre : %', bad USING ERRCODE = 'CL001'; END IF;
  -- 0164 (ADR-448) : le compte des versements en cours est réservé aux écritures de versement,
  -- quel que soit l'appelant ou la source. Même requête que le contrôle des comptes : aucune
  -- lecture de plus pour une vente ou une recharge.
  IF v_payout_pending
     AND p_type NOT IN ('PAYOUT_INITIATED', 'PAYOUT_CONFIRMED', 'PAYOUT_FAILED') THEN
    RAISE EXCEPTION 'Compte des versements en cours réservé aux écritures de versement (type %)',
      p_type USING ERRCODE = 'CL001';
  END IF;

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
  -- 6b. Garde de conversion (0107, mission J, ADR-313), sur tout grand livre.
  -- Place : après l'insertion des lignes et le contrôle
  -- CL007, avant
  -- les plafonds (une écriture incomplète est refusée avant tout calcul de plafond). Convention de
  -- signe :
  -- montant > 0 = débit, < 0 = crédit. Les gardes 1 et 3 se lisent dans p_lines (en mémoire) ; la
  -- seule
  -- recherche est l'identifiant de C-CONVERSION (clé unique), la garde 2 lit les comptes
  -- WALLET_PAID.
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
  -- 7. Plafonds réglementaires sur les portefeuilles crédités (profil de législation du grand livre)
  PERFORM check_wallet_limits(p_ledger, tx, p_type, p_occurred);
  RETURN tx;
END $function$;
