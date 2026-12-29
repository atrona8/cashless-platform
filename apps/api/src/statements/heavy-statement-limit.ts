// Relevés lourds (ADR-446 : relevé par article en JSON et CSV, CSV du relevé d'une partie).
// Par processus : au plus `HEAVY_STATEMENT_SLOTS` calculs à la fois ; les suivants attendent leur
// tour SANS connexion au pool, au plus `HEAVY_STATEMENT_WAIT_MS`, puis `503` avec `Retry-After` ;
// au-delà de `HEAVY_STATEMENT_MAX_WAITING` demandes en attente, `503` aussitôt. Les demandes
// identiques simultanées partagent un calcul ; rien n'est gardé après sa fin.
import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import type { Response } from 'express';
import { ProblemException } from '../errors/problem';

/** Sur les 10 connexions par défaut du pool, les relevés lourds en tiennent au plus 2. */
export const HEAVY_STATEMENT_SLOTS = 2;
export const HEAVY_STATEMENT_WAIT_MS = 10_000;
/** Deux places d'environ 1 s par calcul servent une vingtaine de calculs en 10 s : le double. */
export const HEAVY_STATEMENT_MAX_WAITING = 40;

/** Refus pour affluence ; le délai annoncé varie (3 à 7 s) pour étaler les nouveaux essais. */
const busy = () =>
  new ProblemException('SERVICE_UNAVAILABLE', {
    headers: { 'Retry-After': String(randomInt(3, 8)) },
  });

/**
 * Ce qui désigne un même calcul. Le prestataire en fait toujours partie : deux prestataires n'en
 * partagent jamais un. Aucune personne n'y figure : le résultat n'en dépend pas, et chacune a
 * passé ses contrôles de droits avant d'arriver ici.
 */
export function statementKey(parts: {
  operatorId: string;
  eventId: string;
  kind: string;
  partyId: string | null;
  format: 'json' | 'csv';
  view: 'LINES' | 'ARTICLES';
}): string {
  const { operatorId, eventId, kind, partyId, format, view } = parts;
  return JSON.stringify([operatorId, eventId, kind, partyId, format, view]);
}

/** Signal levé si le client part avant d'avoir reçu sa réponse. */
export function clientGone(res: Response): AbortSignal {
  const gone = new AbortController();
  if (res.destroyed) gone.abort();
  res.once('close', () => {
    if (!res.writableFinished) gone.abort();
  });
  return gone.signal;
}

interface Caller {
  resolve(value: unknown): void;
  reject(error: unknown): void;
  /** Le calcul commence : plus d'attente à borner. */
  started(): void;
}

interface Job {
  key: string;
  work: () => Promise<unknown>;
  running: boolean;
  callers: Set<Caller>;
}

@Injectable()
export class HeavyStatementLimit {
  private busySlots = 0;
  private queued = 0;
  private readonly jobs = new Map<string, Job>();
  private readonly queue: Job[] = [];

  /** Demandes qui attendent une place. */
  get waiting(): number {
    return this.queued;
  }

  /**
   * `undefined` si le client part avant le résultat ; son départ n'annule pas le calcul des
   * autres. Un échec est rendu à tous ceux qui partageaient le calcul.
   */
  run<T>(key: string, gone: AbortSignal, work: () => Promise<T>): Promise<T | undefined> {
    if (gone.aborted) return Promise.resolve(undefined);
    const known = this.jobs.get(key);
    const mustWait = known ? !known.running : this.busySlots >= HEAVY_STATEMENT_SLOTS;
    if (mustWait && this.queued >= HEAVY_STATEMENT_MAX_WAITING) return Promise.reject(busy());
    const job: Job = known ?? { key, work, running: false, callers: new Set() };
    if (!known) {
      this.jobs.set(key, job);
      if (mustWait) this.queue.push(job);
    }
    const result = this.join(job, gone, mustWait);
    if (!known && !mustWait) this.start(job);
    return result as Promise<T | undefined>;
  }

  private join(job: Job, gone: AbortSignal, mustWait: boolean): Promise<unknown> {
    return new Promise((resolve, reject) => {
      let timer: NodeJS.Timeout | undefined;
      const stopWaiting = () => {
        if (!timer) return;
        clearTimeout(timer);
        timer = undefined;
        this.queued -= 1;
      };
      const caller: Caller = {
        started: stopWaiting,
        resolve: (value) => {
          gone.removeEventListener('abort', leave);
          resolve(value);
        },
        reject: (error) => {
          gone.removeEventListener('abort', leave);
          reject(error);
        },
      };
      const withdraw = () => {
        stopWaiting();
        job.callers.delete(caller);
        // Plus personne n'attend un calcul pas commencé : il quitte la file.
        if (!job.running && job.callers.size === 0) {
          this.queue.splice(this.queue.indexOf(job), 1);
          this.jobs.delete(job.key);
        }
      };
      const leave = () => {
        withdraw();
        resolve(undefined);
      };
      job.callers.add(caller);
      gone.addEventListener('abort', leave, { once: true });
      if (mustWait) {
        this.queued += 1;
        timer = setTimeout(() => {
          gone.removeEventListener('abort', leave);
          withdraw();
          reject(busy());
        }, HEAVY_STATEMENT_WAIT_MS);
      }
    });
  }

  private start(job: Job): void {
    this.busySlots += 1;
    job.running = true;
    for (const caller of job.callers) caller.started();
    const end = (settle: (caller: Caller) => void) => {
      this.jobs.delete(job.key);
      this.busySlots -= 1;
      // La place passe au suivant avant toute réponse : un nouveau venu ne double pas la file.
      const next = this.queue.shift();
      if (next) this.start(next);
      job.callers.forEach(settle);
    };
    void new Promise((resolve) => resolve(job.work())).then(
      (value) => end((caller) => caller.resolve(value)),
      (error: unknown) => end((caller) => caller.reject(error)),
    );
  }
}
