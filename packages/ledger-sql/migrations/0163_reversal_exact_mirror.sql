-- Annulations exigées par la base (mission AL, lot WP22 ; ADR-447, OP-N417 ; SPEC §5.3, §5.4).
-- A FAIRE RELIRE PAR UNE PERSONNE : grand livre, argent.
-- Liste fermée (décision du porteur du 28/12/2026) : au COMMIT, seules s'annulent une PURCHASE, un
-- TOPUP_OTHER (ses refus restent, CL082) et une ANOMALY_RESOLUTION (seulement avec sa vente :
-- contrôle de 0154). Tout autre type est refusé (CL001), REVERSAL compris : aucune annulation
-- d'annulation. Un type futur est refusé par défaut.
-- L'écriture admise est l'inverse exact de l'écriture annulée : même grand livre, mêmes comptes,
-- montants opposés, même nombre de lignes. Avant : seulement pour un manque soldé (0154). Le
-- déclencheur différé de 0154 (manual_transaction_reversal_commit_guard) reste : sa fonction,
-- seule définition du miroir, juge désormais toute annulation ; le reste est inchangé.
-- `memo` et `fee_rule_id` ne sont pas comparés : ils ne déplacent aucun argent et l'API ne recopie
-- pas la règle de frais.
-- Échec fermé : une origine ou des lignes invisibles (propriétaire soumis à la RLS), ou un contrôle
-- avancé avant l'écriture des lignes (SET CONSTRAINTS ... IMMEDIATE), refusent l'annulation.
-- SECURITY DEFINER, search_path et droits inchangés (CREATE OR REPLACE).

CREATE OR REPLACE FUNCTION public.manual_transaction_reversal_commit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_type text; r anomaly_resolution%ROWTYPE; v_lines jsonb; v_mirror text[];
BEGIN
  SELECT type INTO v_type FROM journal_transaction WHERE id = NEW.reverses_id;
  -- Liste fermée (ADR-447). IS NOT TRUE : une origine invisible est refusée.
  IF (v_type IN ('PURCHASE', 'TOPUP_OTHER', 'ANOMALY_RESOLUTION')) IS NOT TRUE THEN
    RAISE EXCEPTION 'Contre-passation : cette écriture ne se contre-passe pas'
      USING ERRCODE = 'CL001';
  END IF;
  -- Lignes attendues : celles de l'origine, montants opposés. Une ligne par élément, triées :
  -- deux lignes sur un même compte restent deux lignes. Mêmes comptes = même grand livre (clés
  -- composites de posting). v_mirror NULL = origine invisible : sans ce test, NULL = NULL passe.
  SELECT array_agg(p.account_id::text || '|' || (-p.amount) ORDER BY p.account_id, -p.amount)
    INTO v_mirror FROM posting p WHERE p.transaction_id = NEW.reverses_id;
  IF v_mirror IS NULL
     OR v_mirror IS DISTINCT FROM
        (SELECT array_agg(p.account_id::text || '|' || p.amount ORDER BY p.account_id, p.amount)
           FROM posting p WHERE p.transaction_id = NEW.id) THEN
    RAISE EXCEPTION 'Contre-passation : miroir exact de l''écriture annulée exigé'
      USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO r FROM anomaly_resolution x
   WHERE x.form = 'SHORTFALL'
     AND (CASE WHEN v_type = 'PURCHASE' THEN x.shortfall_tx_id ELSE x.transaction_id END)
         = NEW.reverses_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v_type = 'PURCHASE' AND NOT EXISTS (SELECT 1 FROM journal_transaction t
                                          WHERE t.reverses_id = r.transaction_id) THEN
    SELECT jsonb_agg(jsonb_build_object('account_id', p.account_id, 'amount', (-p.amount)::text)
                     ORDER BY p.line_no)
      INTO v_lines FROM posting p WHERE p.transaction_id = r.transaction_id;
    -- Ses lignes n'existent pas encore au moment de son insertion : son contrôle attend, même si
    -- l'appelant a rendu les contraintes immédiates.
    SET CONSTRAINTS manual_transaction_reversal_commit_guard DEFERRED;
    PERFORM post_transaction(NEW.ledger_id, 'REVERSAL',
      'anomaly-resolution-reversal:' || r.anomaly_id, NEW.occurred_at, NEW.source, v_lines,
      NEW.event_id, r.transaction_id, NEW.created_by, NEW.approved_by, NULL, NEW.device_id, NULL,
      jsonb_build_object('anomaly_id', r.anomaly_id, 'sale_reversal_tx', NEW.id));
  END IF;
  RETURN NULL;
END $$;

-- Achat « Autre » : il ne s'annule que tant que sa session de caisse est OPEN. Ensuite la
-- fermeture a compté son montant, et A-AUTRE-<moyen>, partagé entre les sessions, ne le signale
-- pas : la session suivante ne fermait plus et la dette du guichet le comptait toujours.
-- Dernière définition 0138, reprise ; ajout : la session. Ordre des verrous : session (FOR SHARE,
-- exclut le FOR NO KEY UPDATE de count_cash_session et begin_cash_close), puis l'achat, puis les
-- soldes (post_transaction les prend après ce déclencheur). Un TOPUP_OTHER sans other_payment n'a
-- pas de session : rien à contrôler. SECURITY DEFINER, search_path et droits inchangés.
CREATE OR REPLACE FUNCTION public.other_payment_reversal_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_loss uuid; v_session uuid; v_status text;
BEGIN
  SELECT cash_session_id INTO v_session FROM other_payment
   WHERE tx_id = NEW.reverses_id AND operator_id = NEW.operator_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  SELECT status INTO v_status FROM cash_session
   WHERE cash_session_id = v_session AND operator_id = NEW.operator_id FOR SHARE;
  SELECT loss_tx_id INTO v_loss FROM other_payment
   WHERE tx_id = NEW.reverses_id AND operator_id = NEW.operator_id FOR UPDATE;
  IF v_loss IS NOT NULL THEN
    RAISE EXCEPTION 'Contre-passation refusée : achat déjà passé en perte' USING ERRCODE = 'CL082';
  END IF;
  IF v_status IS DISTINCT FROM 'OPEN' THEN
    RAISE EXCEPTION 'Contre-passation refusée : session de caisse non ouverte'
      USING ERRCODE = 'CL029';
  END IF;
  RETURN NEW;
END $$;
