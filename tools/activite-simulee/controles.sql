-- Mission AS : contrôles de fin de génération (lecture seule, hors une table temporaire), à lancer avec
-- `psql -v ON_ERROR_STOP=1`. Chaque contrôle compte les lignes LUES et les FAUTES : il échoue s'il ne lit
-- aucune ligne (un contrôle qui ne regarde rien ne prouve rien) comme s'il trouve une faute.
CREATE TEMP TABLE controle (nom text, lues bigint, fautes bigint);

INSERT INTO controle SELECT 'grand livre déséquilibré',
  count(*), count(*) FILTER (WHERE must_be_zero <> 0) FROM ledger_invariant;
INSERT INTO controle SELECT 'soldes en cache faux',
  (SELECT count(*) FROM account_balance), (SELECT count(*) FROM balance_drift);
INSERT INTO controle SELECT 'comptes chauds du mauvais côté',
  (SELECT count(*) FROM account WHERE hot AND NOT allow_negative),
  (SELECT count(*) FROM hot_account_side_check);
INSERT INTO controle SELECT 'anomalies CLOCK_SKEW',
  (SELECT count(*) FROM journal_transaction), (SELECT count(*) FROM anomaly WHERE kind = 'CLOCK_SKEW');

-- Modèle unique (ADR-407) : la plateforme est titulaire de chaque grand livre et de ses comptes d'argent.
INSERT INTO controle SELECT 'titulaire du grand livre autre que la plateforme',
  count(*), count(*) FILTER (WHERE p.kind IS DISTINCT FROM 'PLATFORM')
  FROM ledger l LEFT JOIN party p ON p.id = l.funds_holder_id
 WHERE l.scope_type IN ('EVENT', 'ORGANIZER');
INSERT INTO controle SELECT 'banque ou PSP tenu par un autre que la plateforme',
  count(*), count(*) FILTER (WHERE p.kind IS DISTINCT FROM 'PLATFORM')
  FROM account a JOIN ledger l ON l.id = a.ledger_id LEFT JOIN party p ON p.id = a.owner_party_id
 WHERE l.scope_type IN ('EVENT', 'ORGANIZER') AND a.purpose IN ('BANK', 'PSP');

-- Conversion soldée dans chaque écriture ; aucune recharge sans conversion.
INSERT INTO controle SELECT 'conversion non soldée', count(*), count(*) FILTER (WHERE net <> 0)
  FROM (SELECT sum(p.amount) AS net FROM posting p JOIN account a ON a.id = p.account_id
         WHERE a.code = 'C-CONVERSION' GROUP BY p.transaction_id) x;
INSERT INTO controle SELECT 'recharge sans conversion',
  count(*), count(*) FILTER (WHERE NOT EXISTS (
    SELECT 1 FROM posting p JOIN account a ON a.id = p.account_id
     WHERE p.transaction_id = t.id AND a.code = 'C-CONVERSION'))
  FROM journal_transaction t WHERE t.type IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER');
INSERT INTO controle SELECT 'écart de couverture de l''émission',
  count(*) FILTER (WHERE converted <> 0), count(*) FILTER (WHERE gap <> 0) FROM issuance_coverage;

-- Une ligne psp_settlement par écriture PSP_SETTLEMENT, du même montant, sur le compte de son canal.
INSERT INTO controle SELECT 'virement PSP sans sa ligne psp_settlement (ou l''inverse)',
  (SELECT count(*) FROM journal_transaction WHERE type = 'PSP_SETTLEMENT'),
  (SELECT count(*) FROM journal_transaction t
    WHERE t.type = 'PSP_SETTLEMENT'
      AND (SELECT count(*) FROM psp_settlement s
            WHERE s.transaction_id = t.id AND s.ledger_id = t.ledger_id
              AND s.amount = (SELECT -sum(p.amount) FROM posting p JOIN account a ON a.id = p.account_id
                               WHERE p.transaction_id = t.id AND a.code = 'A-PSP-' || s.channel)) <> 1)
  + (SELECT count(*) FROM psp_settlement s WHERE NOT EXISTS (
       SELECT 1 FROM journal_transaction t WHERE t.id = s.transaction_id AND t.type = 'PSP_SETTLEMENT'));

-- Versement au prestataire égal à son justificatif (détail compris après un échec, ADR-431).
INSERT INTO controle SELECT 'versement au prestataire différent de son justificatif',
  count(*), count(*) FILTER (WHERE po.amount IS DISTINCT FROM
    (SELECT sum(j.amount) FROM operator_payout_justification_detail j WHERE j.payout_id = po.id))
  FROM payout po JOIN ledger l ON l.id = po.ledger_id
 WHERE po.beneficiary_id = l.operator_id AND po.prepared_by_system;

SELECT 'contrôle', nom, 'lues ' || lues, 'fautes ' || fautes,
       CASE WHEN lues > 0 AND fautes = 0 THEN 'OK' ELSE 'ÉCHEC' END FROM controle;

SELECT 'événement', e.name, e.status::text, to_char(e.starts_at, 'DD/MM/YYYY'),
       (SELECT count(*) FROM journal_transaction t WHERE t.event_id = e.id AND t.type = 'PURCHASE') AS ventes,
       (SELECT count(*) FROM wallet w JOIN ledger l ON l.id = w.ledger_id WHERE l.scope_id = e.id) AS portefeuilles
  FROM event e ORDER BY e.starts_at NULLS LAST;
SELECT 'type', type, count(*), to_char(min(occurred_at), 'DD/MM/YYYY'), to_char(max(occurred_at), 'DD/MM/YYYY')
  FROM journal_transaction GROUP BY type ORDER BY count(*) DESC;

DO $$
DECLARE r text;
BEGIN
  SELECT string_agg(format('%s (lues %s, fautes %s)', nom, lues, fautes), ' ; ') INTO r
    FROM controle WHERE lues = 0 OR fautes <> 0;
  IF r IS NOT NULL OR NOT EXISTS (SELECT 1 FROM controle) THEN
    RAISE EXCEPTION 'CONTRÔLES EN ÉCHEC : %', r;
  END IF;
  RAISE NOTICE 'CONTRÔLES : tous verts';
END $$;
