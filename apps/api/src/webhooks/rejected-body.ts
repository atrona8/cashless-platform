// Contenu d'une notification refusée, gardé 30 jours pour comprendre un incident (mission AL, lot
// WP14 ; ADR-435). Envoyé par un inconnu : jamais interprété, affiché ni journalisé. Seul le corps
// part en base, jamais un en-tête ni l'adresse. La base tient la coupe et le plafond.
//
// Rafales (précision du porteur du 28/12/2026) : les contenus attendent dans une file bornée en
// nombre et en octets, écrite par 4 écritures au plus. Les inconnus n'occupent jamais plus de la
// moitié de la file : le reste est réservé aux comptes connus, écrits en premier. Tout contenu non
// gardé est compté dans `psp_webhook_rejection` (motif `BODY_DROPPED`, par minute et par compte) et
// signalé par un journal borné. La réponse à l'appelant n'attend jamais la file.
import { Injectable, Logger, type BeforeApplicationShutdown } from '@nestjs/common';
import { TenantTx } from '../db/tenant-tx';
import { errorReason, logPspAlert, type PspAlert } from './psp-alert-log';
import type { WebhookRejectionReason } from './webhook-rejections';

/** Écritures en cours au plus : borne les connexions prises au pool de l'API. */
export const REJECTED_BODY_MAX_IN_FLIGHT = 4;
/**
 * Contenus en attente au plus, et leurs octets ; les inconnus : la moitié de chaque. La moitié en
 * nombre dépasse le plafond quotidien d'un compte (1 000) : de petits corps ne sont pas perdus par
 * la file avant ce plafond.
 */
export const REJECTED_BODY_QUEUE_MAX_ENTRIES = 4096;
export const REJECTED_BODY_QUEUE_MAX_BYTES = 8 * 1_048_576;
/** Temps laissé à la file à l'arrêt du processus, puis au dernier compte des abandons. */
export const REJECTED_BODY_DRAIN_MS = 5000;
const FLUSH_DELAY_MS = 1000;
const FLUSH_DRAIN_MS = 2000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type DropCause = 'QUEUE_FULL' | 'DAILY_CAP' | 'WRITE_FAILED' | 'SHUTDOWN';

/** En deçà, il manque au moins 256 bits à l'empreinte : elle ne se retrouve pas. */
const MASKED_FROM = 64;
/** Octets que la base garde (0157) : au-delà, rien ne sort du processus en clair. */
const KEPT_BYTES = 65_536;
/** `%25` répétés admis devant le code d'un `%xx`. */
const MAX_PERCENT_25 = 4;

const DIGIT = 1;
const CUT = 2;

/** `0-9`, `a-f`, `A-F`. */
const isHex = (c: number): boolean =>
  (c >= 0x30 && c <= 0x39) || ((c | 0x20) >= 0x61 && (c | 0x20) <= 0x66);
/** Blanc (au sens de `\s` sur un octet) ou `+`. */
const isCut = (c: number): boolean => (c >= 9 && c <= 13) || c === 32 || c === 0xa0 || c === 0x2b;

/**
 * Ce qui commence à `at` : un chiffre hexadécimal (tel quel ou en `%xx` : `3[0-9]`, `4[1-6]`,
 * `6[1-6]`), une coupure (blanc, `+`, `%20`, `%09`, `%0a`, `%0d`) ou autre chose (0). Rend
 * `longueur * 4 + nature`. Lecture bornée : aucun retour en arrière.
 */
function tokenAt(body: Buffer, at: number): number {
  const c = body[at]!;
  if (isHex(c)) return 4 + DIGIT;
  if (isCut(c)) return 4 + CUT;
  if (c !== 0x25) return 0;
  let p = at + 1;
  for (let n = 0; n < MAX_PERCENT_25 && body[p] === 0x32 && body[p + 1] === 0x35; n += 1) p += 2;
  const high = body[p];
  const low = body[p + 1] ?? 0;
  const length = (p + 2 - at) * 4;
  if (high === 0x33) return low >= 0x30 && low <= 0x39 ? length + DIGIT : 0;
  if (high === 0x34 || high === 0x36) return low >= 0x31 && low <= 0x36 ? length + DIGIT : 0;
  if (high === 0x32) return low === 0x30 ? length + CUT : 0;
  if (high !== 0x30) return 0;
  const l = low | 0x20;
  return low === 0x39 || l === 0x61 || l === 0x64 ? length + CUT : 0;
}

/**
 * PayDunya signe DANS le corps : `data[hash]` est le SHA-512 de la clé maître, constant, qui suffit
 * à forger une notification. Toute suite d'au moins 64 chiffres hexadécimaux est donc masquée,
 * octet pour octet, avant la conservation : en clair, en `%xx`, coupée par des blancs ou
 * incomplète. La vérification de la signature, elle, ne voit jamais ce masque.
 *
 * Contenu d'un inconnu, sur le fil principal : balayage en une passe, de coût proportionnel à la
 * taille. Seules les suites qui commencent dans les 64 Kio gardés sont cherchées (chacune lue en
 * entier) ; au-delà, que la base coupe, tout est remplacé. La taille ne change pas.
 */
export function maskAuthenticators(body: Buffer): Buffer {
  let out: Buffer | null = null;
  const hide = (from: number, to: number): void => {
    out ??= Buffer.from(body);
    out.fill(0x2a, from, to);
  };
  const size = body.length;
  let at = 0;
  while (at < size && at < KEPT_BYTES) {
    let token = tokenAt(body, at);
    if ((token & 3) !== DIGIT) {
      at += 1;
      continue;
    }
    let end = at + (token >> 2);
    let digits = 1;
    let next = end;
    while (next < size) {
      token = tokenAt(body, next);
      if (token === 0) break;
      next += token >> 2;
      if ((token & 3) === DIGIT) {
        end = next;
        digits += 1;
      }
    }
    if (digits >= MASKED_FROM) hide(at, end);
    // Entre `end` et `next`, des coupures seulement : ce qui y commencerait tient dans l'une
    // d'elles (10 caractères au plus), jamais 64 chiffres. On ne les relit pas.
    at = next;
  }
  if (size > KEPT_BYTES) hide(KEPT_BYTES, size);
  return out ?? body;
}

interface Entry {
  reason: WebhookRejectionReason;
  configId: string | null;
  body: Buffer;
  known: boolean;
  settle: () => void;
}

const delay = (ms: number): { done: Promise<void>; cancel: () => void } => {
  let timer: NodeJS.Timeout;
  const done = new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)));
  return { done, cancel: () => clearTimeout(timer) };
};

@Injectable()
export class RejectedBodies implements BeforeApplicationShutdown {
  private readonly log = new Logger('PspWebhook');
  private readonly known: Entry[] = [];
  private readonly unknown: Entry[] = [];
  private readonly writing = new Set<Entry>();
  private entries = 0;
  private bytes = 0;
  private unknownBytes = 0;
  private closed = false;
  private idle: Array<() => void> = [];
  /** Abandons pas encore comptés en base, par compte (`''` : inconnus). */
  private readonly drops = new Map<string, number>();
  private flushTimer: NodeJS.Timeout | null = null;
  private flushing: Promise<void> = Promise.resolve();
  private droppedMinute = -1;
  private droppedSinceLog = 0;

  constructor(private readonly tx: TenantTx) {}

  /**
   * Met le contenu en file. La promesse se résout quand il est écrit ou abandonné ; elle ne rejette
   * jamais : une panne d'écriture ou de journal ne rouvre pas la route.
   */
  keep(
    reason: WebhookRejectionReason,
    configId: string,
    body: Buffer,
    known = false,
  ): Promise<void> {
    if (body.length === 0) return Promise.resolve();
    const account = known && UUID.test(configId);
    let settle = (): void => undefined;
    const settled = new Promise<void>((resolve) => (settle = resolve));
    const entry: Entry = {
      reason,
      configId: UUID.test(configId) ? configId.toLowerCase() : null,
      body,
      known: account,
      settle,
    };
    if (this.closed) this.abandon(entry, 'SHUTDOWN');
    else if (!this.fits(entry)) this.abandon(entry, 'QUEUE_FULL');
    else {
      (account ? this.known : this.unknown).push(entry);
      this.entries += 1;
      this.bytes += body.length;
      if (!account) this.unknownBytes += body.length;
      this.pump();
    }
    return settled;
  }

  private fits(entry: Entry): boolean {
    const size = entry.body.length;
    if (this.entries >= REJECTED_BODY_QUEUE_MAX_ENTRIES) return false;
    if (this.bytes + size > REJECTED_BODY_QUEUE_MAX_BYTES) return false;
    if (entry.known) return true;
    return (
      this.unknown.length < REJECTED_BODY_QUEUE_MAX_ENTRIES / 2 &&
      this.unknownBytes + size <= REJECTED_BODY_QUEUE_MAX_BYTES / 2
    );
  }

  private take(): Entry | undefined {
    const entry = this.known.shift() ?? this.unknown.shift();
    if (!entry) return undefined;
    this.entries -= 1;
    this.bytes -= entry.body.length;
    if (!entry.known) this.unknownBytes -= entry.body.length;
    return entry;
  }

  private pump(): void {
    while (this.writing.size < REJECTED_BODY_MAX_IN_FLIGHT) {
      const entry = this.take();
      if (!entry) break;
      this.writing.add(entry);
      void this.write(entry);
    }
    if (this.writing.size === 0) this.idle.splice(0).forEach((resolve) => resolve());
  }

  private async write(entry: Entry): Promise<void> {
    try {
      const { rows } = await this.tx.withoutTenant((client) =>
        client.query<{ kept: boolean }>('SELECT keep_rejected_webhook_body($1, $2, $3) AS kept', [
          entry.configId,
          entry.reason,
          maskAuthenticators(entry.body),
        ]),
      );
      if (rows[0]?.kept === false) this.count(entry, 'DAILY_CAP');
    } catch (error) {
      this.alert({
        event: 'psp.webhook.body_not_kept',
        severity: 'ERROR',
        reason: errorReason(error),
        rejection: entry.reason,
      });
      this.count(entry, 'WRITE_FAILED');
    } finally {
      this.writing.delete(entry);
      entry.settle();
      this.pump();
    }
  }

  private abandon(entry: Entry, cause: DropCause): void {
    this.count(entry, cause);
    entry.settle();
  }

  /** Compte un contenu non gardé ; au plus un journal par minute : une rafale ne le remplit pas. */
  private count(entry: Entry, cause: DropCause): void {
    const account = entry.known ? entry.configId! : '';
    this.drops.set(account, (this.drops.get(account) ?? 0) + 1);
    this.scheduleFlush();
    this.droppedSinceLog += 1;
    const minute = Math.floor(Date.now() / 60_000);
    if (minute === this.droppedMinute) return;
    this.droppedMinute = minute;
    this.alert({
      event: 'psp.webhook.body_dropped',
      severity: 'WARN',
      reason: cause,
      rejection: entry.reason,
      count: this.droppedSinceLog,
    });
    this.droppedSinceLog = 0;
  }

  private scheduleFlush(): void {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => void this.flush(), FLUSH_DELAY_MS);
    this.flushTimer.unref();
  }

  /** Écrit les abandons comptés, une requête par compte ; un échec les garde pour plus tard. */
  flush(): Promise<void> {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = null;
    this.flushing = this.flushing.then(async () => {
      for (const [account, count] of [...this.drops]) {
        this.drops.delete(account);
        try {
          await this.tx.withoutTenant((client) =>
            client.query('SELECT record_rejected_body_drops($1, $2)', [account || null, count]),
          );
        } catch (error) {
          this.drops.set(account, (this.drops.get(account) ?? 0) + count);
          this.alert({
            event: 'psp.webhook.drop_count_failed',
            severity: 'ERROR',
            reason: errorReason(error),
            count,
          });
          if (!this.closed) this.scheduleFlush();
        }
      }
    });
    return this.flushing;
  }

  private alert(alert: PspAlert): void {
    try {
      logPspAlert(this.log, alert);
    } catch {
      // Un journal en panne ne change rien : le compte en base reste.
    }
  }

  /** Arrêt du processus : la file se vide dans le délai, le reste est abandonné et compté. */
  async drain(timeoutMs: number = REJECTED_BODY_DRAIN_MS): Promise<void> {
    if (this.writing.size > 0) {
      const limit = delay(timeoutMs);
      await Promise.race([new Promise<void>((resolve) => this.idle.push(resolve)), limit.done]);
      limit.cancel();
    }
    this.closed = true;
    for (let entry = this.take(); entry; entry = this.take()) this.abandon(entry, 'SHUTDOWN');
    // Écriture encore en cours au terme du délai : son sort est inconnu, comptée comme abandon.
    for (const entry of this.writing) this.count(entry, 'SHUTDOWN');
    const limit = delay(Math.min(timeoutMs, FLUSH_DRAIN_MS));
    await Promise.race([this.flush(), limit.done]);
    limit.cancel();
    const lost = [...this.drops.values()].reduce((sum, n) => sum + n, 0);
    if (lost > 0)
      this.alert({
        event: 'psp.webhook.drop_count_lost',
        severity: 'ERROR',
        reason: 'SHUTDOWN',
        count: lost,
      });
  }

  /** Avant la fermeture des connexions à la base (`onApplicationShutdown`). */
  beforeApplicationShutdown(): Promise<void> {
    return this.drain();
  }
}
