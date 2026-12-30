-- Monde commun des suites pgTAP de la mission PE (pertes « Autre », migration 0168). Pas une
-- suite : le lanceur ignore les fichiers `_*.sql`. À inclure par `\ir` dans la transaction de la
-- suite, après CREATE EXTENSION pgtap.
CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN 'OK'; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.op(p text DEFAULT '168a01') RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id(p)::text, true) $$;

-- Prestataires 1 et 2 ; organisateurs b01 (événement) et b03 (autre organisateur du prestataire 1).
INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('168a00'), 'PLATFORM', 'Plateforme 0168', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('168a01'), 'OPERATOR', 'Prestataire 0168', 'SN'),
       (pg_temp.id('168a02'), 'OPERATOR', 'Autre prestataire 0168', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('168b01'), 'ORGANIZER', pg_temp.id('168a01'), 'Organisateur 0168', 'SN'),
       (pg_temp.id('168b03'), 'ORGANIZER', pg_temp.id('168a01'), 'Voisin 0168', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('168c01'), 'SN', 168001, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, status, ends_at,
                   other_payment_proof_threshold, other_payment_supervisor_threshold)
VALUES (pg_temp.id('168d01'), pg_temp.id('168a01'), pg_temp.id('168b01'), 'Événement 0168', 'XOF',
        'Africa/Dakar', pg_temp.id('168c01'), 'ORGANIZER', 'LIVE', clock_timestamp(),
        10000000, 10000000);
-- e01 caissier, e02 superviseur, e05 admin organisateur, e06 et e08 admins prestataire,
-- e07 admin d'un autre organisateur, e09 admin du prestataire 2.
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
SELECT pg_temp.id(u), pg_temp.id(o), 'https://idp.test', 's' || u, u || '@test', 'Personne ' || u
  FROM (VALUES ('168e01', '168a01'), ('168e02', '168a01'), ('168e05', '168a01'),
               ('168e06', '168a01'), ('168e07', '168a01'), ('168e08', '168a01'),
               ('168e09', '168a02'), ('168e10', '168a01')) v(u, o);
INSERT INTO role_assignment (operator_id, user_id, role, scope_type, scope_id)
SELECT pg_temp.id(o), pg_temp.id(u), r, t, pg_temp.id(s)
  FROM (VALUES ('168e01', '168a01', 'CASHIER', 'EVENT', '168d01'),
               ('168e02', '168a01', 'SUPERVISOR', 'EVENT', '168d01'),
               ('168e05', '168a01', 'ORGANIZER_ADMIN', 'ORGANIZER', '168b01'),
               ('168e06', '168a01', 'OPERATOR_ADMIN', 'OPERATOR', '168a01'),
               ('168e07', '168a01', 'ORGANIZER_ADMIN', 'ORGANIZER', '168b03'),
               ('168e08', '168a01', 'OPERATOR_ADMIN', 'OPERATOR', '168a01'),
               ('168e09', '168a02', 'OPERATOR_ADMIN', 'OPERATOR', '168a02'),
               ('168e10', '168a01', 'OPERATOR_ADMIN', 'OPERATOR', '168a01')) v(u, o, r, t, s);

CREATE FUNCTION pg_temp.lg() RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id('168d01') $$;
CREATE FUNCTION pg_temp.acc(p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM account WHERE ledger_id = pg_temp.lg() AND code = p_code $$;
CREATE FUNCTION pg_temp.ln(p_code text, p_amount bigint) RETURNS jsonb LANGUAGE sql AS
  $$ SELECT jsonb_build_object('account_id', pg_temp.acc(p_code), 'amount', p_amount) $$;
CREATE FUNCTION pg_temp.lw(p_amount bigint) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('account_id', a.id, 'amount', p_amount) FROM account a
   WHERE a.ledger_id = pg_temp.lg() AND a.purpose = 'WALLET_PAID' $$;
SELECT pg_temp.op();
SELECT open_event_ledger(pg_temp.id('168d01')), open_event_wallet(pg_temp.id('168d01'));

CREATE TEMP TABLE sess (s text PRIMARY KEY, id uuid);
CREATE TEMP TABLE buy (k text PRIMARY KEY, id uuid, tx uuid);
CREATE FUNCTION pg_temp.s(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM sess WHERE s = p $$;
CREATE FUNCTION pg_temp.b(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM buy WHERE k = p $$;
CREATE FUNCTION pg_temp.btx(p text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT tx FROM buy WHERE k = p $$;

-- Session neuve sur un terminal neuf ; achats « clé:montant » (Wave, ou moyen en 3e champ).
CREATE FUNCTION pg_temp.open(p_s text, p_buys text[]) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_dev uuid := gen_random_uuid(); v_sess uuid; b text; k text; a bigint; m text; t uuid;
BEGIN
  INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
  VALUES (v_dev, pg_temp.id('168a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id('168d01'),
          'PE-' || p_s);
  SELECT o.cash_session_id INTO v_sess FROM open_cash_session(v_dev, pg_temp.id('168e01')) o;
  INSERT INTO sess VALUES (p_s, v_sess);
  FOREACH b IN ARRAY p_buys LOOP
    k := split_part(b, ':', 1); a := split_part(b, ':', 2)::bigint;
    m := coalesce(nullif(split_part(b, ':', 3), ''), 'WAVE');
    PERFORM ensure_other_payment_account(pg_temp.lg(), m);
    t := post_transaction(pg_temp.lg(), 'TOPUP_OTHER', 'pe-buy:' || k, clock_timestamp(), 'ONLINE',
      jsonb_build_array(
        pg_temp.ln('A-AUTRE-' || CASE m WHEN 'WAVE' THEN 'WAVE' ELSE 'OM' END, a),
        pg_temp.ln('C-CONVERSION', -a), pg_temp.ln('C-CONVERSION', a), pg_temp.lw(-a)),
      pg_temp.id('168d01'));
    INSERT INTO buy VALUES (k, record_other_payment(gen_random_uuid(), t, v_sess, m, a, NULL,
      NULL, NULL, NULL, pg_temp.id('168e01')), t);
  END LOOP;
END $$;
-- Comptage (p_decl = total Wave déclaré ; autres moyens déclarés en entier) puis fermeture.
CREATE FUNCTION pg_temp.shut(p_s text, p_decl bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_sess uuid := pg_temp.s(p_s); v_dev uuid; c int; t uuid; d jsonb; l jsonb; v_in bigint;
        v_out bigint;
BEGIN
  SELECT device_id INTO v_dev FROM cash_session WHERE cash_session_id = v_sess;
  SELECT jsonb_agg(jsonb_build_object('other_method', x.other_method, 'amount',
           CASE x.other_method WHEN 'WAVE' THEN p_decl ELSE x.expected END)),
         sum(CASE x.other_method WHEN 'WAVE' THEN p_decl ELSE x.expected END),
         sum(x.expected),
         jsonb_agg(pg_temp.ln('A-AUTRE-' || CASE x.other_method WHEN 'WAVE' THEN 'WAVE'
                                            ELSE 'OM' END, -x.expected))
    INTO d, v_in, v_out, l FROM cash_session_other_totals(v_sess) x;
  c := count_cash_session(v_sess, 0, pg_temp.id('168e01'), v_dev);
  PERFORM record_other_counts(v_sess, c, pg_temp.id('168e01'), d);
  PERFORM begin_cash_close(v_sess, pg_temp.id('168e02'));
  IF v_in <> 0 THEN l := l || pg_temp.ln('A-TRANSIT', v_in); END IF;
  IF v_out <> v_in THEN l := l || pg_temp.ln('L-ORG-PERTES', v_out - v_in); END IF;
  t := post_transaction(pg_temp.lg(), 'CASH_CLOSE', 'cash-close:' || v_sess, clock_timestamp(),
    'ONLINE', l);
  PERFORM finish_cash_close(v_sess, pg_temp.id('168e02'), t);
END $$;

-- Écriture de perte : payeur +a, A-TRANSIT -a.
CREATE FUNCTION pg_temp.adj(p_key text, p_amount bigint, p_req text DEFAULT '168e06',
                            p_dec text DEFAULT '168e05') RETURNS uuid LANGUAGE sql AS $$
  SELECT post_transaction(pg_temp.lg(), 'ADJUSTMENT', p_key, clock_timestamp(), 'BACKOFFICE',
    jsonb_build_array(pg_temp.ln('L-ORG-PERTES', p_amount), pg_temp.ln('A-TRANSIT', -p_amount)),
    pg_temp.id('168d01'), NULL, pg_temp.id(p_req), pg_temp.id(p_dec)) $$;
-- Perte simple par la fonction : 'OK' ou SQLSTATE ; un refus annule aussi l'écriture.
CREATE FUNCTION pg_temp.lose(p_k text, p_amount bigint) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM record_other_payment_loss(pg_temp.b(p_k),
    pg_temp.adj('pe-loss:' || gen_random_uuid(), p_amount));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
-- Perte telle qu'écrite avant 0168 (sans la règle) : liaison directe par le propriétaire.
CREATE FUNCTION pg_temp.old_loss(p_k text, p_amount bigint) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE t uuid := pg_temp.adj('pe-old:' || gen_random_uuid(), p_amount);
BEGIN
  UPDATE other_payment SET loss_tx_id = t WHERE id = pg_temp.b(p_k);
  RETURN t;
END $$;
CREATE FUNCTION pg_temp.ids(p_keys text[]) RETURNS jsonb LANGUAGE sql AS $$
  SELECT coalesce(jsonb_agg(id ORDER BY id), '[]') FROM buy WHERE k = ANY (p_keys) $$;
CREATE FUNCTION pg_temp.approval(p_action text, p_target uuid, p_payload jsonb,
  p_req text DEFAULT '168e06', p_dec text DEFAULT '168e05', p_status text DEFAULT 'APPROVED')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_id uuid;
BEGIN
  INSERT INTO approval_request (operator_id, action, target_id, payload, requested_by)
  VALUES (pg_temp.id('168a01'), p_action, p_target, p_payload, pg_temp.id(p_req))
  RETURNING id INTO v_id;
  IF p_status <> 'PENDING' THEN
    UPDATE approval_request SET status = p_status, decided_by = pg_temp.id(p_dec),
           decided_at = clock_timestamp() WHERE id = v_id;
  END IF;
  RETURN v_id;
END $$;
CREATE FUNCTION pg_temp.gpayload(p_s text, p_amount bigint, p_keys text[],
                                 p_method text DEFAULT 'WAVE') RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('cash_session_id', pg_temp.s(p_s), 'other_method', p_method,
    'amount', p_amount, 'other_payment_ids', pg_temp.ids(p_keys),
    'reason', 'Jamais reçus.', 'scope_type', 'EVENT', 'scope_id', pg_temp.id('168d01')) $$;
-- Exécution d'une demande groupée : écriture puis fonction, annulées ensemble en cas de refus.
-- p_mut : retouche de l'écriture (clé, auteur) pour les refus CL001.
CREATE FUNCTION pg_temp.grun(p_approval uuid, p_amount bigint, p_key text DEFAULT NULL,
                             p_req text DEFAULT '168e06', p_dec text DEFAULT '168e05')
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  PERFORM record_other_payment_group_loss(p_approval,
    pg_temp.adj(coalesce(p_key, 'other-payment-group-loss:' || p_approval), greatest(p_amount, 1),
                p_req, p_dec));
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.group_loss(p_s text, p_amount bigint, p_keys text[],
  p_req text DEFAULT '168e06', p_dec text DEFAULT '168e05', p_status text DEFAULT 'APPROVED',
  p_method text DEFAULT 'WAVE') RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  -- L'écriture garde deux personnes distinctes même quand la demande n'en a qu'une.
  RETURN pg_temp.grun(pg_temp.approval('OTHER_PAYMENT_GROUP_LOSS', pg_temp.s(p_s),
    pg_temp.gpayload(p_s, p_amount, p_keys, p_method), p_req, p_dec, p_status), p_amount, NULL,
    p_req, CASE WHEN p_dec = p_req THEN '168e06' ELSE p_dec END);
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
CREATE FUNCTION pg_temp.loss_of(p_k text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT loss_tx_id FROM other_payment WHERE id = pg_temp.b(p_k) $$;
CREATE FUNCTION pg_temp.transit() RETURNS bigint LANGUAGE sql AS $$
  SELECT coalesce((SELECT balance FROM account_balance
                    WHERE account_id = pg_temp.acc('A-TRANSIT')), 0)::bigint $$;
-- Rapprochement d'un achat : ligne neuve puis pose de matched_tx_id.
-- DEFINER : le rapprochement réel passe par le propriétaire ; l'application n'écrit pas la ligne.
CREATE FUNCTION pg_temp.match(p_k text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_line bigint; o other_payment%ROWTYPE;
BEGIN
  SELECT * INTO o FROM other_payment WHERE id = pg_temp.b(p_k);
  INSERT INTO external_statement_line (operator_id, ledger_id, account_id, source, external_ref,
    value_date, amount, currency)
  VALUES (o.operator_id, o.ledger_id, pg_temp.acc('A-AUTRE-WAVE'), 'wave', gen_random_uuid(),
    '2026-01-10', o.amount, 'XOF') RETURNING id INTO v_line;
  UPDATE external_statement_line SET matched_tx_id = o.tx_id, matched_by = pg_temp.id('168e06'),
         matched_at = clock_timestamp() WHERE id = v_line;
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
-- Vide les contrôles différés, comme un COMMIT.
CREATE FUNCTION pg_temp.flush() RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  SET CONSTRAINTS ALL IMMEDIATE;
  SET CONSTRAINTS ALL DEFERRED;
  RETURN 'OK';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE;
END $$;
