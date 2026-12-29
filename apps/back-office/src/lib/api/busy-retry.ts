// Relevés lourds (ADR-446) : le serveur répond `503` avec `Retry-After` quand le calcul n'a pas eu
// son tour. L'écran réessaie seul après ce délai, un nombre borné de fois. Lectures seulement.
import { ApiFailure } from './bff-client';

export const BUSY_RETRIES = 3;
const DEFAULT_DELAY_S = 5;

export const isBusy = (error: unknown): error is ApiFailure =>
  error instanceof ApiFailure && error.status === 503;

export const busyDelayMs = (error: unknown): number =>
  1000 * ((isBusy(error) ? error.retryAfterSeconds : undefined) ?? DEFAULT_DELAY_S);
