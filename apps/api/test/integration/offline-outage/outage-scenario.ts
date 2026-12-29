// Scénario de l'essai de coupure (mission AL, lot WP18, T076 ; FR-029) : PUR, sans base ni réseau.
// 10 terminaux hors ligne pendant 30 minutes (dates des opérations, aucune attente), ventes et
// annulations, portefeuilles partagés. Les dépassements attendus sont calculés ICI, du seul
// scénario : chaque famille de portefeuilles a un total qui ne dépend pas de l'ordre d'arrivée.

export const SEED = 20261227;
export const TERMINALS = 10;
export const BATCHES = 5;
export const OPS_PER_BATCH = 8;
export const WINDOW_SECONDS = 1800;

/**
 * - AMPLE : partagé, largement crédité, ventes et annulations : aucun dépassement ;
 * - TIGHT : partagé, trop peu crédité, ventes seules : dépassement = total − solde ;
 * - EMPTY : partagé, sans argent, ventes et annulations : dépassement = ventes non annulées ;
 * - SOLO : un par terminal, peu crédité, ventes et annulations dans UN seul lot (ordre connu).
 */
export type Family = 'AMPLE' | 'TIGHT' | 'EMPTY' | 'SOLO';

export interface Wallet {
  family: Family;
  funds: number;
}

export const WALLETS: readonly Wallet[] = [
  ...Array.from({ length: 4 }, (): Wallet => ({ family: 'AMPLE', funds: 1_000_000 })),
  ...Array.from({ length: 4 }, (): Wallet => ({ family: 'TIGHT', funds: 15_000 })),
  ...Array.from({ length: 2 }, (): Wallet => ({ family: 'EMPTY', funds: 0 })),
  ...Array.from({ length: TERMINALS }, (): Wallet => ({ family: 'SOLO', funds: 6_000 })),
];
const SOLO_BATCH = 2;

export interface PlannedOp {
  terminal: number;
  batch: number;
  /** Numéro dans le journal du terminal, à partir de 1. */
  seq: number;
  type: 'PURCHASE' | 'REVERSAL';
  /** Secondes après le début de la coupure. */
  at: number;
  wallet: number;
  /** Montant de la vente, ou de la vente annulée. */
  amount: number;
  /** Compteur de lecture du bracelet (unique par bracelet). */
  counter: number;
  reversesSeq?: number;
}

export interface Scenario {
  ops: PlannedOp[];
  /** Ordre d'envoi des lots de chaque terminal (désordonné). */
  delivery: number[][];
}

/** Générateur déterministe (mulberry32). */
function random(seed: number): (n: number) => number {
  let a = seed >>> 0;
  return (n) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) % 1_000_000) % n;
  };
}

export function buildScenario(seed = SEED): Scenario {
  const next = random(seed);
  const counters = WALLETS.map(() => 0);
  const of = (family: Family) => WALLETS.flatMap((w, i) => (w.family === family ? [i] : []));
  const shared = { AMPLE: of('AMPLE'), TIGHT: of('TIGHT'), EMPTY: of('EMPTY') };
  const solo = of('SOLO');
  const ops: PlannedOp[] = [];
  const count = BATCHES * OPS_PER_BATCH;
  for (let terminal = 0; terminal < TERMINALS; terminal += 1) {
    const reversed = new Set<number>();
    for (let i = 0; i < count; i += 1) {
      const batch = Math.floor(i / OPS_PER_BATCH);
      // Première opération à 0, dernière à 30 minutes, dates croissantes le long du journal.
      const step = WINDOW_SECONDS / (count - 1);
      const at = Math.round(i * step + (i === 0 || i === count - 1 ? 0 : next(20) - 10));
      const base = { terminal, batch, seq: i + 1, at };
      const targets = ops.filter(
        (o) =>
          o.terminal === terminal &&
          o.batch === batch &&
          o.type === 'PURCHASE' &&
          WALLETS[o.wallet]!.family !== 'TIGHT' &&
          !reversed.has(o.seq),
      );
      if (targets.length > 0 && next(100) < 25) {
        const t = targets[next(targets.length)]!;
        reversed.add(t.seq);
        ops.push({
          ...base,
          type: 'REVERSAL',
          wallet: t.wallet,
          amount: t.amount,
          counter: 0,
          reversesSeq: t.seq,
        });
        continue;
      }
      const roll = next(100);
      let wallet: number;
      if (batch === SOLO_BATCH && roll < 60) wallet = solo[terminal]!;
      else {
        const family = roll % 10 < 3 ? 'AMPLE' : roll % 10 < 8 ? 'TIGHT' : 'EMPTY';
        wallet = shared[family][next(shared[family].length)]!;
      }
      counters[wallet]! += 1;
      ops.push({
        ...base,
        type: 'PURCHASE',
        wallet,
        amount: 500 * (1 + next(6)),
        counter: counters[wallet]!,
      });
    }
  }
  const delivery = Array.from({ length: TERMINALS }, () => {
    const order = Array.from({ length: BATCHES }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = next(i + 1);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return order;
  });
  return { ops, delivery };
}

export interface Expected {
  /** Dépassement restant dû, par portefeuille. */
  shortfall: number[];
  /** Solde restant, par portefeuille. */
  spendable: number[];
  /** Ventes nettes des annulations. */
  netSales: number;
}

export function expectedOf({ ops }: Scenario): Expected {
  const cancelled = new Set(
    ops.filter((o) => o.type === 'REVERSAL').map((o) => `${o.terminal}:${o.reversesSeq}`),
  );
  const kept = ops.filter((o) => o.type === 'PURCHASE' && !cancelled.has(`${o.terminal}:${o.seq}`));
  const shortfall: number[] = [];
  const spendable: number[] = [];
  WALLETS.forEach((w, i) => {
    if (w.family !== 'SOLO') {
      const total = kept.filter((o) => o.wallet === i).reduce((s, o) => s + o.amount, 0);
      shortfall.push(Math.max(0, total - w.funds));
      spendable.push(Math.max(0, w.funds - total));
      return;
    }
    // SOLO : les opérations sont jouées une à une, dans l'ordre du journal.
    let balance = w.funds;
    const sales = new Map<number, { covered: number; short: number }>();
    for (const o of ops.filter((x) => x.wallet === i)) {
      if (o.type === 'PURCHASE') {
        const covered = Math.min(balance, o.amount);
        balance -= covered;
        sales.set(o.seq, { covered, short: o.amount - covered });
      } else {
        balance += sales.get(o.reversesSeq!)!.covered;
        sales.delete(o.reversesSeq!);
      }
    }
    shortfall.push([...sales.values()].reduce((s, x) => s + x.short, 0));
    spendable.push(balance);
  });
  return { shortfall, spendable, netSales: kept.reduce((s, o) => s + o.amount, 0) };
}
