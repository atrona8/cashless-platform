-- Mission J (conversion en UV sur un compte de la plateforme), lot WP03 : vues de la plateforme,
-- versement unique au prestataire, couverture de l'émission.
-- Décision du porteur 03/12/2026, ADR-313 ; décisions de plan P1 à P6 (plan.md, « Précisions du
-- plan » points 3 et 4) ; interfaces.md §1.6 et E4.
-- Fichier à faire relire par une personne (versement unique, droits de lecture croisée des vues).
-- Aucun UPDATE de données existantes ; aucun GRANT/REVOKE ; aucun rôle nommé (droits : post-
-- roles.sql,
-- lot WP03). Un grand livre LEGACY ne change pas : create_payout_batch y garde son comportement.
--
-- 1. Quatre vues security_invoker (la RLS de ledger, account, posting, journal_transaction, payout
-- et
--    party s'applique au lecteur : un prestataire ne lit que ses grands livres), grands livres
--    PLATFORM
--    seuls. Montants : convention du kit (débit positif). Sommes lues dans posting, jamais dans
--    trial_balance (vue du propriétaire, sans security_invoker).
-- 2. check_issuance_coverage : ouvre une anomalie ISSUANCE_COVERAGE_GAP, une par grand livre et par
-- jour.
-- 3. create_payout_batch : branche PLATFORM (seuls le prestataire et la plateforme sont payés ; le
--    versement du prestataire solde exactement la somme signée des droits nets des parties autres que
--    la plateforme (commerçants, organisateur, prestataire ; retenue P3 comprise) ; une ligne par
--    compte de droit non nul ; le compte légal et la plateforme sont aussi admis). Le SQL
--    construit lui-même les
--    lignes de PAYOUT_INITIATED (forme de 0085) : la branche PLATFORM les construit aussi en SQL.

-- 1. Vues
-- -------------------------------------------------------------------------------------------
-- platform_cash_position : comptes d'argent (ASSET) dont la plateforme est titulaire (issuer_id
-- d'un
-- grand livre PLATFORM). Solde en convention du kit (débit positif).
CREATE VIEW platform_cash_position WITH (security_invoker = true) AS
SELECT l.currency, l.id AS ledger_id,
       CASE WHEN l.scope_type = 'EVENT' THEN l.scope_id END AS event_id,
       l.operator_id, a.code AS account_code,
       coalesce(sum(p.amount), 0)::bigint AS balance
  FROM ledger l
  JOIN account a ON a.ledger_id = l.id AND a.family = 'ASSET' AND a.owner_party_id = l.issuer_id
  LEFT JOIN posting p ON p.account_id = a.id
 WHERE l.funds_model = 'PLATFORM'
 GROUP BY l.id, a.id;
REVOKE ALL ON platform_cash_position FROM PUBLIC;

-- desk_debt : dette du détenteur du guichet envers la plateforme = soldes de A-CAISSE-* et
-- A-TRANSIT
-- (les dépôts et les passages en créance les ont déjà réduits ; deposited et written_off sont
-- informatifs, lus par type de transaction).
CREATE VIEW desk_debt WITH (security_invoker = true) AS
SELECT l.id AS ledger_id,
       CASE WHEN l.scope_type = 'EVENT' THEN l.scope_id END AS event_id,
       d.desk_holder_id, d.in_cash_desks, d.in_transit, d.deposited, d.written_off,
       d.in_cash_desks + d.in_transit AS outstanding
  FROM ledger l
  CROSS JOIN LATERAL (
    SELECT (SELECT t.owner_party_id FROM account t
             WHERE t.ledger_id = l.id AND t.code = 'A-TRANSIT') AS desk_holder_id,
           coalesce(sum(p.amount) FILTER (WHERE a.code LIKE 'A-CAISSE-%'), 0)::bigint
             AS in_cash_desks,
           coalesce(sum(p.amount) FILTER (WHERE a.code = 'A-TRANSIT'), 0)::bigint AS in_transit,
           coalesce(-sum(p.amount) FILTER (WHERE jt.type = 'CASH_DEPOSIT'), 0)::bigint AS deposited,
           coalesce(-sum(p.amount) FILTER (WHERE jt.type = 'DESK_DEBT_TO_OPERATOR'), 0)::bigint
             AS written_off
      FROM account a
      JOIN posting p ON p.account_id = a.id
      JOIN journal_transaction jt ON jt.id = p.transaction_id
     WHERE a.ledger_id = l.id AND (a.code = 'A-TRANSIT' OR a.code LIKE 'A-CAISSE-%')) d
 WHERE l.funds_model = 'PLATFORM';
REVOKE ALL ON desk_debt FROM PUBLIC;

-- issuance_coverage : l'argent converti (débits de C-CONVERSION, contre-passations comprises) égale
-- les
-- UV émises par TOPUP et TOPUP_CASH (crédits des WALLET_PAID, contre-passations comprises) : gap =
-- 0.
-- credited_other : crédits de WALLET_PAID par d'autres types (par exemple un ADJUSTMENT à deux
-- personnes) ; hors gap, lu par la plateforme. wallets_paid : solde actuel des portefeuilles.
CREATE VIEW issuance_coverage WITH (security_invoker = true) AS
SELECT l.id AS ledger_id, l.currency, c.converted, c.issued, c.wallets_paid,
       c.converted - c.issued AS gap, c.credited_other
  FROM ledger l
  CROSS JOIN LATERAL (
    SELECT coalesce(sum(CASE WHEN a.code <> 'C-CONVERSION' THEN 0
                             WHEN jt.type = 'REVERSAL' THEN -greatest(-p.amount, 0)
                             ELSE greatest(p.amount, 0) END), 0)::bigint AS converted,
           coalesce(sum(-p.amount) FILTER (WHERE a.purpose = 'WALLET_PAID'
             AND (CASE WHEN jt.type = 'REVERSAL' THEN o.type ELSE jt.type END)
                 IN ('TOPUP', 'TOPUP_CASH')), 0)::bigint AS issued,
           coalesce(sum(-p.amount) FILTER (WHERE a.purpose = 'WALLET_PAID'), 0)::bigint
             AS wallets_paid,
           coalesce(sum(greatest(-p.amount, 0)) FILTER (WHERE a.purpose = 'WALLET_PAID'
             AND jt.type <> 'REVERSAL' AND jt.type NOT IN ('TOPUP', 'TOPUP_CASH')), 0)::bigint
             AS credited_other
      FROM account a
      JOIN posting p ON p.account_id = a.id
      JOIN journal_transaction jt ON jt.id = p.transaction_id
      LEFT JOIN journal_transaction o ON o.id = jt.reverses_id
     WHERE a.ledger_id = l.id AND (a.code = 'C-CONVERSION' OR a.purpose = 'WALLET_PAID')) c
 WHERE l.funds_model = 'PLATFORM';
REVOKE ALL ON issuance_coverage FROM PUBLIC;

-- operator_payout_justification : pour chaque versement dont le bénéficiaire est le prestataire,
-- une
-- ligne par compte de droit soldé (les lignes de la plateforme et le compte des versements en cours
-- sont exclus : titulaire plateforme ou absent).
CREATE VIEW operator_payout_justification WITH (security_invoker = true) AS
SELECT l.id AS ledger_id, po.id AS payout_id, a.owner_party_id AS party_id, pt.kind AS party_kind,
       a.code AS account_code, p.amount
  FROM payout po
  JOIN ledger l ON l.id = po.ledger_id AND l.funds_model = 'PLATFORM'
               AND po.beneficiary_id = l.operator_id
  JOIN posting p ON p.transaction_id = po.initiated_tx_id AND p.amount <> 0
  JOIN account a ON a.id = p.account_id AND a.owner_party_id IS NOT NULL
               AND a.owner_party_id <> l.issuer_id
  LEFT JOIN party pt ON pt.id = a.owner_party_id;
REVOKE ALL ON operator_payout_justification FROM PUBLIC;

-- 2. check_issuance_coverage
-- ------------------------------------------------------------------------
-- Une anomalie par grand livre et par jour UTC (clé coverage:<grand livre>:<date> dans detail).
CREATE UNIQUE INDEX anomaly_issuance_gap_daily ON anomaly ((detail ->> 'key'))
 WHERE kind = 'ISSUANCE_COVERAGE_GAP';

CREATE FUNCTION check_issuance_coverage(p_ledger uuid) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_operator uuid := tenant_of_ledger(p_ledger);
  v_gap bigint;
  v_cur text;
BEGIN
  PERFORM assert_tenant(v_operator);
  SELECT c.gap, c.currency INTO v_gap, v_cur FROM issuance_coverage c WHERE c.ledger_id = p_ledger;
  IF v_gap IS NULL THEN
    RETURN 0;                                  -- grand livre LEGACY : aucune couverture à contrôler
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
END $$;
REVOKE ALL ON FUNCTION check_issuance_coverage(uuid) FROM PUBLIC;

-- 3. create_payout_batch
-- ----------------------------------------------------------------------------
-- Dernière définition : 0085_payouts.sql l. 127-298. Seules les lignes annoncées changent (branche
-- PLATFORM) ; signature, retour, SECURITY DEFINER et search_path identiques. LEGACY : corps
-- identique.
-- Erreurs : CL001 contenu invalide, CL002 lot rejoué avec un autre contenu, CL047 moyen CASH, CL055 au-delà du droit.
CREATE OR REPLACE FUNCTION create_payout_batch(p_ledger uuid, p_approval_request uuid, p_lines jsonb, p_actor uuid,
                                    p_approver uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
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
  a_op boolean[] := '{}'; v_exp bigint;                -- 0108 : ligne du prestataire en PLATFORM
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
    -- 0108 (ADR-313) : en modèle plateforme, un lot ne paie que le prestataire ou la plateforme.
    IF lg.funds_model = 'PLATFORM' AND v_code NOT IN ('L-OPE-VERS', 'L-PLT-VERS', 'L-LEGAL-CASSE') THEN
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
    a_op := array_append(a_op, lg.funds_model = 'PLATFORM' AND v_code = 'L-OPE-VERS');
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
  IF lg.funds_model = 'PLATFORM' THEN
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
  ELSE
    SELECT jsonb_agg(jsonb_build_object('account_id', u.c, 'amount', u.a, 'memo', 'Versement initié') ORDER BY u.o)
           || jsonb_build_array(jsonb_build_object('account_id', v_pending, 'amount', -v_total,
                                                   'memo', 'Versements en cours'))
      INTO v_lines FROM unnest(a_acc, a_amt) WITH ORDINALITY AS u(c, a, o);
  END IF;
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
END $$;
REVOKE ALL ON FUNCTION create_payout_batch(uuid, uuid, jsonb, uuid, uuid) FROM PUBLIC;
