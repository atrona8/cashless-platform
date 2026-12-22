// Requêtes des graphes d'un événement (mission 14o). Paramétrées, sous la RLS du prestataire. Les sommes restent en
// `bigint` et sortent en texte. Paramètres communs : $1 événement, $2 et $3 bornes (instants, `$3` exclu, nuls : sans
// borne). Ventes : même définition que `sale_overview` (ventes attribuées, montant pris au portefeuille, point de vente
// du terminal sinon de la première ligne), sans ses jointures ligne à ligne, trop lentes pour un total.

/** Fuseau, devise et bornes : les jours locaux deviennent des instants dans la base. */
export const EVENT_WINDOW = `
  WITH e AS (
    SELECT id, timezone, trim(currency) AS currency,
           CASE WHEN $2 = 'TODAY' THEN (now() AT TIME ZONE timezone)::date ELSE $3::date END AS first_day,
           CASE WHEN $2 = 'TODAY' THEN (now() AT TIME ZONE timezone)::date ELSE $4::date END AS last_day
      FROM event WHERE id = $1)
  SELECT timezone, currency,
         to_char(first_day, 'YYYY-MM-DD') AS "from", to_char(last_day, 'YYYY-MM-DD') AS "to",
         first_day::timestamp AT TIME ZONE timezone AS starts,
         (last_day + 1)::timestamp AT TIME ZONE timezone AS ends
    FROM e`;

const within = (column: string): string =>
  `($2::timestamptz IS NULL OR ${column} >= $2) AND ($3::timestamptz IS NULL OR ${column} < $3)`;

/**
 * Ventes de la période : $4 = commerçants admis (nul : tous). La portée est ici, donc dans toute requête de ventes. Une
 * vente n'a qu'une participation (moteur d'écritures) : `min` la rend sans tri, `array_agg … ORDER BY` triait sur disque.
 */
const SALES = `
  sums AS MATERIALIZED (
    SELECT p.transaction_id,
           coalesce(sum(p.amount) FILTER (WHERE p.amount > 0 AND a.purpose IN ('WALLET_PAID', 'WALLET_PROMO')), 0)
             AS amount,
           min(a.participation_id::text) FILTER (WHERE a.purpose = 'MERCHANT') AS participation_id
      FROM journal_transaction t
      JOIN posting p ON p.transaction_id = t.id
      JOIN account a ON a.id = p.account_id AND a.purpose IN ('WALLET_PAID', 'WALLET_PROMO', 'MERCHANT')
     WHERE t.event_id = $1 AND t.type = 'PURCHASE' AND ${within('t.occurred_at')}
     GROUP BY p.transaction_id),
  sale AS MATERIALIZED (
    SELECT t.id, t.occurred_at, t.source, d.pos_id AS device_pos_id, r.id IS NOT NULL AS reversed,
           coalesce(sums.amount, 0) AS amount, mp.merchant_id
      FROM journal_transaction t
      JOIN sale_attribution sa ON sa.transaction_id = t.id
      LEFT JOIN sums ON sums.transaction_id = t.id
      LEFT JOIN merchant_participation mp ON mp.id = sums.participation_id::uuid
      LEFT JOIN device d ON d.id = coalesce(sa.device_id, t.device_id)
      LEFT JOIN journal_transaction r ON r.reverses_id = t.id
     WHERE t.event_id = $1 AND t.type = 'PURCHASE' AND ${within('t.occurred_at')}
       AND ($4::uuid[] IS NULL OR mp.merchant_id = ANY($4::uuid[])))`;

/** Mémoire de tri et de hachage d'un total, pour la transaction de lecture seulement (4 Mio par défaut : disque). */
export const CHART_MEMORY = `SET LOCAL work_mem = '32MB'`;

const HOURS = (rows: string): string => `
  SELECT to_char(hour, 'YYYY-MM-DD"T"HH24:00') AS start,
         coalesce(sum(n) FILTER (WHERE NOT reversed), 0)::int AS count,
         coalesce(sum(amount) FILTER (WHERE NOT reversed), 0)::text AS amount,
         coalesce(sum(n) FILTER (WHERE reversed), 0)::int AS reversed_count,
         coalesce(sum(amount) FILTER (WHERE reversed), 0)::text AS reversed_amount
    FROM ${rows} GROUP BY hour ORDER BY hour`;

/** Ventes par heure des commerçants $4 ($5 = fuseau) ; le service regroupe par jour. */
export const SALES_BY_HOUR = `
  WITH ${SALES},
  by_hour AS (
    SELECT date_trunc('hour', occurred_at AT TIME ZONE $5) AS hour, reversed, count(*) AS n, sum(amount) AS amount
      FROM sale GROUP BY 1, 2)
  ${HOURS('by_hour')}`;

/**
 * TOUTES les ventes de l'événement, par heure et par mode : chemin court, sans commerçant ni point de vente. Réservé à une
 * portée large (le service n'y vient jamais avec une liste de commerçants). Mêmes ventes et mêmes montants que `SALES`.
 */
const ALL_SALES = `
  t AS MATERIALIZED (
    SELECT t.id, t.occurred_at, t.source, r.id IS NOT NULL AS reversed
      FROM journal_transaction t
      JOIN sale_attribution sa ON sa.transaction_id = t.id
      LEFT JOIN journal_transaction r ON r.reverses_id = t.id
     WHERE t.event_id = $1 AND t.type = 'PURCHASE' AND ${within('t.occurred_at')}),
  paid AS (
    SELECT p.transaction_id, p.amount
      FROM posting p JOIN account a ON a.id = p.account_id AND a.purpose IN ('WALLET_PAID', 'WALLET_PROMO')
     WHERE p.amount > 0)`;

export const ALL_SALES_BY_HOUR = `
  WITH ${ALL_SALES},
  by_hour AS (
    SELECT date_trunc('hour', occurred_at AT TIME ZONE $4) AS hour, reversed, count(*) AS n, 0::numeric AS amount
      FROM t GROUP BY 1, 2
    UNION ALL
    SELECT date_trunc('hour', t.occurred_at AT TIME ZONE $4), t.reversed, 0, sum(paid.amount)
      FROM t JOIN paid ON paid.transaction_id = t.id GROUP BY 1, 2)
  ${HOURS('by_hour')}`;

/** Recharges créditées au portefeuille (en ligne, en espèces, achats « Autre »), sans celles annulées. */
const TOPUPS = `
  topup AS (
    SELECT t.id, t.type, t.occurred_at, sum(-p.amount) AS amount
      FROM journal_transaction t
      JOIN posting p ON p.transaction_id = t.id AND p.amount < 0
      JOIN account a ON a.id = p.account_id AND a.purpose = 'WALLET_PAID'
     WHERE t.event_id = $1 AND t.type IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER') AND ${within('t.occurred_at')}
       AND NOT EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = t.id)
     GROUP BY t.id)`;

export const TOPUPS_BY_HOUR = `
  WITH ${TOPUPS}
  SELECT to_char(date_trunc('hour', occurred_at AT TIME ZONE $4), 'YYYY-MM-DD"T"HH24:00') AS start,
         count(*)::int AS count, sum(amount)::text AS amount
    FROM topup GROUP BY 1 ORDER BY 1`;

export const TOPUPS_BY_METHOD = `
  WITH ${TOPUPS}
  SELECT CASE WHEN topup.type = 'TOPUP_CASH' THEN 'CASH' ELSE coalesce(p.method, 'OTHER') END AS method,
         count(*)::int AS count, sum(topup.amount)::text AS amount
    FROM topup LEFT JOIN psp_topup p ON p.topup_tx_id = topup.id
   GROUP BY 1 ORDER BY sum(topup.amount) DESC, 1`;

export const ONLINE_ATTEMPTS = `
  SELECT method,
         count(*) FILTER (WHERE status = 'SUCCEEDED')::int AS succeeded,
         count(*) FILTER (WHERE status = 'FAILED')::int AS failed,
         count(*) FILTER (WHERE status = 'EXPIRED')::int AS expired,
         count(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled,
         count(*) FILTER (WHERE status = 'PENDING')::int AS pending
    FROM psp_topup WHERE event_id = $1 AND ${within('created_at')}
   GROUP BY method ORDER BY method`;

export const FAILURE_REASONS = `
  SELECT failure_reason AS reason, count(*)::int AS count
    FROM psp_topup WHERE event_id = $1 AND ${within('created_at')} AND failure_reason IS NOT NULL
   GROUP BY 1 ORDER BY 2 DESC, 1`;

/** Lignes rendues par classement ; le nombre total est donné à côté. */
export const RANKING_LIMIT = 50;

/** Les trois classements et les ventes sans article, sur une seule lecture des ventes (une ligne JSON). */
export const RANKINGS = `
  WITH ${SALES},
  valid AS MATERIALIZED (
    SELECT sale.id, sale.amount, sale.merchant_id, m.legal_name AS merchant_name,
           CASE WHEN sale.device_pos_id IS NOT NULL THEN sale.device_pos_id
                ELSE (SELECT l.pos_id FROM sale_line l WHERE l.transaction_id = sale.id ORDER BY l.line_no LIMIT 1)
           END AS pos_id
      FROM sale LEFT JOIN party m ON m.id = sale.merchant_id
     WHERE NOT sale.reversed),
  by_merchant AS (
    SELECT merchant_id, merchant_name AS name, count(*)::int AS sales_count, sum(amount) AS amount
      FROM valid GROUP BY 1, 2),
  by_pos AS (
    SELECT v.pos_id, pos.name, v.merchant_name, count(*)::int AS sales_count, sum(v.amount) AS amount
      FROM valid v LEFT JOIN point_of_sale pos ON pos.id = v.pos_id GROUP BY 1, 2, 3),
  by_item AS (
    SELECT l.label_fr, l.label_en, v.merchant_id, v.merchant_name, sum(l.quantity) AS quantity,
           sum(l.line_total) AS amount
      FROM valid v JOIN sale_line l ON l.transaction_id = v.id GROUP BY 1, 2, 3, 4),
  no_items AS (
    SELECT count(*)::int AS n, coalesce(sum(amount), 0)::text AS amount
      FROM valid v WHERE NOT EXISTS (SELECT 1 FROM sale_line l WHERE l.transaction_id = v.id))
  SELECT (SELECT count(*)::int FROM by_merchant) AS merchants_total,
         (SELECT count(*)::int FROM by_pos) AS points_of_sale_total,
         (SELECT count(*)::int FROM by_item) AS items_total,
         (SELECT coalesce(json_agg(json_build_object('merchant_id', merchant_id, 'name', name,
                   'sales_count', sales_count, 'sales_amount', amount::text)
                   ORDER BY amount DESC, name, merchant_id), '[]'::json)
            FROM (SELECT * FROM by_merchant ORDER BY amount DESC, name, merchant_id LIMIT ${RANKING_LIMIT}) x)
           AS merchants,
         (SELECT coalesce(json_agg(json_build_object('pos_id', pos_id, 'name', name, 'merchant_name', merchant_name,
                   'sales_count', sales_count, 'sales_amount', amount::text)
                   ORDER BY amount DESC, name, pos_id), '[]'::json)
            FROM (SELECT * FROM by_pos ORDER BY amount DESC, name, pos_id LIMIT ${RANKING_LIMIT}) x)
           AS points_of_sale,
         (SELECT coalesce(json_agg(json_build_object('label_fr', label_fr, 'label_en', label_en,
                   'merchant_name', merchant_name, 'quantity', quantity::text, 'sales_amount', amount::text)
                   ORDER BY amount DESC, label_fr, merchant_id), '[]'::json)
            FROM (SELECT * FROM by_item ORDER BY amount DESC, label_fr, merchant_id LIMIT ${RANKING_LIMIT}) x)
           AS items,
         (SELECT n FROM no_items) AS no_items_count,
         (SELECT amount FROM no_items) AS no_items_amount`;

export const ALL_SALES_BY_SOURCE = `
  WITH ${ALL_SALES},
  by_source AS (
    SELECT source, count(*) AS n, 0::numeric AS amount FROM t WHERE NOT reversed GROUP BY 1
    UNION ALL
    SELECT t.source, 0, sum(paid.amount) FROM t JOIN paid ON paid.transaction_id = t.id WHERE NOT t.reversed GROUP BY 1)
  SELECT CASE WHEN source IN ('OFFLINE_SYNC', 'EDGE_SYNC') THEN source ELSE 'ONLINE' END AS source,
         sum(n)::int AS count, sum(amount)::text AS amount
    FROM by_source GROUP BY 1`;

/**
 * UV de tout l'événement, par nature de mouvement, sur les comptes des portefeuilles (crédit négatif au grand livre). Une
 * contre-passation compte dans la nature de l'écriture qu'elle annule : les quatre natures font toujours le solde.
 */
export const UV_TOTALS = `
  WITH moves AS (
    SELECT coalesce(o.type, t.type) AS kind, sum(-p.amount) AS amount
      FROM ledger l
      JOIN account a ON a.ledger_id = l.id AND a.purpose IN ('WALLET_PAID', 'WALLET_PROMO')
      JOIN posting p ON p.account_id = a.id
      JOIN journal_transaction t ON t.id = p.transaction_id
      LEFT JOIN journal_transaction o ON o.id = t.reverses_id
     WHERE l.scope_type = 'EVENT' AND l.scope_id = $1
     GROUP BY 1)
  SELECT coalesce(sum(amount) FILTER (WHERE kind IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER')), 0)::text AS sold,
         coalesce(sum(amount) FILTER (WHERE kind = 'PROMO_CREDIT'), 0)::text AS offered,
         coalesce(-sum(amount) FILTER (WHERE kind = 'PURCHASE'), 0)::text AS spent,
         coalesce(sum(amount) FILTER (WHERE kind NOT IN ('TOPUP', 'TOPUP_CASH', 'TOPUP_OTHER', 'PROMO_CREDIT',
           'PURCHASE')), 0)::text AS other,
         coalesce(sum(amount), 0)::text AS remaining
    FROM moves`;

export const MEDIA_BY_STATUS = `
  SELECT m.status, count(*)::int AS count
    FROM media m JOIN wallet w ON w.id = m.wallet_id JOIN ledger l ON l.id = w.ledger_id
   WHERE l.scope_type = 'EVENT' AND l.scope_id = $1
   GROUP BY m.status ORDER BY 2 DESC, 1`;

/** En ligne : vu depuis moins de trois battements (même règle que le tableau de bord du prestataire). */
export const DEVICES_STATE = `
  SELECT count(*) FILTER (WHERE d.status = 'ACTIVE' AND d.last_seen_at >= e.alive)::int AS online,
         count(*) FILTER (WHERE d.status = 'ACTIVE' AND (d.last_seen_at IS NULL OR d.last_seen_at < e.alive))::int
           AS offline,
         count(*) FILTER (WHERE d.status <> 'ACTIVE')::int AS inactive
    FROM device d
    JOIN (SELECT id, now() - heartbeat_seconds * 3 * interval '1 second' AS alive FROM event WHERE id = $1) e
      ON e.id = d.event_id`;

export const ANOMALIES_BY_KIND = `
  SELECT kind, count(*) FILTER (WHERE status = 'OPEN')::int AS open,
         count(*) FILTER (WHERE status = 'RESOLVED')::int AS resolved
    FROM anomaly_overview WHERE event_id = $1 AND ${within('created_at')}
   GROUP BY kind ORDER BY count(*) DESC, kind`;
