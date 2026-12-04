-- Mission J (conversion en UV sur un compte de la plateforme), lot WP01 : modèle PLATFORM.
-- Décision du porteur 03/12/2026, ADR-313 ; décisions de plan P1 (la plateforme émet, tient
-- A-BANQUE et les A-PSP-*, le détenteur du guichet tient A-TRANSIT et les A-CAISSE-*) et P6
-- (C-CONVERSION) ;
-- interfaces.md E1 (défaut LEGACY) et E7 (event.funds_model recopié dans ledger.funds_model).
-- Fichier à faire relire par une personne (titulaires des comptes d'argent, modèle des fonds).
-- Aucun UPDATE de données existantes ; aucun GRANT/REVOKE ; aucun rôle nommé (droits : WP03,
-- post-roles.sql). Un événement ou un grand livre existant reste LEGACY, à l'octet près.
-- Réplication de la passerelle (0063) : le déclencheur edge_ref_event porte une liste de colonnes
-- figée qui n'inclut pas funds_model ; la colonne n'est donc pas répliquée vers la passerelle
-- (aucune rupture ; signalé).

-- 1. Colonnes funds_model (E1, E7).
ALTER TABLE event ADD COLUMN funds_model text NOT NULL DEFAULT 'LEGACY'
  CHECK (funds_model IN ('LEGACY', 'PLATFORM'));
ALTER TABLE ledger ADD COLUMN funds_model text NOT NULL DEFAULT 'LEGACY'
  CHECK (funds_model IN ('LEGACY', 'PLATFORM'));

-- Le modèle est immuable dès que le grand livre de l'événement existe.
CREATE FUNCTION event_funds_model_frozen() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.funds_model IS DISTINCT FROM OLD.funds_model
     AND EXISTS (SELECT 1 FROM ledger WHERE scope_type = 'EVENT' AND scope_id = OLD.id) THEN
    RAISE EXCEPTION 'Modèle des fonds : immuable après l''ouverture du grand livre'
      USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER event_funds_model_frozen BEFORE UPDATE OF funds_model ON event
  FOR EACH ROW EXECUTE FUNCTION event_funds_model_frozen();

-- 2. Détenteur du guichet : titulaire de A-TRANSIT. Droits : WP03 (post-roles.sql).
CREATE FUNCTION ledger_desk_holder(p_ledger uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT a.owner_party_id FROM account a WHERE a.ledger_id = p_ledger AND a.code = 'A-TRANSIT'
$$;

-- 3a. open_event_ledger : dernière définition 0105 (l. 223-282) ; LEGACY identique.
CREATE OR REPLACE FUNCTION open_event_ledger(p_event uuid) RETURNS uuid
LANGUAGE plpgsql SET search_path = public AS $$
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
  issuer := CASE ev.issuer WHEN 'OPERATOR' THEN ev.operator_id ELSE ev.organizer_id END;
  -- La plateforme est une partie unique ; la plus ancienne fait foi si une base d'essai en contient plusieurs.
  SELECT id INTO plt FROM party WHERE kind = 'PLATFORM' ORDER BY created_at, id LIMIT 1;
  IF plt IS NULL THEN
    RAISE EXCEPTION 'Événement : partie plateforme absente' USING ERRCODE = 'CL001';
  END IF;
  SELECT breakage_destination INTO dest FROM jurisdiction_profile WHERE id = ev.jurisdiction_id;
  -- Modèle des fonds (ADR-313) : en PLATFORM, la plateforme émet les UV et tient A-BANQUE ;
  -- le détenteur du guichet (holder) tient A-TRANSIT et les A-CAISSE-*. En LEGACY, rien ne change.
  IF ev.funds_model = 'PLATFORM' THEN
    owner_h_bank := plt; issuer := plt;
  ELSE
    owner_h_bank := holder;
  END IF;

  INSERT INTO ledger (operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id,
                      funds_model)
  VALUES (ev.operator_id, 'EVENT', p_event, ev.currency, issuer,
          CASE ev.funds_model WHEN 'PLATFORM' THEN plt ELSE holder END, ev.funds_model)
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
   WHERE (a.code <> 'L-LEGAL-CASSE' OR dest = 'LEGAL_ACCOUNT')
     AND (a.code <> 'C-CONVERSION' OR ev.funds_model = 'PLATFORM');
  RETURN lg;
END $$;


-- 3b. open_cash_session : dernière définition 0036 (l. 221-310) ; seul le titulaire de la caisse
-- change, en PLATFORM. Droits inchangés (CREATE OR REPLACE).
CREATE OR REPLACE FUNCTION open_cash_session(p_device uuid, p_actor uuid)
RETURNS TABLE (cash_session_id uuid, cash_account_id uuid, account_code text, ledger_id uuid,
               event_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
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
    -- Modèle plateforme : la caisse est tenue par le détenteur du guichet, non par la plateforme.
    IF lg.funds_model = 'PLATFORM' THEN
      v_owner := ledger_desk_holder(lg.id);
      IF v_owner IS NULL THEN
        RAISE EXCEPTION 'Caisse : détenteur du guichet introuvable' USING ERRCODE = 'CL001';
      END IF;
    ELSE
      v_owner := lg.funds_holder_id;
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
END $$;
