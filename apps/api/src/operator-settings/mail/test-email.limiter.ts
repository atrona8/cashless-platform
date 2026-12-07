// Limite de l'e-mail d'essai (WP05) : 5 essais par fenêtre de 10 minutes et par prestataire, comptés EN MÉMOIRE du
// processus. Limite connue, acceptée en V1 : avec plusieurs instances de l'API, chacune compte pour elle seule (la
// limite effective est multipliée par le nombre d'instances) et un redémarrage la remet à zéro ; à consigner par
// WP13 (point ouvert). Le compteur n'est jamais lu pour décider autre chose que ce refus.
import { Injectable } from '@nestjs/common';

export const TEST_EMAIL_LIMIT = 5;
export const TEST_EMAIL_WINDOW_MS = 10 * 60 * 1000;

@Injectable()
export class TestEmailLimiter {
  private readonly attempts = new Map<string, number[]>();

  /** Compte un essai ; `null` si admis, sinon le délai (secondes, ≥ 1) avant la prochaine place. */
  take(operatorId: string, now: number = Date.now()): number | null {
    const recent = (this.attempts.get(operatorId) ?? []).filter(
      (at) => now - at < TEST_EMAIL_WINDOW_MS,
    );
    if (recent.length >= TEST_EMAIL_LIMIT) {
      this.attempts.set(operatorId, recent);
      return Math.max(1, Math.ceil((recent[0]! + TEST_EMAIL_WINDOW_MS - now) / 1000));
    }
    recent.push(now);
    this.attempts.set(operatorId, recent);
    return null;
  }
}
