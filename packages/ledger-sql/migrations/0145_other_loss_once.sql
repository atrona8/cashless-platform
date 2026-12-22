-- Migration 0145 : une perte « Autre » ne charge jamais deux fois le payeur (mission RS, revue de
-- la mission ; ADR-426, complète ADR-351 et ADR-420 ; SPEC §11.2, §11.3).
-- Défaut : la fermeture impute déjà au payeur l'attendu moins le déclaré du moyen (0137). La perte
-- confirmée du même achat, couverte par l'argent en transit d'AUTRES sessions, l'imputait encore.
-- Règle : pour une session fermée et un moyen, la somme des pertes ne dépasse pas ce que la
-- fermeture a mis en transit (le plus petit du déclaré et de l'attendu), moins les achats déjà
-- rapprochés.
-- Session non fermée : la perte est refusée ici aussi (l'API seule le faisait), le manque n'est pas
-- encore imputé.
-- Renforcement seulement. Corps de record_other_payment_loss repris de 0138 ; droits conservés
-- (CREATE OR REPLACE) ; aucun rôle nommé ici, droit de la fonction neuve dans post-roles.sql.
-- A FAIRE RELIRE PAR UNE PERSONNE (argent, fonction DEFINER).

-- NULL : session non fermée (aucune perte possible). Sinon, ce qu'une perte peut encore prendre.
CREATE FUNCTION other_payment_loss_room(p_other_payment uuid) RETURNS bigint
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN s.status = 'CLOSED' THEN greatest(0,
           least(
             coalesce((SELECT c.declared_amount FROM cash_session_other_count c
                        WHERE c.cash_session_id = s.cash_session_id
                          AND c.other_method = o.other_method
                          AND c.count_no = (SELECT max(n.count_no) FROM cash_session_count n
                                             WHERE n.cash_session_id = s.cash_session_id)), 0),
             coalesce((SELECT x.expected FROM cash_session_other_totals(s.cash_session_id) x
                        WHERE x.other_method = o.other_method), 0))
           - coalesce((SELECT sum(m.amount) FROM other_payment m
                        WHERE m.cash_session_id = s.cash_session_id
                          AND m.other_method = o.other_method
                          AND EXISTS (SELECT 1 FROM external_statement_line l
                                       WHERE l.matched_tx_id = m.tx_id)), 0)
           + coalesce((SELECT sum(p.amount) FROM other_payment d
                         JOIN posting p ON p.transaction_id = d.loss_tx_id
                         JOIN account a ON a.id = p.account_id AND a.code = 'A-TRANSIT'
                        WHERE d.cash_session_id = s.cash_session_id
                          AND d.other_method = o.other_method), 0)) END::bigint
    FROM other_payment o JOIN cash_session s ON s.cash_session_id = o.cash_session_id
   WHERE o.id = p_other_payment
$$;
REVOKE ALL ON FUNCTION other_payment_loss_room(uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION record_other_payment_loss(p_other_payment uuid, p_tx uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  op other_payment%ROWTYPE; t journal_transaction%ROWTYPE;
  v_lines int; v_loss bigint; v_transit bigint; v_room bigint;
BEGIN
  PERFORM assert_tenant((SELECT operator_id FROM other_payment WHERE id = p_other_payment));
  SELECT * INTO op FROM other_payment WHERE id = p_other_payment FOR UPDATE;
  IF op.loss_tx_id IS NOT NULL
     OR EXISTS (SELECT 1 FROM external_statement_line l WHERE l.matched_tx_id = op.tx_id)
     OR EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = op.tx_id) THEN
    RAISE EXCEPTION 'Perte refusée : achat rapproché, contre-passé ou déjà en perte'
      USING ERRCODE = 'CL082';
  END IF;
  SELECT * INTO t FROM journal_transaction WHERE id = p_tx;
  IF NOT FOUND OR t.type <> 'ADJUSTMENT' OR t.ledger_id <> op.ledger_id THEN
    RAISE EXCEPTION 'Perte : écriture absente, d''un autre type ou d''un autre grand livre'
      USING ERRCODE = 'CL001';
  END IF;
  -- Exactement deux lignes : le compte de pertes du payeur au débit, A-TRANSIT au crédit.
  SELECT count(*),
         coalesce(sum(p.amount) FILTER (WHERE a.code IN ('L-OPE-PERTES', 'L-ORG-PERTES')
                                          AND p.amount > 0), 0),
         coalesce(sum(p.amount) FILTER (WHERE a.code = 'A-TRANSIT'), 0)
    INTO v_lines, v_loss, v_transit
    FROM posting p JOIN account a ON a.id = p.account_id WHERE p.transaction_id = t.id;
  IF v_lines <> 2 OR v_loss <= 0 OR v_transit <> -v_loss OR v_loss > op.amount THEN
    RAISE EXCEPTION 'Perte : lignes de l''écriture invalides ou montant supérieur à l''achat'
      USING ERRCODE = 'CL001';
  END IF;
  -- Deux pertes de la même session : la seconde attend et voit la première.
  PERFORM pg_advisory_xact_lock(hashtextextended('other-payment-loss-session:'
                                                 || op.cash_session_id, 0));
  v_room := other_payment_loss_room(op.id);
  IF v_room IS NULL OR v_loss > v_room THEN
    RAISE EXCEPTION 'Perte refusée : session non fermée, ou manque déjà imputé à la fermeture'
      USING ERRCODE = 'CL082';
  END IF;
  BEGIN
    UPDATE other_payment SET loss_tx_id = t.id WHERE id = op.id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Perte : écriture déjà rattachée à un autre achat' USING ERRCODE = 'CL001';
  END;
END $$;
