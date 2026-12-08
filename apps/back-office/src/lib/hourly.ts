// Regroupement des ventes par heure, dans le fuseau de l'événement (UTC si absent ou invalide).
export interface HourlyBucket {
  /** `YYYY-MM-DDTHH:00`, heure locale de l'événement, sans décalage. */
  hourStart: string;
  amountMinor: number;
  count: number;
}

export const MAX_BUCKETS = 168;
const HOUR_MS = 3_600_000;

function formatter(timeZone: string | undefined): Intl.DateTimeFormat {
  const options: Intl.DateTimeFormatOptions = {
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
  };
  if (timeZone) {
    try {
      return new Intl.DateTimeFormat('en-US', { ...options, timeZone });
    } catch {
      // fuseau invalide : repli UTC
    }
  }
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' });
}

/**
 * Changement d'heure : les heures sont des heures murales locales. À l'automne, les deux occurrences de l'heure
 * répétée tombent dans la même case (elles fusionnent) ; au printemps, l'heure qui n'existe pas n'a pas de vente et
 * la case voisine reste à 0.
 */
export function hourlyBuckets(
  sales: readonly { occurred_at: string; amount: number; status: string }[],
  timeZone?: string,
): HourlyBucket[] {
  const fmt = formatter(timeZone);
  const byHour = new Map<number, { amountMinor: number; count: number }>();
  for (const s of sales) {
    if (s.status !== 'VALID') continue;
    const t = Date.parse(s.occurred_at);
    if (Number.isNaN(t)) continue;
    const parts = fmt.formatToParts(new Date(t));
    const v = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
    // Heure murale locale, portée sur l'axe UTC pour pouvoir compter les heures.
    const wall = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'));
    const cur = byHour.get(wall) ?? { amountMinor: 0, count: 0 };
    cur.amountMinor += s.amount;
    cur.count += 1;
    byHour.set(wall, cur);
  }
  if (byHour.size === 0) return [];
  const keys = [...byHour.keys()];
  const first = Math.min(...keys);
  const last = Math.max(...keys);
  const start = Math.max(first, last - (MAX_BUCKETS - 1) * HOUR_MS);
  const out: HourlyBucket[] = [];
  for (let h = start; h <= last; h += HOUR_MS) {
    const b = byHour.get(h);
    out.push({
      hourStart: new Date(h).toISOString().slice(0, 13) + ':00',
      amountMinor: b?.amountMinor ?? 0,
      count: b?.count ?? 0,
    });
  }
  return out;
}
