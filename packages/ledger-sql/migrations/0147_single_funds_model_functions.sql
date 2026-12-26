-- Mission MU (modèle d'argent unique), lot WP07 : fonctions et vues sans double cas.
-- ADR-407, ADR-313, ADR-397 ; FR-003, FR-004, C-001, C-002 ; research.md R-01.
-- Fichier à faire relire par une personne : post_transaction, fonctions de versement, vues.
-- Chaque corps part de pg_get_functiondef / pg_get_viewdef sur une base migrée jusqu'à 0146 ; seules
-- les lignes de l'ancien modèle changent (l'indentation des blocs gardés n'est pas retouchée).
-- CREATE OR REPLACE : propriétaire et droits inchangés ; aucun GRANT, aucun rôle nommé.
-- settle_payout refuse désormais tout appel (FR-004) ; son droit d'exécution est gardé.
-- Vues : le filtre sur le modèle devient un filtre sur la portée (EVENT, ORGANIZER). Sans lui, et
-- depuis le défaut posé par 0146, un grand livre OPERATOR_BILLING y apparaîtrait.
-- La colonne funds_model, la garde de 0146 et event_funds_model_frozen restent jusqu'à 0149.

CREATE OR REPLACE FUNCTION public.open_event_ledger(p_event uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE ev event%ROWTYPE; holder uuid; issuer uuid; plt uuid; dest text; lg uuid;
  owner_h_bank uuid;
BEGIN
  SELECT * INTO ev FROM event WHERE id = p_event;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF EXISTS (SELECT 1 FROM ledger WHERE scope_type = 'EVENT' AND scope_id = p_event) THEN
    RAISE EXCEPTION 'Événement : grand livre déjà ouvert' USING ERRCODE = 'CL001';
  END IF;
  holder := CASE ev.funds_holder WHEN 'ORGANIZER' THEN ev.organizer_id WHEN 'OPERATOR' THEN ev.operator_id
                                 ELSE ev.funds_holder_party_id END;
  -- La plateforme est une partie unique ; la plus ancienne fait foi si une base d'essai en contient plusieurs.
  SELECT id INTO plt FROM party WHERE kind = 'PLATFORM' ORDER BY created_at, id LIMIT 1;
  IF plt IS NULL THEN
    RAISE EXCEPTION 'Événement : partie plateforme absente' USING ERRCODE = 'CL001';
  END IF;
  SELECT breakage_destination INTO dest FROM jurisdiction_profile WHERE id = ev.jurisdiction_id;
  -- Modèle unique (ADR-407, ADR-313) : la plateforme émet les UV et tient A-BANQUE ; le détenteur
  -- du guichet (holder) tient A-TRANSIT et les A-CAISSE-*.
  owner_h_bank := plt; issuer := plt;

  INSERT INTO ledger (operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
  VALUES (ev.operator_id, 'EVENT', p_event, ev.currency, issuer,
          plt)
  RETURNING id INTO lg;

  INSERT INTO account (operator_id, ledger_id, code, family, purpose, owner_party_id, normal_side, allow_negative, hot)
  SELECT ev.operator_id, lg, a.code, a.family::account_family, a.purpose,
         CASE a.owner WHEN 'H' THEN holder WHEN 'HB' THEN owner_h_bank WHEN 'O' THEN ev.organizer_id
                       WHEN 'P' THEN ev.operator_id WHEN 'T' THEN plt END,
         a.side, a.neg, a.hot
    FROM (VALUES
      ('A-TRANSIT',         'ASSET',    'CASH_TRANSIT',        'H',  'D', false, false),
      ('A-BANQUE',          'ASSET',    'BANK',                'HB', 'D', false, false),
      ('L-ORG-COM',         'CLAIM',    'ORG_COM',             'O',  'C', false, true),
      ('L-ORG-PLACE',       'CLAIM',    'ORG_PLACE',           'O',  'C', false, false),
      ('L-ORG-FFEST',       'CLAIM',    'ORG_FFEST',           'O',  'C', false, false),
      ('L-ORG-TVA',         'CLAIM',    'ORG_TAX',             'O',  'C', false, true),
      ('L-ORG-CASSE',       'CLAIM',    'ORG_CASSE',           'O',  'C', false, false),
      ('L-ORG-CAUTION',     'CLAIM',    'ORG_DEPOSIT',         'O',  'C', false, false),
      ('L-ORG-CAUTION-ACQ', 'CLAIM',    'ORG_DEPOSIT_FORFEIT', 'O',  'C', false, false),
      ('L-ORG-PROMO',       'CLAIM',    'ORG_PROMO',           'O',  'D', true,  false),
      ('L-ORG-FPSP',        'CLAIM',    'ORG_FPSP',            'O',  'D', true,  true),
      ('L-ORG-FPREST',      'CLAIM',    'ORG_FPREST',          'O',  'D', true,  false),
      ('L-ORG-PERTES',      'CLAIM',    'ORG_PERTES',          'O',  'D', true,  false),
      ('L-ORG-CREANCES',    'CLAIM',    'ORG_RECEIVABLE',      'O',  'D', true,  false),
      ('L-ORG-VERS',        'CLAIM',    'ORG_VERS',            'O',  'D', true,  false),
      ('L-OPE-FRAIS',       'CLAIM',    'OPE_FRAIS',           'P',  'C', false, false),
      ('L-OPE-TVA',         'CLAIM',    'OPE_TAX',             'P',  'C', false, false),
      ('L-OPE-CASSE',       'CLAIM',    'OPE_CASSE',           'P',  'C', false, false),
      ('L-OPE-FPSP',        'CLAIM',    'OPE_FPSP',            'P',  'D', true,  true),
      ('L-OPE-PERTES',      'CLAIM',    'OPE_PERTES',          'P',  'D', true,  false),
      ('L-OPE-REDEV',       'CLAIM',    'OPE_REDEV',           'P',  'D', true,  false),
      ('L-OPE-VERS',        'CLAIM',    'OPE_VERS',            'P',  'D', true,  false),
      ('L-PLT-REDEV',       'CLAIM',    'PLT_REDEV',           'T',  'C', false, false),
      ('L-PLT-TVA',         'CLAIM',    'PLT_TAX',             'T',  'C', false, false),
      ('L-PLT-VERS',        'CLAIM',    'PLT_VERS',            'T',  'D', true,  false),
      ('L-VERS-ENCOURS',    'CLAIM',    'PAYOUT_PENDING',      NULL, 'C', false, false),
      ('S-ATTENTE',         'SUSPENSE', 'SUSPENSE',            NULL, 'D', true,  false),
      ('L-LEGAL-CASSE',     'CLAIM',    'LEGAL_BREAKAGE',      NULL, 'C', false, false),
      ('C-CONVERSION',      'SUSPENSE', 'CONVERSION',          NULL, 'D', false, false)
    ) AS a(code, family, purpose, owner, side, neg, hot)
   WHERE (a.code <> 'L-LEGAL-CASSE' OR dest = 'LEGAL_ACCOUNT');
  RETURN lg;
END $function$;

CREATE OR REPLACE FUNCTION public.open_cash_session(p_device uuid, p_actor uuid)
 RETURNS TABLE(cash_session_id uuid, cash_account_id uuid, account_code text, ledger_id uuid, event_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_operator uuid := nullif(current_setting('app.operator_id', true), '')::uuid;
  d device%ROWTYPE;
  ev event%ROWTYPE;
  lg ledger%ROWTYPE;
  acc account%ROWTYPE;
  v_code text;
  v_desk cash_desk%ROWTYPE;
  v_owner uuid;
  v_session uuid;
BEGIN
  IF v_operator IS NULL OR p_device IS NULL OR p_actor IS NULL THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  -- a. Terminal actif du prestataire (FOR SHARE ; révoqué 42501, suspendu CL030).
  PERFORM assert_device_active(p_device);
  -- b. Mode et événement du terminal.
  SELECT * INTO d FROM device WHERE id = p_device AND operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF d.app_mode <> 'TOPUP_DESK' OR d.event_id IS NULL THEN
    RAISE EXCEPTION 'Terminal : mode ou événement ne permettent pas une caisse'
      USING ERRCODE = 'CL027';
  END IF;
  -- c. Événement, grand livre, personne.
  SELECT * INTO ev FROM event WHERE id = d.event_id AND operator_id = v_operator;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF ev.status NOT IN ('LIVE','CLOSING') THEN
    RAISE EXCEPTION 'Événement : état ne permettant pas d''ouvrir une caisse'
      USING ERRCODE = 'CL029';
  END IF;
  SELECT * INTO lg FROM ledger l
   WHERE l.scope_type = 'EVENT' AND l.scope_id = ev.id AND l.currency = ev.currency
     AND l.operator_id = v_operator;
  IF NOT FOUND OR lg.status = 'LOCKED' THEN
    RAISE EXCEPTION 'Grand livre de l''événement absent ou verrouillé' USING ERRCODE = 'CL029';
  END IF;
  IF NOT cash_actor_allowed(v_operator, ev.id, p_actor, ARRAY['CASHIER','SUPERVISOR']) THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  -- d. Compte de caisse A-CAISSE-<série>.
  v_code := 'A-CAISSE-' || d.serial;
  SELECT * INTO acc FROM account a WHERE a.ledger_id = lg.id AND a.code = v_code;
  IF NOT FOUND THEN
    -- La caisse est tenue par le détenteur du guichet, non par la plateforme.
    v_owner := ledger_desk_holder(lg.id);
    IF v_owner IS NULL THEN
      RAISE EXCEPTION 'Caisse : détenteur du guichet introuvable' USING ERRCODE = 'CL001';
    END IF;
    INSERT INTO account (operator_id, ledger_id, code, family, purpose, owner_party_id,
                         normal_side, allow_negative, hot)
    VALUES (v_operator, lg.id, v_code, 'ASSET', 'CASH_DESK', v_owner, 'D', false, false)
    ON CONFLICT (ledger_id, code) DO NOTHING;
    SELECT * INTO acc FROM account a WHERE a.ledger_id = lg.id AND a.code = v_code;
  END IF;
  IF acc.operator_id IS DISTINCT FROM v_operator OR acc.family <> 'ASSET'
     OR acc.purpose <> 'CASH_DESK' OR NOT acc.is_active THEN
    RAISE EXCEPTION 'Compte de caisse inutilisable' USING ERRCODE = 'CL029';
  END IF;
  INSERT INTO account_balance (account_id, operator_id) VALUES (acc.id, v_operator)
  ON CONFLICT (account_id) DO NOTHING;
  -- e. Inscription dans cash_desk ; inscrit pour un autre terminal : refus.
  SELECT * INTO v_desk FROM cash_desk k WHERE k.account_id = acc.id;
  IF FOUND THEN
    IF v_desk.device_id <> p_device THEN
      RAISE EXCEPTION 'Caisse inscrite pour un autre terminal' USING ERRCODE = 'CL029';
    END IF;
  ELSE
    BEGIN
      INSERT INTO cash_desk (account_id, operator_id, device_id, ledger_id)
      VALUES (acc.id, v_operator, p_device, lg.id);
    EXCEPTION WHEN unique_violation THEN
      RAISE EXCEPTION 'Caisse inscrite pour un autre terminal' USING ERRCODE = 'CL029';
    END;
  END IF;
  -- f. Aucune session ouverte pour ce compte ni ce terminal (pré-contrôle, puis filet).
  IF EXISTS (SELECT 1 FROM cash_session s
              WHERE s.status IN ('OPEN','CLOSING')
                AND (s.cash_account_id = acc.id OR s.device_id = p_device)) THEN
    RAISE EXCEPTION 'Une session de caisse est déjà ouverte' USING ERRCODE = 'CL029';
  END IF;
  BEGIN
    INSERT INTO cash_session (operator_id, ledger_id, event_id, device_id, cash_account_id,
                              opened_by)
    VALUES (v_operator, lg.id, ev.id, p_device, acc.id, p_actor)
    RETURNING cash_session.cash_session_id INTO v_session;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Une session de caisse est déjà ouverte' USING ERRCODE = 'CL029';
  END;
  -- g. Aucune écriture au grand livre.
  RETURN QUERY SELECT v_session, acc.id, v_code, lg.id, ev.id;
END $function$;

CREATE OR REPLACE FUNCTION public.ensure_other_payment_account(p_ledger uuid, p_method text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  lg ledger%ROWTYPE; acc account%ROWTYPE; v_suffix text; v_owner uuid;
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));
  SELECT * INTO lg FROM ledger WHERE id = p_ledger;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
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
END $function$;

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

CREATE OR REPLACE FUNCTION public.check_issuance_coverage(p_ledger uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_operator uuid := tenant_of_ledger(p_ledger);
  v_gap bigint;
  v_cur text;
BEGIN
  PERFORM assert_tenant(v_operator);
  SELECT c.gap, c.currency INTO v_gap, v_cur FROM issuance_coverage c WHERE c.ledger_id = p_ledger;
  IF v_gap IS NULL THEN
    RETURN 0;                                  -- hors de la vue : aucune couverture à contrôler
  END IF;
  IF v_gap <> 0 THEN
    INSERT INTO anomaly (operator_id, ledger_id, kind, amount, status, detail)
    VALUES (v_operator, p_ledger, 'ISSUANCE_COVERAGE_GAP', abs(v_gap), 'OPEN',
            jsonb_build_object('key', 'coverage:' || p_ledger || ':'
                                      || ((clock_timestamp() AT TIME ZONE 'UTC')::date),
                               'gap', v_gap, 'currency', v_cur))
    ON CONFLICT ((detail ->> 'key')) WHERE kind = 'ISSUANCE_COVERAGE_GAP' DO NOTHING;
  END IF;
  RETURN v_gap;
END $function$;

CREATE OR REPLACE FUNCTION public.closing_new_conditions(p_event uuid, p_to event_status)
 RETURNS TABLE(code text, met boolean, detail text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
    -- A-AUTRE-* des grands livres de l'événement.
    -- Aucune ligne pour un événement sans grand livre.
    SELECT count(*), coalesce(sum(d.debt), 0), max(d.currency) INTO n, v, cur
      FROM (SELECT l.currency, coalesce(sum(b.balance), 0) AS debt
              FROM ledger l
              JOIN account a ON a.ledger_id = l.id
                            AND (a.code = 'A-TRANSIT' OR a.code LIKE 'A-CAISSE-%'
                                 OR a.code LIKE 'A-AUTRE-%')
              LEFT JOIN account_balance b ON b.account_id = a.id
             WHERE l.scope_type = 'EVENT' AND l.scope_id = p_event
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
END $function$;

CREATE OR REPLACE FUNCTION public.create_payout_batch(p_ledger uuid, p_approval_request uuid, p_lines jsonb, p_actor uuid, p_approver uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));
  IF jsonb_typeof(p_lines) = 'array'
     AND EXISTS (SELECT 1 FROM jsonb_array_elements(p_lines) e
                  WHERE e -> 'beneficiary' = '"OPERATOR"'::jsonb) THEN
    RAISE EXCEPTION 'Versement unique : préparé par le système en modèle plateforme'
      USING ERRCODE = 'CL098';
  END IF;
  RETURN create_payout_batch_core(p_ledger, p_approval_request, p_lines, p_actor, p_approver);
END $function$;

CREATE OR REPLACE FUNCTION public.create_payout_batch_core(p_ledger uuid, p_approval_request uuid, p_lines jsonb, p_actor uuid, p_approver uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  lg ledger%ROWTYPE;
  ar approval_request%ROWTYPE;
  r record;
  v_n int;
  v_key text := 'payout-batch:' || p_approval_request;
  v_b jsonb; v_code text; v_ben uuid; v_amount bigint; v_method text; v_msisdn text; v_iban text;
  v_acc uuid; v_owner uuid; v_is_legal boolean; v_money text;
  a_acc uuid[] := '{}'; a_ben uuid[] := '{}'; a_amt bigint[] := '{}'; a_meth text[] := '{}';
  a_msisdn text[] := '{}'; a_iban text[] := '{}'; a_legal boolean[] := '{}';
  v_pending uuid; v_total bigint := 0; v_net bigint; v_tx uuid; v_ids jsonb := '[]'; v_pid uuid;
  v_event uuid; v_lines jsonb; i int;
  a_op boolean[] := '{}'; v_exp bigint;                -- 0108 : ligne du prestataire
BEGIN
  PERFORM assert_tenant(tenant_of_ledger(p_ledger));
  SELECT * INTO lg FROM ledger WHERE id = p_ledger;
  IF p_actor IS NULL OR p_approver IS NULL OR p_actor = p_approver THEN
    RAISE EXCEPTION 'Lot de versements : auteur et valideur requis et distincts' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO ar FROM approval_request WHERE id = p_approval_request AND operator_id = lg.operator_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
    RAISE EXCEPTION 'Lot de versements vide' USING ERRCODE = 'CL001';
  END IF;

  -- 1. Validation et résolution des comptes (lecture seule, avant tout verrou)
  FOR r IN SELECT e, o FROM jsonb_array_elements(p_lines) WITH ORDINALITY AS t(e, o) ORDER BY o LOOP
    IF jsonb_typeof(r.e) <> 'object' THEN
      RAISE EXCEPTION 'Ligne % : objet attendu', r.o USING ERRCODE = 'CL001';
    END IF;
    v_b := r.e -> 'beneficiary';
    v_ben := nullif(r.e ->> 'beneficiary_id', '')::uuid;
    IF v_ben IS NULL THEN
      RAISE EXCEPTION 'Ligne % : bénéficiaire requis', r.o USING ERRCODE = 'CL001';
    END IF;
    IF jsonb_typeof(r.e -> 'amount') IS DISTINCT FROM 'number' OR (r.e ->> 'amount') !~ '^[0-9]{1,18}$'
       OR (r.e ->> 'amount')::bigint <= 0 THEN
      RAISE EXCEPTION 'Ligne % : montant entier strictement positif requis', r.o USING ERRCODE = 'CL001';
    END IF;
    v_amount := (r.e ->> 'amount')::bigint;
    IF v_ben = ANY (a_ben) THEN
      RAISE EXCEPTION 'Ligne % : un seul versement par bénéficiaire dans un lot', r.o USING ERRCODE = 'CL001';
    END IF;
    v_is_legal := false;
    IF jsonb_typeof(v_b) = 'object' THEN
      v_code := 'L-MCH-' || coalesce(v_b ->> 'participation_id', '');
    ELSIF jsonb_typeof(v_b) = 'string' THEN
      v_code := CASE v_b #>> '{}' WHEN 'ORGANIZER' THEN 'L-ORG-VERS' WHEN 'OPERATOR' THEN 'L-OPE-VERS'
                                  WHEN 'PLATFORM' THEN 'L-PLT-VERS' WHEN 'LEGAL' THEN 'L-LEGAL-CASSE' END;
      v_is_legal := (v_b #>> '{}') = 'LEGAL';
    END IF;
    IF v_code IS NULL THEN
      RAISE EXCEPTION 'Ligne % : bénéficiaire inconnu', r.o USING ERRCODE = 'CL001';
    END IF;
    -- 0108 (ADR-313) : un lot ne paie que le prestataire ou la plateforme.
    IF v_code NOT IN ('L-OPE-VERS', 'L-PLT-VERS', 'L-LEGAL-CASSE') THEN
      RAISE EXCEPTION 'Versement : en modèle plateforme, seul le prestataire ou la plateforme est payé'
        USING ERRCODE = 'CL001';
    END IF;
    SELECT a.id, a.owner_party_id INTO v_acc, v_owner FROM account a
     WHERE a.ledger_id = p_ledger AND a.code = v_code AND a.is_active AND a.family = 'CLAIM';
    IF v_acc IS NULL THEN
      RAISE EXCEPTION 'Ligne % : le bénéficiaire n''a pas de compte de droits dans ce grand livre', r.o
        USING ERRCODE = 'CL001';
    END IF;
    IF v_is_legal THEN
      IF v_ben <> lg.operator_id THEN
        RAISE EXCEPTION 'Ligne % : le compte légal se rattache au prestataire', r.o USING ERRCODE = 'CL001';
      END IF;
    ELSIF v_owner IS DISTINCT FROM v_ben THEN
      RAISE EXCEPTION 'Ligne % : le compte ne correspond pas au bénéficiaire', r.o USING ERRCODE = 'CL001';
    END IF;
    v_method := r.e ->> 'method';
    IF v_method = 'CASH' THEN
      RAISE EXCEPTION 'Ligne % : le moyen CASH n''est pas admis pour un versement', r.o USING ERRCODE = 'CL047';
    END IF;
    v_msisdn := nullif(btrim(coalesce(r.e ->> 'msisdn', '')), '');
    v_iban := nullif(btrim(coalesce(r.e ->> 'iban', '')), '');
    v_money := CASE v_method WHEN 'BANK_TRANSFER' THEN 'A-BANQUE' WHEN 'WAVE' THEN 'A-PSP-WAVE'
                             WHEN 'ORANGE_MONEY' THEN 'A-PSP-OM' END;
    IF v_money IS NULL THEN
      RAISE EXCEPTION 'Ligne % : moyen de versement inconnu', r.o USING ERRCODE = 'CL001';
    END IF;
    IF (v_method = 'BANK_TRANSFER' AND (v_iban IS NULL OR v_msisdn IS NOT NULL))
       OR (v_method <> 'BANK_TRANSFER' AND (v_msisdn IS NULL OR v_iban IS NOT NULL)) THEN
      RAISE EXCEPTION 'Ligne % : destination absente ou incohérente avec le moyen', r.o USING ERRCODE = 'CL001';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM account a WHERE a.ledger_id = p_ledger AND a.code = v_money AND a.is_active) THEN
      RAISE EXCEPTION 'Ligne % : compte d''argent du moyen absent du grand livre', r.o USING ERRCODE = 'CL001';
    END IF;
    a_acc := array_append(a_acc, v_acc);       a_ben := array_append(a_ben, v_ben);
    a_amt := array_append(a_amt, v_amount);    a_meth := array_append(a_meth, v_method);
    a_msisdn := array_append(a_msisdn, v_msisdn); a_iban := array_append(a_iban, v_iban);
    a_legal := array_append(a_legal, v_is_legal);
    a_op := array_append(a_op, v_code = 'L-OPE-VERS');
    v_total := v_total + v_amount;
  END LOOP;
  v_n := cardinality(a_acc);
  SELECT id INTO v_pending FROM account
   WHERE ledger_id = p_ledger AND code = 'L-VERS-ENCOURS' AND is_active;
  IF v_pending IS NULL THEN
    RAISE EXCEPTION 'Compte des versements en cours absent du grand livre' USING ERRCODE = 'CL001';
  END IF;

  -- 2. Verrous, dans l'ordre de interfaces.md : autorité (partagé), lot, comptes de droits par identifiant
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('debit-authority:' || p_ledger, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended(v_key, 0));

  -- Rejeu (NFR-001) : le lot existe déjà ; même contenu : même résultat sans écriture, sinon CL002.
  IF EXISTS (SELECT 1 FROM payout WHERE approval_request_id = p_approval_request) THEN
    IF (SELECT count(*) FROM payout WHERE approval_request_id = p_approval_request) <> v_n
       OR EXISTS (
         SELECT 1 FROM unnest(a_ben, a_amt, a_meth, a_acc) AS u(b, a, m, c)
          WHERE NOT EXISTS (SELECT 1 FROM payout x
                             WHERE x.approval_request_id = p_approval_request AND x.beneficiary_id = u.b
                               AND x.amount = u.a AND x.method = u.m AND x.origin_account_id = u.c)) THEN
      RAISE EXCEPTION 'Lot % déjà écrit avec un contenu différent', p_approval_request USING ERRCODE = 'CL002';
    END IF;
    RETURN (SELECT jsonb_build_object('transaction_id', min(x.initiated_tx_id::text)::uuid,
                                      'payout_ids', jsonb_agg(x.id ORDER BY u.o))
              FROM unnest(a_ben) WITH ORDINALITY AS u(b, o)
              JOIN payout x ON x.approval_request_id = p_approval_request AND x.beneficiary_id = u.b);
  END IF;

  -- Demande d'approbation (renforcement du porteur, 17/11/2026) : action PAYOUT, acceptée (APPROVED : statut porté
  -- par la demande pendant l'exécution de l'action, avant EXECUTED), auteur = demandeur, valideur = décideur.
  IF ar.action <> 'PAYOUT' THEN
    RAISE EXCEPTION 'Demande d''approbation : action % au lieu de PAYOUT', ar.action USING ERRCODE = 'CL001';
  END IF;
  IF ar.status <> 'APPROVED' THEN
    RAISE EXCEPTION 'Demande d''approbation non acceptée (statut %)', ar.status USING ERRCODE = 'CL029';
  END IF;
  IF ar.requested_by IS DISTINCT FROM p_actor OR ar.decided_by IS DISTINCT FROM p_approver THEN
    RAISE EXCEPTION 'Demande d''approbation : auteur ou valideur différent de ceux de la demande'
      USING ERRCODE = 'CL001';
  END IF;

  PERFORM 1 FROM account a
   WHERE a.ledger_id = p_ledger AND a.family = 'CLAIM'
     AND (a.id = ANY (a_acc) OR a.owner_party_id = ANY (a_ben)
          OR (true = ANY (a_op) AND a.owner_party_id IS NOT NULL))   -- 0108 : droits du versement unique
   ORDER BY a.id FOR NO KEY UPDATE;

  -- 3. Borne : droit net relu (après les verrous : nouvelle lecture), déjà net des versements INITIATED
  FOR i IN 1 .. v_n LOOP
    IF a_op[i] THEN
      -- 0108 : versement unique du prestataire = somme SIGNEE des droits nets de toutes les parties
      -- autres que la plateforme (commerçants, organisateur, prestataire), créance restante comprise
      -- (retenue P3) ; la redevance de la plateforme reste à part.
      SELECT coalesce(-sum(p.amount), 0) INTO v_exp FROM posting p
        JOIN account a ON a.id = p.account_id
        JOIN party pt ON pt.id = a.owner_party_id
       WHERE a.ledger_id = p_ledger AND a.family = 'CLAIM' AND pt.kind <> 'PLATFORM';
      IF v_exp <= 0 OR a_amt[i] <> v_exp THEN
        RAISE EXCEPTION 'Versement de % refusé : droits nets à solder de %', a_amt[i], v_exp
          USING ERRCODE = 'CL055';
      END IF;
      CONTINUE;
    END IF;
    IF a_legal[i] THEN
      SELECT -coalesce(sum(p.amount), 0) INTO v_net FROM posting p WHERE p.account_id = a_acc[i];
    ELSE
      SELECT -coalesce(sum(p.amount), 0) INTO v_net FROM posting p JOIN account a ON a.id = p.account_id
       WHERE a.ledger_id = p_ledger AND a.family = 'CLAIM' AND a.owner_party_id = a_ben[i];
    END IF;
    IF a_amt[i] > v_net THEN
      RAISE EXCEPTION 'Versement de % refusé : droit net disponible de %', a_amt[i], v_net USING ERRCODE = 'CL055';
    END IF;
  END LOOP;

  -- 4. Écriture : un débit par bénéficiaire, un crédit du total sur L-VERS-ENCOURS (buildPayoutInitiated)
    -- 0108 : une ligne par compte de droit non nul (débit des positifs, crédit des négatifs).
    v_lines := '[]'::jsonb;
    FOR i IN 1 .. v_n LOOP
      IF a_op[i] THEN
        v_lines := v_lines || (
          SELECT jsonb_agg(jsonb_build_object('account_id', x.id, 'amount', x.bal, 'memo', 'Versement initié')
                           ORDER BY x.id)
            FROM (SELECT a.id, coalesce(-sum(p.amount), 0) AS bal
                    FROM account a
                    JOIN party pt ON pt.id = a.owner_party_id
                    LEFT JOIN posting p ON p.account_id = a.id
                   WHERE a.ledger_id = p_ledger AND a.family = 'CLAIM' AND pt.kind <> 'PLATFORM'
                   GROUP BY a.id) x
           WHERE x.bal <> 0);
      ELSE
        v_lines := v_lines || jsonb_build_array(
          jsonb_build_object('account_id', a_acc[i], 'amount', a_amt[i], 'memo', 'Versement initié'));
      END IF;
    END LOOP;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object('account_id', v_pending, 'amount', -v_total,
                                                               'memo', 'Versements en cours'));
  v_event := CASE WHEN lg.scope_type = 'EVENT' THEN lg.scope_id END;
  v_tx := post_transaction(p_ledger, 'PAYOUT_INITIATED', v_key, clock_timestamp(), 'BACKOFFICE', v_lines, v_event,
                           NULL, p_actor, p_approver, NULL, NULL, NULL,
                           jsonb_build_object('approval_request_id', p_approval_request));
  FOR i IN 1 .. v_n LOOP
    INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status, initiated_by, approved_by,
                        initiated_tx_id, approval_request_id, origin_account_id, msisdn, iban)
    VALUES (lg.operator_id, p_ledger, a_ben[i], a_amt[i], a_meth[i], 'INITIATED', p_actor, p_approver,
            v_tx, p_approval_request, a_acc[i], a_msisdn[i], a_iban[i])
    RETURNING id INTO v_pid;
    v_ids := v_ids || to_jsonb(v_pid);
  END LOOP;
  RETURN jsonb_build_object('transaction_id', v_tx, 'payout_ids', v_ids);
END $function$;

CREATE OR REPLACE FUNCTION public.enter_payout_result(p_payout uuid, p_outcome text, p_ref text, p_reason text, p_actor uuid)
 RETURNS payout
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  IF po.status <> 'INITIATED' THEN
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
END $function$;

CREATE OR REPLACE FUNCTION public.validate_payout(p_payout uuid, p_actor uuid)
 RETURNS payout
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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

  IF po.status <> 'PREPARED' THEN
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
END $function$;

CREATE OR REPLACE FUNCTION public.validate_payout_result(p_payout uuid, p_entry_no integer, p_actor uuid)
 RETURNS payout
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  IF po.status <> 'INITIATED' OR po.result_kind IS NULL THEN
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
END $function$;

CREATE OR REPLACE FUNCTION public.settle_payout(p_payout uuid, p_outcome text, p_ref text, p_reason text, p_actor uuid)
 RETURNS payout
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE po payout%ROWTYPE;
BEGIN
  -- FR-004 (ADR-397, ADR-407) : aucun versement ne se règle par une seule personne. Le droit
  -- d'exécution est gardé ; les réponses (introuvable, autre prestataire, CL098) sont inchangées.
  SELECT * INTO po FROM payout WHERE id = p_payout;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  PERFORM assert_tenant(po.operator_id);
  RAISE EXCEPTION 'Versement : en modèle plateforme, le résultat est saisi puis validé'
    USING ERRCODE = 'CL098';
END $function$;

CREATE OR REPLACE FUNCTION public.ops_prepare_due_payouts(p_now timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_now timestamptz := least(coalesce(p_now, clock_timestamp()), clock_timestamp());
  c record; s record; po payout%ROWTYPE; v_amount bigint; v_acc uuid; n int := 0;
BEGIN
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('closed-day-calendar', 0));
  FOR c IN
    SELECT l.id AS ledger_id, l.operator_id, e.id AS event_id, e.timezone
      FROM ledger l
      JOIN event e ON l.scope_type = 'EVENT' AND l.scope_id = e.id
     WHERE l.status <> 'LOCKED'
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
END $function$;

CREATE OR REPLACE FUNCTION public.payout_transition_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
    -- CL029 conservé pour un versement initié (0085) ; CL098 pour la préparation.
    RAISE EXCEPTION 'Versement : transition % -> % interdite', OLD.status, NEW.status
      USING ERRCODE = CASE WHEN OLD.status = 'INITIATED' THEN 'CL029' ELSE 'CL098' END;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.royalty_payout_link_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.payout_id IS DISTINCT FROM OLD.payout_id
     AND NOT (OLD.status <> 'PAID' AND NEW.status = 'PAID') THEN
    RAISE EXCEPTION 'Redevance : le versement ne se lie qu''au paiement' USING ERRCODE = 'CL101';
  END IF;
  -- La règle ci-dessus impose qu'un lien ne change qu'au paiement : le contrôle qui suit vaut donc
  -- aussi pour tout nouveau lien.
  IF NEW.status = 'PAID' AND OLD.status <> 'PAID' THEN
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
END $function$;

CREATE OR REPLACE VIEW issuance_coverage WITH (security_invoker = true) AS
 WITH conv AS (
         SELECT a.ledger_id,
            sum(
                CASE
                    WHEN jt.type = 'REVERSAL'::text THEN - GREATEST(- p.amount, 0::bigint)
                    ELSE GREATEST(p.amount, 0::bigint)
                END)::bigint AS converted
           FROM account a
             JOIN posting p ON p.account_id = a.id
             JOIN journal_transaction jt ON jt.id = p.transaction_id
          WHERE a.code = 'C-CONVERSION'::text
          GROUP BY a.ledger_id
        ), grp AS (
         SELECT a.ledger_id,
                CASE
                    WHEN COALESCE(o.type, jt.type) = ANY (ARRAY['DEPOSIT_TAKEN'::text, 'DEPOSIT_REFUNDED'::text]) THEN 'DEPOSIT'::text
                    ELSE COALESCE(o.type, jt.type)
                END AS etype,
                CASE
                    WHEN COALESCE(o.type, jt.type) = ANY (ARRAY['DEPOSIT_TAKEN'::text, 'DEPOSIT_REFUNDED'::text]) THEN 'dep:'::text || a.id
                    ELSE COALESCE(jt.reverses_id, jt.id)::text
                END AS gid,
            sum(- p.amount)::bigint AS net
           FROM account a
             JOIN posting p ON p.account_id = a.id
             JOIN journal_transaction jt ON jt.id = p.transaction_id
             LEFT JOIN journal_transaction o ON o.id = jt.reverses_id
          WHERE a.purpose = 'WALLET_PAID'::text
          GROUP BY a.ledger_id, (
                CASE
                    WHEN COALESCE(o.type, jt.type) = ANY (ARRAY['DEPOSIT_TAKEN'::text, 'DEPOSIT_REFUNDED'::text]) THEN 'DEPOSIT'::text
                    ELSE COALESCE(o.type, jt.type)
                END), (
                CASE
                    WHEN COALESCE(o.type, jt.type) = ANY (ARRAY['DEPOSIT_TAKEN'::text, 'DEPOSIT_REFUNDED'::text]) THEN 'dep:'::text || a.id
                    ELSE COALESCE(jt.reverses_id, jt.id)::text
                END)
        ), w AS (
         SELECT grp.ledger_id,
            sum(grp.net) FILTER (WHERE grp.etype = ANY (ARRAY['TOPUP'::text, 'TOPUP_CASH'::text, 'TOPUP_OTHER'::text]))::bigint AS issued,
            sum(grp.net)::bigint AS wallets_paid,
            sum(GREATEST(- grp.net, 0::bigint)) FILTER (WHERE grp.etype = 'PURCHASE'::text)::bigint AS spent,
            sum(GREATEST(- grp.net, 0::bigint)) FILTER (WHERE grp.etype = 'BREAKAGE'::text)::bigint AS breakage,
            sum(GREATEST(- grp.net, 0::bigint)) FILTER (WHERE grp.etype <> ALL (ARRAY['TOPUP'::text, 'TOPUP_CASH'::text, 'TOPUP_OTHER'::text, 'PURCHASE'::text, 'BREAKAGE'::text]))::bigint AS other_out,
            sum(GREATEST(grp.net, 0::bigint)) FILTER (WHERE grp.etype <> ALL (ARRAY['TOPUP'::text, 'TOPUP_CASH'::text, 'TOPUP_OTHER'::text]))::bigint AS credited_other
           FROM grp
          GROUP BY grp.ledger_id
        )
 SELECT l.id AS ledger_id,
    l.currency,
    COALESCE(c.converted, 0::bigint) AS converted,
    COALESCE(w.issued, 0::bigint) AS issued,
    COALESCE(w.wallets_paid, 0::bigint) AS wallets_paid,
    COALESCE(c.converted, 0::bigint) - COALESCE(w.wallets_paid, 0::bigint) - COALESCE(w.spent, 0::bigint) - COALESCE(w.breakage, 0::bigint) - COALESCE(w.other_out, 0::bigint) AS gap,
    COALESCE(w.credited_other, 0::bigint) AS credited_other,
    COALESCE(w.spent, 0::bigint) AS spent,
    COALESCE(w.breakage, 0::bigint) AS breakage,
    COALESCE(w.other_out, 0::bigint) AS other_out
   FROM ledger l
     LEFT JOIN conv c ON c.ledger_id = l.id
     LEFT JOIN w ON w.ledger_id = l.id
  WHERE l.scope_type = ANY (ARRAY['EVENT'::text, 'ORGANIZER'::text]);

CREATE OR REPLACE VIEW platform_cash_position WITH (security_invoker = true) AS
 SELECT l.currency,
    l.id AS ledger_id,
        CASE
            WHEN l.scope_type = 'EVENT'::text THEN l.scope_id
            ELSE NULL::uuid
        END AS event_id,
    l.operator_id,
    a.code AS account_code,
    COALESCE(sum(p.amount), 0::numeric)::bigint AS balance
   FROM ledger l
     JOIN account a ON a.ledger_id = l.id AND a.family = 'ASSET'::account_family AND a.owner_party_id = l.issuer_id
     LEFT JOIN posting p ON p.account_id = a.id
  WHERE l.scope_type = ANY (ARRAY['EVENT'::text, 'ORGANIZER'::text])
  GROUP BY l.id, a.id;

CREATE OR REPLACE VIEW desk_debt WITH (security_invoker = true) AS
 SELECT l.id AS ledger_id,
        CASE
            WHEN l.scope_type = 'EVENT'::text THEN l.scope_id
            ELSE NULL::uuid
        END AS event_id,
    d.desk_holder_id,
    d.in_cash_desks,
    d.in_transit,
    d.deposited,
    d.written_off,
    d.in_cash_desks + d.in_other_accounts + d.in_transit AS outstanding,
    d.in_other_accounts
   FROM ledger l
     CROSS JOIN LATERAL ( SELECT ( SELECT t.owner_party_id
                   FROM account t
                  WHERE t.ledger_id = l.id AND t.code = 'A-TRANSIT'::text) AS desk_holder_id,
            COALESCE(sum(p.amount) FILTER (WHERE a.code ~~ 'A-CAISSE-%'::text), 0::numeric)::bigint AS in_cash_desks,
            COALESCE(sum(p.amount) FILTER (WHERE a.code ~~ 'A-AUTRE-%'::text), 0::numeric)::bigint AS in_other_accounts,
            COALESCE(sum(p.amount) FILTER (WHERE a.code = 'A-TRANSIT'::text), 0::numeric)::bigint AS in_transit,
            COALESCE(- sum(p.amount) FILTER (WHERE jt.type = 'CASH_DEPOSIT'::text), 0::numeric)::bigint AS deposited,
            COALESCE(- sum(p.amount) FILTER (WHERE jt.type = 'DESK_DEBT_TO_OPERATOR'::text), 0::numeric)::bigint AS written_off
           FROM account a
             JOIN posting p ON p.account_id = a.id
             JOIN journal_transaction jt ON jt.id = p.transaction_id
          WHERE a.ledger_id = l.id AND (a.code = 'A-TRANSIT'::text OR a.code ~~ 'A-CAISSE-%'::text OR a.code ~~ 'A-AUTRE-%'::text)) d
  WHERE l.scope_type = ANY (ARRAY['EVENT'::text, 'ORGANIZER'::text]);

CREATE OR REPLACE VIEW operator_payout_justification WITH (security_invoker = true) AS
 SELECT l.id AS ledger_id,
    po.id AS payout_id,
    a.owner_party_id AS party_id,
    pt.kind AS party_kind,
    a.code AS account_code,
    p.amount
   FROM payout po
     JOIN ledger l ON l.id = po.ledger_id AND l.scope_type = ANY (ARRAY['EVENT'::text, 'ORGANIZER'::text]) AND po.beneficiary_id = l.operator_id
     JOIN posting p ON p.transaction_id = po.initiated_tx_id AND p.amount <> 0
     JOIN account a ON a.id = p.account_id AND a.owner_party_id IS NOT NULL AND a.owner_party_id <> l.issuer_id
     LEFT JOIN party pt ON pt.id = a.owner_party_id
UNION ALL
 SELECT l.id AS ledger_id,
    po.id AS payout_id,
    a.owner_party_id AS party_id,
    pt.kind AS party_kind,
    a.code AS account_code,
    (- sum(p.amount))::bigint AS amount
   FROM payout po
     JOIN ledger l ON l.id = po.ledger_id AND l.scope_type = ANY (ARRAY['EVENT'::text, 'ORGANIZER'::text]) AND po.beneficiary_id = l.operator_id
     JOIN account a ON a.ledger_id = l.id AND a.family = 'CLAIM'::account_family
     JOIN party pt ON pt.id = a.owner_party_id AND pt.kind <> 'PLATFORM'::party_kind
     JOIN posting p ON p.account_id = a.id
  WHERE po.prepared_by_system AND (po.status = ANY (ARRAY['PREPARED'::text, 'BLOCKED'::text]))
  GROUP BY l.id, po.id, a.owner_party_id, pt.kind, a.code
 HAVING sum(p.amount) <> 0::numeric;

-- --------------------------------------------------------------------------------------------
-- T083 : justificatif détaillé d'un versement refait après un échec (ADR-431, précision du
-- 25/12/2026 ; OP-N389). Lecture seule. operator_payout_justification et validate_payout, qui
-- écrit au grand livre les lignes de cette vue, ne changent pas.
-- Détail = lignes du versement, plus celles des versements échoués depuis le dernier confirmé,
-- moins leur recrédit sur le compte d'origine. Le total reste donc le montant du versement.
-- L'ordre des versements soldés se lit dans le grand livre (posting.id), pas à l'horloge.
-- Droit : post-roles.sql, avec la vue actuelle.
-- --------------------------------------------------------------------------------------------
CREATE VIEW operator_payout_justification_detail WITH (security_invoker = true) AS
WITH settled AS (
  SELECT po.id, po.ledger_id, po.beneficiary_id, po.status, po.amount, po.origin_account_id,
         (SELECT min(p.id) FROM posting p WHERE p.transaction_id = po.settled_tx_id) AS seq
    FROM payout po
   WHERE po.prepared_by_system AND po.status IN ('CONFIRMED', 'FAILED')
), failures AS (
  SELECT po.ledger_id, po.id AS payout_id, f.id AS failed_id, f.amount, f.origin_account_id
    FROM payout po
    JOIN ledger l ON l.id = po.ledger_id AND l.scope_type IN ('EVENT', 'ORGANIZER')
    JOIN settled f ON f.ledger_id = po.ledger_id AND f.beneficiary_id = po.beneficiary_id
                  AND f.status = 'FAILED' AND f.id <> po.id
    LEFT JOIN settled me ON me.id = po.id
   WHERE (me.id IS NULL OR f.seq < me.seq)
     AND NOT EXISTS (SELECT 1 FROM settled c
                      WHERE c.ledger_id = po.ledger_id AND c.beneficiary_id = po.beneficiary_id
                        AND c.status = 'CONFIRMED' AND c.seq > f.seq
                        AND (me.id IS NULL OR c.seq < me.seq))
), parts AS (
  SELECT j.ledger_id, j.payout_id, j.party_id, j.party_kind, j.account_code, j.amount
    FROM operator_payout_justification j
  UNION ALL
  SELECT x.ledger_id, x.payout_id, j.party_id, j.party_kind, j.account_code, j.amount
    FROM failures x
    JOIN operator_payout_justification j ON j.payout_id = x.failed_id
  UNION ALL
  SELECT x.ledger_id, x.payout_id, a.owner_party_id, pt.kind, a.code, -x.amount
    FROM failures x
    JOIN account a ON a.id = x.origin_account_id
    LEFT JOIN party pt ON pt.id = a.owner_party_id
)
SELECT ledger_id, payout_id, party_id, party_kind, account_code, sum(amount)::bigint AS amount
  FROM parts
 GROUP BY ledger_id, payout_id, party_id, party_kind, account_code
HAVING sum(amount) <> 0;

-- Lecture de la plateforme : seule la source change.
CREATE OR REPLACE FUNCTION public.operator_payout_justification_for_platform(p_operator uuid, p_event uuid)
 RETURNS TABLE(ledger_id uuid, payout_id uuid, party_id uuid, party_kind party_kind, account_code text, amount bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT v.ledger_id, v.payout_id, v.party_id, v.party_kind, v.account_code, v.amount
    FROM operator_payout_justification_detail v
    JOIN ledger l ON l.id = v.ledger_id
   WHERE l.operator_id = p_operator AND l.scope_type = 'EVENT' AND l.scope_id = p_event
   ORDER BY v.payout_id, v.account_code
$function$;
