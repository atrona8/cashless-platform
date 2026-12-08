// Montant venu de la base en texte (`bigint`) rendu en entier JSON ; au-delà de 2^53 − 1, refus plutôt qu'arrondi.
import { ProblemException } from '../errors/problem';

export function safeAmount(text: string): number {
  const value = BigInt(text);
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < 0n)
    throw new ProblemException('INTERNAL_ERROR', {
      detail: 'Montant hors de la plage représentable.',
    });
  return Number(value);
}
