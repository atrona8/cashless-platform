// Requêtes de lecture du back-office du prestataire (mission 14f, WP03 ; interfaces.md §3). Toutes paramétrées,
// cloisonnées par la RLS ET par `operator_id = $1` explicite. Les sommes restent en `bigint` côté base et sortent en
// texte : aucun calcul d'argent hors SQL. Le « jour » est la date locale du fuseau de chaque événement.

/** Date locale d'un instant dans le fuseau de l'événement `e`. */
const localDay = (instant: string): string => `(${instant} AT TIME ZONE e.timezone)::date`;
const TODAY = `(now() AT TIME ZONE e.timezone)::date`;

/**
 * Événements `LIVE` du prestataire, achats du jour (PSP réussis, espèces, « Autre ») et anomalies
 * ouvertes. Espèces : le montant crédité au portefeuille, comme les graphiques ; la somme des débits
 * le comptait deux fois (caisse et conversion). Une recharge annulée n'est pas un achat (ADR-475).
 */
export const LIVE_EVENTS = `
  SELECT e.id AS event_id, e.name, e.organizer_id, o.legal_name AS organizer_name, e.ends_at,
         trim(e.currency) AS currency, (e.ends_at IS NOT NULL AND e.ends_at < now()) AS ended,
         (coalesce(psp.total, 0) + coalesce(cash.total, 0) + coalesce(other.total, 0))::text
           AS topups_today,
         coalesce(psp.app, 0)::text AS topups_today_app,
         coalesce(an.n, 0)::int AS open_anomalies
    FROM event e
    JOIN party o ON o.id = e.organizer_id
    LEFT JOIN LATERAL (
      SELECT sum(t.amount) AS total, sum(t.amount) FILTER (WHERE t.requested_by_kind = 'CUSTOMER') AS app
        FROM psp_topup t
       WHERE t.operator_id = $1 AND t.event_id = e.id AND t.status = 'SUCCEEDED'
         AND ${localDay('t.succeeded_at')} = ${TODAY}) psp ON true
    LEFT JOIN LATERAL (
      SELECT sum(-p.amount) AS total
        FROM journal_transaction jt
        JOIN posting p ON p.transaction_id = jt.id AND p.amount < 0
        JOIN account a ON a.id = p.account_id AND a.purpose = 'WALLET_PAID'
       WHERE jt.operator_id = $1 AND jt.event_id = e.id AND jt.type = 'TOPUP_CASH'
         AND NOT EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = jt.id)
         AND ${localDay('jt.occurred_at')} = ${TODAY}) cash ON true
    LEFT JOIN LATERAL (
      SELECT sum(o.amount) AS total
        FROM other_payment o
        JOIN journal_transaction jt ON jt.id = o.tx_id
       WHERE o.operator_id = $1 AND jt.operator_id = $1 AND jt.event_id = e.id
         AND NOT EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = jt.id)
         AND ${localDay('jt.occurred_at')} = ${TODAY}) other ON true
    LEFT JOIN LATERAL (
      SELECT count(*) AS n
        FROM anomaly a JOIN ledger l ON l.id = a.ledger_id
       WHERE a.operator_id = $1 AND a.status = 'OPEN' AND l.operator_id = $1
         AND l.scope_type = 'EVENT' AND l.scope_id = e.id) an ON true
   WHERE e.operator_id = $1 AND e.status = 'LIVE'
   ORDER BY e.ends_at NULLS LAST, e.id`;

/** Terminaux `ACTIVE` des événements `LIVE` : en ligne si vus depuis moins de 3 battements. */
export const DEVICES = `
  SELECT count(*) FILTER (WHERE d.last_seen_at >= now() - e.heartbeat_seconds * 3 * interval '1 second')::int AS online,
         count(*) FILTER (WHERE d.last_seen_at IS NULL
                             OR d.last_seen_at < now() - e.heartbeat_seconds * 3 * interval '1 second')::int AS offline
    FROM device d JOIN event e ON e.id = d.event_id
   WHERE d.operator_id = $1 AND e.operator_id = $1 AND e.status = 'LIVE' AND d.status = 'ACTIVE'`;

/** Droits disponibles à valider (parties payables, droit net > 0) et versements `INITIATED` à payer. */
export const PAYOUTS = `
  SELECT (SELECT count(*) FROM party_position pp
            JOIN party p ON p.id = pp.owner_party_id
            JOIN ledger l ON l.id = pp.ledger_id
           WHERE l.operator_id = $1 AND l.scope_type = 'EVENT' AND pp.net_claim > 0
             AND p.kind::text IN ('MERCHANT', 'ORGANIZER', 'OPERATOR'))::int AS to_validate,
         (SELECT count(*) FROM payout WHERE operator_id = $1 AND status = 'INITIATED')::int AS to_pay`;

/**
 * Événements en retard de clôture : escalade partie (notification `CLOSING_ESCALATION`, la seule
 * trace lisible par l'API)
 * et étape attendue toujours pas atteinte (mission RS, WP17 ; SPECIFICATION §12.2).
 */
export const CLOSING_LATE = `
  SELECT DISTINCT e.id AS event_id
    FROM staff_notification n JOIN event e ON e.id = n.event_id
   WHERE n.operator_id = $1 AND e.operator_id = $1 AND n.kind = 'CLOSING_ESCALATION'
     AND e.status < n.expected_step::event_status
   ORDER BY e.id`;
/** Versements `BLOCKED`, par événement. */
export const PAYOUTS_BLOCKED = `
  SELECT l.scope_id AS event_id, count(*)::int AS n
    FROM payout p JOIN ledger l ON l.id = p.ledger_id
   WHERE p.operator_id = $1 AND l.operator_id = $1 AND l.scope_type = 'EVENT'
     AND p.status = 'BLOCKED'
   GROUP BY l.scope_id
   ORDER BY l.scope_id`;
/**
 * Échecs d'enrôlement de l'heure au-delà du seuil d'alerte du prestataire (20 par défaut, §4.2) :
 * même définition que
 * `ops_enrollment_failure_alerts` (0141). Aucune ligne sous le seuil.
 */
export const ENROLLMENT_FAILURES = `
  SELECT count(*)::int AS n
    FROM device_enrollment_attempt a
   WHERE a.operator_id = $1 AND a.result NOT IN ('ENROLLED', 'RATE_LIMITED')
     AND a.at > now() - interval '1 hour'
  HAVING count(*) > coalesce(
           (SELECT (c.settings ->> 'enrollment_alert_failures_per_hour')::numeric::int
              FROM config_version c
             WHERE c.scope_type = 'OPERATOR' AND c.scope_id = $1 AND c.valid_from <= now()
             ORDER BY c.version DESC LIMIT 1), 20)`;
/** Recharges de l'app à rembourser : anomalie `PSP_TOPUP_NOT_CREDITED` ouverte sur un achat du festivalier. */
export const APP_TOPUPS_TO_REFUND_COUNT = `
  SELECT count(*)::int AS n
    FROM anomaly a JOIN psp_topup t ON t.anomaly_id = a.id
   WHERE a.operator_id = $1 AND t.operator_id = $1 AND a.status = 'OPEN'
     AND a.kind = 'PSP_TOPUP_NOT_CREDITED' AND t.requested_by_kind = 'CUSTOMER'`;

/** Recharges de l'app réussies, par moyen de paiement et devise. */
export const BY_METHOD = `
  SELECT t.method, trim(t.currency) AS currency, sum(t.amount)::text AS succeeded_amount, count(*)::int AS count
    FROM psp_topup t
   WHERE t.operator_id = $1 AND t.requested_by_kind = 'CUSTOMER' AND t.status = 'SUCCEEDED'
   GROUP BY t.method, trim(t.currency) ORDER BY t.method, 2`;

/** Par événement : réussi et en attente (recharges de l'app seulement). */
export const BY_EVENT = `
  SELECT e.id AS event_id, e.name, e.status::text AS status, trim(e.currency) AS currency,
         coalesce(sum(t.amount) FILTER (WHERE t.status = 'SUCCEEDED'), 0)::text AS succeeded_amount,
         coalesce(sum(t.amount) FILTER (WHERE t.status = 'PENDING'), 0)::text AS pending_amount
    FROM event e JOIN psp_topup t ON t.event_id = e.id AND t.operator_id = $1
                                 AND t.requested_by_kind = 'CUSTOMER'
   WHERE e.operator_id = $1
   GROUP BY e.id, e.name, e.status, e.currency
   ORDER BY e.name, e.id LIMIT 500`;

const REFUND_WHERE = `
 WHERE a.operator_id = $1 AND a.status = 'OPEN' AND a.kind = 'PSP_TOPUP_NOT_CREDITED'
   AND t.requested_by_kind = 'CUSTOMER'`;

/** Total à rembourser par devise. */
export const REFUND_TOTALS = `
  SELECT trim(t.currency) AS currency, sum(t.amount)::text AS amount, count(*)::int AS count
    FROM anomaly a JOIN psp_topup t ON t.anomaly_id = a.id AND t.operator_id = $1
  ${REFUND_WHERE} GROUP BY trim(t.currency) ORDER BY 1`;

/** Les 100 plus récentes (la confirmation est la date de l'anomalie) ; le numéro est masqué par le service. */
export const REFUND_ITEMS = `
  SELECT a.id AS anomaly_id, t.psp_topup_id AS topup_id, t.event_id, t.method, trim(t.currency) AS currency,
         t.amount::text AS amount, a.created_at AS confirmed_at, ci.phone, t.failure_reason
    FROM anomaly a
    JOIN psp_topup t ON t.anomaly_id = a.id AND t.operator_id = $1
    LEFT JOIN customer_identity ci ON ci.customer_id = t.customer_id AND ci.operator_id = $1
  ${REFUND_WHERE}
   ORDER BY a.created_at DESC, a.id LIMIT 100`;
