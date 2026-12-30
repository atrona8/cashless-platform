-- Migration 0169 : `cash_session_other_totals` sans jointure en `OR` (vitesse seulement ; NFR-002 de la
-- mission PE). A FAIRE RELIRE PAR UNE PERSONNE : total attendu d'une caisse, donc argent.
-- Avant : `t.id = o.tx_id OR t.reverses_id = o.tx_id`. Le `OR` interdit toute jointure par égalité ; sans
-- statistiques à jour, chaque achat de la caisse était comparé à chaque ligne du compte du moyen
-- (500 achats : 250 000 lectures, plus d'une seconde par appel).
-- Après : deux jointures par égalité, l'achat puis son annulation, additionnées par UNION ALL. Même somme : une
-- écriture ne s'annule pas elle-même, un couple (achat, écriture) ne remplit donc qu'une des deux conditions.
-- Signature, droits (post-roles.sql) et appelants inchangés ; toujours SECURITY INVOKER.
CREATE OR REPLACE FUNCTION public.cash_session_other_totals(p_session uuid)
 RETURNS TABLE(other_method text, account_id uuid, expected bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT m.other_method, a.id,
         coalesce((SELECT sum(x.amount) FROM (
                     SELECT p.amount
                       FROM other_payment o
                       JOIN journal_transaction t ON t.id = o.tx_id
                       JOIN posting p ON p.transaction_id = t.id AND p.account_id = a.id
                      WHERE o.cash_session_id = p_session AND o.other_method = m.other_method
                     UNION ALL
                     SELECT p.amount
                       FROM other_payment o
                       JOIN journal_transaction t ON t.reverses_id = o.tx_id
                       JOIN posting p ON p.transaction_id = t.id AND p.account_id = a.id
                      WHERE o.cash_session_id = p_session AND o.other_method = m.other_method
                   ) x), 0)::bigint
    FROM (SELECT DISTINCT o.other_method, o.ledger_id FROM other_payment o
           WHERE o.cash_session_id = p_session) m
    JOIN account a ON a.ledger_id = m.ledger_id
                  AND a.code = 'A-AUTRE-' || CASE m.other_method
                       WHEN 'WAVE' THEN 'WAVE' WHEN 'ORANGE_MONEY' THEN 'OM'
                       WHEN 'CARD_TPE' THEN 'TPE' WHEN 'BANK_TRANSFER' THEN 'VIREMENT'
                       ELSE 'DIVERS' END
$function$;
