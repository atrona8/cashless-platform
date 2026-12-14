// Règles du PIN du personnel et des vendeurs (mission E, WP07 ; research R-19, interfaces.md §4.1)
// : source UNIQUE
// (caissier, superviseur, vendeur). Module NEUTRE, comme `pin-pattern.ts` : ni argon2, ni secret,
// ni accès à la base.
// Le PIN n'apparaît jamais dans un message d'erreur.
import { randomInt } from 'node:crypto';
import { ProblemException } from '../errors/problem';
import { PIN_PATTERN } from './pin-pattern';

/** Liste fermée des PIN refusés en plus des répétitions et des suites (instantané figé par
 * `pin-rules.spec.ts`). */
export const WEAK_PINS: readonly string[] = [
  '123456',
  '654321',
  '000000',
  '111111',
  '222222',
  '333333',
  '444444',
  '555555',
  '666666',
  '777777',
  '888888',
  '999999',
  '012345',
  '234567',
  '345678',
  '456789',
  '567890',
  '098765',
  '123123',
  '121212',
  '112233',
  '123321',
  '159753',
  '696969',
  '101010',
  '000001',
  '111222',
  '123654',
];

const WEAK = new Set(WEAK_PINS);

/** Six chiffres identiques, ou chaque chiffre égal au précédent plus ou moins un (modulo 10). */
function isPattern(pin: string): boolean {
  const digits = [...pin].map(Number);
  const steps = digits.slice(1).map((d, i) => (d - digits[i]! + 10) % 10);
  return steps.every((s) => s === 0) || steps.every((s) => s === 1) || steps.every((s) => s === 9);
}

export function isWeakPin(pin: string): boolean {
  return WEAK.has(pin) || isPattern(pin);
}

/**
 * Refuse un PIN trop simple (`422 PIN_TOO_WEAK`). La forme (six chiffres) se contrôle avant ; un
 * PIN mal formé n'est
 * pas jugé ici et lève `VALIDATION_FAILED`, sans écho.
 */
export function assertStrongPin(pin: string): void {
  if (typeof pin !== 'string' || !PIN_PATTERN.test(pin))
    throw new ProblemException('VALIDATION_FAILED', {
      status: 422,
      detail: 'PIN : six chiffres attendus.',
    });
  if (isWeakPin(pin)) throw new ProblemException('PIN_TOO_WEAK', { status: 422 });
}

/** PIN tiré par le serveur : `randomInt`, nouveau tirage tant que le PIN est faible. */
export function drawPin(): string {
  for (;;) {
    const pin = String(randomInt(0, 1_000_000)).padStart(6, '0');
    if (!isWeakPin(pin)) return pin;
  }
}
