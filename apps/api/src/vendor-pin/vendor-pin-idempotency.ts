// Résultats gardés par clé d'idempotence du processus `vendor-pin` (mission AU, lot WP04 ; FR-025,
// interfaces.md §2.2, ADR-378). Une coupure entre l'API et le processus, après l'enregistrement, ne doit
// pas laisser un PIN changé ou un code consommé à l'insu du vendeur : l'API rejoue UNE fois avec la même
// clé et le processus rend le résultat gardé sans rien exécuter (aucun essai compté, aucun argon2).
//
// Ce qui est gardé, et rien d'autre : `{ status, code, scope, expiresAt }`. `scope` est le chemin de l'appel et ses
// identifiants non secrets (vendeur, terminal, prestataire), en clair : il ne sert qu'à reconnaître « même clé,
// même opération sur le même vendeur ». RIEN n'est calculé à partir du corps : ni PIN, ni ancien PIN, ni code
// d'activation, ni empreinte argon2, ni HMAC ou condensat du corps (un condensat de six chiffres se retrouve par
// essais). Une même clé rejouée avec un autre PIN est refusée en amont par la signature d'appel, qui couvre la
// clé ET les octets du corps (`vendor-pin-call-signature.ts`) ; si la signature est valide, le résultat gardé
// est rendu. En mémoire du processus : un redémarrage la vide ; 10 min ; taille bornée (les plus anciennes d'abord).
// A RELIRE PAR UNE PERSONNE (rien de secret dans le cache, borne de taille).
/** Durée de garde d'un résultat. */
export const IDEMPOTENCY_TTL_MS = 10 * 60_000;
/** Nombre maximal de résultats gardés ; au-delà, les plus anciens sont évincés. */
export const IDEMPOTENCY_MAX_ENTRIES = 10_000;

/** Résultat d'un appel : statut HTTP et code d'issue (`CHANGED`, `PIN_REFUSED`, `ACTIVATED`, …). */
export interface PinCallResult {
  status: number;
  code: string;
}

interface Kept extends PinCallResult {
  scope: string;
  expiresAt: number;
}

/** Même clé reçue avec un autre chemin ou d'autres identifiants : refusée comme une signature fausse. */
export class IdempotencyMismatchError extends Error {}

export class VendorPinIdempotencyStore {
  private readonly kept = new Map<string, Kept>();
  private readonly running = new Map<string, { scope: string; done: Promise<PinCallResult> }>();

  constructor(private readonly now: () => number = Date.now) {}

  /** Nombre de résultats gardés (tests). */
  get size(): number {
    return this.kept.size;
  }

  /** Valeurs gardées, pour inspection par les tests : jamais d'autre donnée que celles de `Kept`. */
  inspect(): ReadonlyArray<Readonly<Record<string, unknown>>> {
    return [...this.kept.values()].map((entry) => ({ ...entry }));
  }

  /** Portée d'un appel : chemin et identifiants non secrets seulement, jamais un champ du corps secret. */
  scope(path: string, ids: { vendorId: string; deviceId: string; operatorId: string }): string {
    return [path, ids.vendorId, ids.deviceId, ids.operatorId].join('|');
  }

  /**
   * Exécute `work` une seule fois par clé : clé connue → résultat gardé, sans exécution ; appel en cours
   * sous la même clé → attente de son résultat ; sinon exécution, puis garde du résultat. Une exécution
   * qui échoue (exception) ne garde rien : le rejeu la refait.
   */
  async run(
    key: string,
    scope: string,
    work: () => Promise<PinCallResult>,
  ): Promise<PinCallResult> {
    const now = this.now();
    const kept = this.kept.get(key);
    if (kept && kept.expiresAt > now) {
      if (kept.scope !== scope) throw new IdempotencyMismatchError();
      return { status: kept.status, code: kept.code };
    }
    if (kept) this.kept.delete(key);
    const running = this.running.get(key);
    if (running) {
      if (running.scope !== scope) throw new IdempotencyMismatchError();
      return { ...(await running.done) };
    }
    const done = work();
    this.running.set(key, { scope, done });
    try {
      const result = await done;
      this.keep(key, scope, result);
      return { ...result };
    } finally {
      this.running.delete(key);
    }
  }

  private keep(key: string, scope: string, result: PinCallResult): void {
    const now = this.now();
    if (this.kept.size >= IDEMPOTENCY_MAX_ENTRIES) {
      for (const [k, entry] of this.kept) if (entry.expiresAt <= now) this.kept.delete(k);
      // Les plus anciennes d'abord (ordre d'insertion de la table).
      for (const k of this.kept.keys()) {
        if (this.kept.size < IDEMPOTENCY_MAX_ENTRIES) break;
        this.kept.delete(k);
      }
    }
    this.kept.set(key, {
      status: result.status,
      code: result.code,
      scope,
      expiresAt: now + IDEMPOTENCY_TTL_MS,
    });
  }
}
