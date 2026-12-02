// Aides des tests de la connexion par code à usage unique : envoyeur d'enregistrement (les tests lisent les
// codes ici, jamais par un en-tête). Déplacées depuis `integration/refunds/holder-fixtures.ts` (mission B, WP04).
import type { OtpChannel, OtpSender } from '../../src/customer-auth/otp-sender';

/** Envoyeur d'enregistrement : garde les codes envoyés, dans l'ordre. N'est pas un faux (`isFake` absent). */
export class RecordingSender implements OtpSender {
  readonly sent: Array<{ phone: string; code: string; channel: OtpChannel }> = [];
  send(phone: string, code: string, channel: OtpChannel): Promise<void> {
    this.sent.push({ phone, code, channel });
    return Promise.resolve();
  }
  lastCode(phone: string): string {
    const found = [...this.sent].reverse().find((s) => s.phone === phone);
    if (!found) throw new Error(`aucun code envoyé à ${phone}`);
    return found.code;
  }
  count(phone: string): number {
    return this.sent.filter((s) => s.phone === phone).length;
  }
}

export const wrongCode = (code: string): string => (code === '000000' ? '000001' : '000000');
