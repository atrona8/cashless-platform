-- Mission AS : contrôles de fin de génération (lecture seule).
SELECT 'grand livre déséquilibré (doit être 0)', count(*) FROM ledger_invariant WHERE must_be_zero <> 0;
SELECT 'soldes en cache faux (0)', count(*) FROM balance_drift;
SELECT 'comptes chauds du mauvais côté (0)', count(*) FROM hot_account_side_check;
SELECT 'anomalies CLOCK_SKEW (0)', count(*) FROM anomaly WHERE kind = 'CLOCK_SKEW';
SELECT 'événement', e.name, e.status::text, to_char(e.starts_at, 'DD/MM/YYYY'),
       (SELECT count(*) FROM journal_transaction t WHERE t.event_id = e.id AND t.type = 'PURCHASE') AS ventes,
       (SELECT count(*) FROM wallet w JOIN ledger l ON l.id = w.ledger_id WHERE l.scope_id = e.id) AS portefeuilles
  FROM event e ORDER BY e.starts_at NULLS LAST;
SELECT 'type', type, count(*), to_char(min(occurred_at), 'DD/MM/YYYY'), to_char(max(occurred_at), 'DD/MM/YYYY')
  FROM journal_transaction GROUP BY type ORDER BY count(*) DESC;
