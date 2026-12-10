// Horloge des rappels de clôture (mission 14m, WP05 ; COM-08, research R3, interfaces-lots § 5). Le travailleur
// `closing-reminders` passe à `ops_issue_closing_reminders` l'instant de cette horloge SEULEMENT si elle est fausse :
// l'horloge réelle ne passe aucun instant (la base prend sa propre horloge). Un faux sert aux essais ; la garde de
// production (« l'horloge des rappels ») est posée par le lot WP07 dans `processes/bootstrap.ts`, à partir de `isFake`.
import type { Provider } from '@nestjs/common';

export const REMINDER_CLOCK = Symbol('REMINDER_CLOCK');

export interface ReminderClock {
  /** Vrai pour tout faux : le démarrage en production le refuse. */
  readonly isFake: boolean;
  /** Instant à passer à la base ; `null` : l'horloge de la base (réel). */
  now(): Date | null;
}

/** Horloge réelle : aucun instant passé, la base juge avec sa propre horloge. */
export class SystemReminderClock implements ReminderClock {
  readonly isFake = false;
  now(): null {
    return null;
  }
}

/** Faux : un instant fixé (modifiable) ; jamais en production. */
export class FakeReminderClock implements ReminderClock {
  readonly isFake = true;
  constructor(private at: Date) {}
  set(at: Date): void {
    this.at = at;
  }
  now(): Date {
    return this.at;
  }
}

/**
 * Choix du processus : `REMINDER_CLOCK_FAKE_AT` (instant ISO) donne un faux, absent : l'horloge réelle. Une valeur qui
 * n'est pas un instant fait échouer le démarrage plutôt que de retomber en silence sur le réel.
 */
export function reminderClockFromEnv(env: NodeJS.ProcessEnv = process.env): ReminderClock {
  const raw = env.REMINDER_CLOCK_FAKE_AT;
  if (raw === undefined || raw === '') return new SystemReminderClock();
  const at = new Date(raw);
  if (Number.isNaN(at.getTime()))
    throw new Error(`REMINDER_CLOCK_FAKE_AT : instant ISO 8601 attendu (reçu « ${raw} »)`);
  return new FakeReminderClock(at);
}

export const reminderClockProvider: Provider = {
  provide: REMINDER_CLOCK,
  useFactory: () => reminderClockFromEnv(),
};
