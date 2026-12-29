-- Mission AL, WP05 (FR-007, FR-008 ; SPECIFICATION §5.4, §5.6) : toute vente et toute recharge
-- gardent leur version de configuration, toute ligne de frais garde sa règle.
--
-- Portée des deux gardes : les grands livres d'un événement qui existe (`ledger.scope_type =
-- 'EVENT'` et la ligne `event`), les seuls que le produit ouvre (`open_event_ledger`). Les
-- écritures passées ne sont pas relues.
--
-- Aucune version : elle est créée à l'ouverture du grand livre. Elle porte l'instantané des
-- réglages en colonnes de l'événement (sinon la cascade, qui ne lit les colonnes que sans version,
-- rendrait les défauts) : mêmes clés et mêmes formes que `eventSnapshot` (cascade.service.ts). En
-- vigueur depuis toujours, pour qu'une version écrite ensuite, à sa propre date, reste acceptée et
-- prenne le pas. Les grands livres déjà ouverts sans version sont complétés ici.

-- 1. Ouverture d'un grand livre d'événement : sa version de configuration -------------------------
-- SECURITY INVOKER (comme les deux gardes plus bas) : aucun droit de plus que celui qui ouvre ou
-- écrit. Une colonne de réglage ajoutée à `event` s'ajoute aussi à la liste
-- (config-version-snapshot.spec.ts le vérifie).
CREATE FUNCTION ledger_config_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO config_version (operator_id, scope_type, scope_id, valid_from, settings)
  SELECT e.operator_id, 'EVENT', e.id, '1970-01-01T00:00:00Z',
         (SELECT jsonb_object_agg(c.key,
                   -- Au-delà de 2^53, un texte, comme `jsonValue`.
                   CASE WHEN jsonb_typeof(c.value) <> 'number' THEN c.value
                        WHEN abs((c.value #>> '{}')::numeric) > 9007199254740991
                          THEN to_jsonb(c.value #>> '{}')
                        ELSE c.value END)
            FROM jsonb_each(to_jsonb(e)) c
           WHERE c.key IN (
             'identity_mode', 'activation_modes', 'lost_media_policy',
             'deposit_cash_return_single_max', 'other_payment_proof_threshold',
             'other_payment_supervisor_threshold', 'reversal_window_minutes',
             'tap_replay_window_seconds', 'sync_deadline_hours', 'card_topup_daily_max_per_card',
             'card_alert_cards_per_wallet', 'online_connect_timeout_ms', 'online_total_timeout_ms',
             'online_retries', 'pending_sync_seconds', 'reconcile_sync_seconds',
             'heartbeat_seconds', 'local_retention_days'))
    FROM event e
   WHERE e.id = NEW.scope_id
     AND NOT EXISTS (SELECT 1 FROM config_version c WHERE c.scope_type = 'EVENT' AND c.scope_id =
         e.id);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION ledger_config_version() FROM PUBLIC;
CREATE TRIGGER ledger_config_version AFTER INSERT ON ledger
  FOR EACH ROW WHEN (NEW.scope_type = 'EVENT') EXECUTE FUNCTION ledger_config_version();

-- 2. Reprise des grands livres ouverts sans version -----------------------------------------------
-- La RLS forcée cacherait les lignes à un propriétaire sans BYPASSRLS (cas RDS), et la reprise ne
-- ferait rien sans erreur : elle est levée sur les trois tables lues ou écrites, sous le verrou
-- exclusif de la transaction, puis rétablie (modèle 0146). Un échec annule tout, ce réglage
-- compris. Fichier à faire relire par une personne.
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE event NO FORCE ROW LEVEL SECURITY;
ALTER TABLE ledger NO FORCE ROW LEVEL SECURITY;
ALTER TABLE config_version NO FORCE ROW LEVEL SECURITY;

-- Par la même fonction que l'ouverture : une table de passage rejoue le déclencheur pour chacun.
CREATE TEMPORARY TABLE al_reprise_version (scope_id uuid NOT NULL);
CREATE TRIGGER al_reprise_version AFTER INSERT ON al_reprise_version
  FOR EACH ROW EXECUTE FUNCTION ledger_config_version();
INSERT INTO al_reprise_version SELECT scope_id FROM ledger WHERE scope_type = 'EVENT';
DROP TABLE al_reprise_version;

DO $$
DECLARE v_missing bigint;
BEGIN
  -- Sous une RLS active, le compte qui suit serait faux (zéro ligne visible).
  IF row_security_active('public.event') OR row_security_active('public.ledger')
     OR row_security_active('public.config_version') THEN
    RAISE EXCEPTION 'Reprise des versions de configuration : la RLS cache encore des lignes'
      USING ERRCODE = 'CL001';
  END IF;
  SELECT count(*) INTO v_missing FROM ledger l
   WHERE l.scope_type = 'EVENT'
     AND NOT EXISTS (SELECT 1 FROM config_version c
                      WHERE c.scope_type = 'EVENT' AND c.scope_id = l.scope_id);
  IF v_missing > 0 THEN
    RAISE EXCEPTION 'Reprise des versions de configuration : % grand(s) livre(s) d''événement '
      'sans version. Rien n''a été modifié.', v_missing USING ERRCODE = 'CL001';
  END IF;
END $$;

ALTER TABLE event FORCE ROW LEVEL SECURITY;
ALTER TABLE ledger FORCE ROW LEVEL SECURITY;
ALTER TABLE config_version FORCE ROW LEVEL SECURITY;

-- 3. Vente et recharge : version de configuration obligatoire -------------------------------------
-- Toutes les sources passent par journal_transaction (en ligne, hors ligne, passerelle, PSP).
-- L'appelant qui n'en donne pas (rejeu de la passerelle) reçoit la version en vigueur à la date de
-- l'opération, ou la première pour une date antérieure : la règle de lecture de l'API
-- (sql-config-resolver.ts).
CREATE FUNCTION journal_transaction_config_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE ev uuid;
BEGIN
  SELECT e.id INTO ev FROM ledger l JOIN event e ON l.scope_type = 'EVENT' AND e.id = l.scope_id
   WHERE l.id = NEW.ledger_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF NEW.config_version_id IS NULL THEN
    SELECT c.id INTO NEW.config_version_id FROM config_version c
     WHERE c.scope_type = 'EVENT' AND c.scope_id = ev
     ORDER BY (c.valid_from <= NEW.occurred_at) DESC,
              CASE WHEN c.valid_from <= NEW.occurred_at THEN c.version ELSE -c.version END DESC
     LIMIT 1;
  END IF;
  IF NEW.config_version_id IS NULL THEN
    RAISE EXCEPTION 'Vente ou recharge sans version de configuration' USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION journal_transaction_config_version() FROM PUBLIC;
CREATE TRIGGER journal_transaction_config_version BEFORE INSERT ON journal_transaction
  FOR EACH ROW WHEN (NEW.type IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER', 'PURCHASE'))
  EXECUTE FUNCTION journal_transaction_config_version();

-- 4. Ligne de frais : règle obligatoire -----------------------------------------------------------
-- Ligne de frais : le compte qu'une règle alimente, dans le type d'écriture qui l'applique. Les
-- droits de place (merchant_participation.pitch_fee) ne viennent d'aucune règle ; une
-- contre-passation recopie ses lignes.
CREATE FUNCTION posting_fee_rule_required() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE v_purpose text; v_type text;
BEGIN
  SELECT a.purpose INTO v_purpose FROM account a WHERE a.id = NEW.account_id;
  IF v_purpose IS NULL
     OR v_purpose NOT IN ('ORG_COM', 'ORG_FFEST', 'ORG_FPSP', 'OPE_FPSP', 'ORG_FPREST', 'PLT_REDEV')
         THEN
    RETURN NULL;
  END IF;
  SELECT t.type INTO v_type
    FROM journal_transaction t
    JOIN ledger l ON l.id = t.ledger_id AND l.scope_type = 'EVENT'
    JOIN event e ON e.id = l.scope_id
   WHERE t.id = NEW.transaction_id;
  IF (v_type, v_purpose) IN (('PURCHASE', 'ORG_COM'), ('TOPUP', 'ORG_FFEST'), ('TOPUP', 'ORG_FPSP'),
       ('TOPUP', 'OPE_FPSP'), ('ACTIVATION_FEE', 'ORG_FFEST'), ('OPERATOR_FEE', 'ORG_FPREST'),
       ('PLATFORM_FEE', 'PLT_REDEV')) THEN
    RAISE EXCEPTION 'Ligne de frais sans règle de frais (%, %)', v_type, v_purpose USING ERRCODE =
        'CL001';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION posting_fee_rule_required() FROM PUBLIC;
-- Immédiate, et non différée : au COMMIT, elle lirait `account` avec le rôle de la session, que la
-- passerelle ne peut pas lire. AFTER : les gardes BEFORE de la ligne répondent d'abord.
CREATE TRIGGER posting_fee_rule_required AFTER INSERT ON posting
  FOR EACH ROW WHEN (NEW.fee_rule_id IS NULL) EXECUTE FUNCTION posting_fee_rule_required();
