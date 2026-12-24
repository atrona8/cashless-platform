// Textes des notifications (mission 14m, WP07) : fr et en, SMS ≤ 160, aucun retour à la ligne injecté, lien borné.
import { backOfficeBase, buildMessage, SMS_MAX_LENGTH } from '../../../src/notifier/messages';

const job = (over: Partial<Parameters<typeof buildMessage>[0]> = {}) => ({
  event_name: 'Festival du Lac',
  expected_step: 'CLOSING',
  kind: 'CLOSING_REMINDER',
  reminder_no: 1,
  locale: 'fr',
  ...over,
});

describe('messages', () => {
  it('fr par défaut, en sur demande, fr pour une langue inconnue', () => {
    expect(buildMessage(job(), null).subject).toContain('rappel');
    expect(buildMessage(job({ locale: 'en' }), null).subject).toContain('reminder');
    expect(buildMessage(job({ locale: 'xx' }), null).subject).toContain('rappel');
    expect(buildMessage(job({ kind: 'CLOSING_ESCALATION' }), null).subject).toContain('escalade');
  });

  it('nom de l’événement, étape attendue, lien vers le back-office', () => {
    const m = buildMessage(job({ expected_step: 'SETTLING' }), 'https://bo.exemple.sn');
    expect(m.text).toContain('Festival du Lac');
    expect(m.text).toContain('le règlement');
    expect(m.text).toContain('https://bo.exemple.sn/fr/notifications');
    expect(buildMessage(job({ locale: 'en' }), null).text).not.toContain('http');
  });

  it('le SMS tient en 160 caractères, quel que soit le nom, et le sujet ne porte aucun retour à la ligne', () => {
    for (const base of [null, 'https://back-office.exemple-tres-long.example.sn']) {
      for (const name of ['A', 'É'.repeat(400), 'Nom\r\nBcc: x@y.z']) {
        const m = buildMessage(job({ event_name: name }), base);
        expect([...m.sms].length).toBeLessThanOrEqual(SMS_MAX_LENGTH);
        expect(m.subject).not.toMatch(/[\r\n]/);
        expect(m.sms).not.toMatch(/[\r\n]/);
      }
    }
  });

  it('adresse du back-office : https seulement, http local hors production, sans identifiant', () => {
    expect(backOfficeBase(undefined, true)).toBeNull();
    expect(backOfficeBase('https://bo.exemple.sn/chemin', true)).toBe('https://bo.exemple.sn');
    expect(backOfficeBase('http://localhost:3001', false)).toBe('http://localhost:3001');
    expect(() => backOfficeBase('http://localhost:3001', true)).toThrow();
    expect(() => backOfficeBase('http://bo.exemple.sn', false)).toThrow();
    expect(() => backOfficeBase('https://u:p@bo.exemple.sn', false)).toThrow();
    expect(() => backOfficeBase('pas une adresse', false)).toThrow();
  });

  it('espagnol : « de » et « el » se contractent, « la » reste entier', () => {
    const text = (expected_step: string) =>
      buildMessage(job({ locale: 'es', expected_step }), null).text;
    expect(text('CLOSING')).toContain('pendiente del cierre.');
    expect(text('CLOSED')).toContain('pendiente del cierre definitivo.');
    expect(text('RECONCILING')).toContain('pendiente de la conciliación.');
  });

  it('cinq langues (mission RS) : rappel et escalade, étape traduite, lien de la langue', () => {
    const expected = {
      es: ['recordatorio', 'escalada', 'la liquidación'],
      it: ['promemoria', 'sollecito', 'il regolamento'],
      pt: ['lembrete', 'escalonamento', 'a liquidação'],
    } as const;
    for (const [locale, [reminder, escalation, step]] of Object.entries(expected)) {
      const m = buildMessage(job({ locale, expected_step: 'SETTLING' }), 'https://bo.exemple.sn');
      expect(m.subject).toContain(reminder);
      expect(m.text).toContain(step);
      expect(m.text).toContain(`/${locale}/notifications`);
      expect([...m.sms].length).toBeLessThanOrEqual(SMS_MAX_LENGTH);
      expect(buildMessage(job({ locale, kind: 'CLOSING_ESCALATION' }), null).subject).toContain(
        escalation,
      );
    }
  });
});
