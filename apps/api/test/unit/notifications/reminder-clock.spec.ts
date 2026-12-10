// Port `REMINDER_CLOCK` (mission 14m, WP05 ; COM-08) : réel sans instant, faux marqué, valeur illisible refusée.
import {
  FakeReminderClock,
  reminderClockFromEnv,
  SystemReminderClock,
} from '../../../src/notifications/reminder-clock.port';

describe('horloge des rappels', () => {
  it('par défaut : horloge réelle, aucun instant passé, pas un faux', () => {
    for (const env of [{}, { REMINDER_CLOCK_FAKE_AT: '' }]) {
      const clock = reminderClockFromEnv(env);
      expect(clock).toBeInstanceOf(SystemReminderClock);
      expect(clock.isFake).toBe(false);
      expect(clock.now()).toBeNull();
    }
  });

  it('REMINDER_CLOCK_FAKE_AT : un faux, marqué isFake, à l’instant donné', () => {
    const clock = reminderClockFromEnv({ REMINDER_CLOCK_FAKE_AT: '2026-12-10T10:00:00Z' });
    expect(clock).toBeInstanceOf(FakeReminderClock);
    expect(clock.isFake).toBe(true);
    expect(clock.now()?.toISOString()).toBe('2026-12-10T10:00:00.000Z');
  });

  it('une valeur qui n’est pas un instant fait échouer, sans retomber sur le réel', () => {
    expect(() => reminderClockFromEnv({ REMINDER_CLOCK_FAKE_AT: 'demain' })).toThrow(
      /REMINDER_CLOCK_FAKE_AT/,
    );
  });
});
