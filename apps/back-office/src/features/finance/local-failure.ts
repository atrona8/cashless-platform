import { ApiFailure } from '@/lib/api/bff-client';

/**
 * Échec détecté dans l'écran, avant tout appel : `WriteDialog` n'affiche pas de bandeau quand
 * l'échec porte une erreur de champ ; le message précis est rendu par l'écran, près des champs.
 */
export function localFailure(status: number, code: string): ApiFailure {
  return new ApiFailure({ status, code, fieldErrors: [{ pointer: '/reason', message: code }] });
}

export function isConflict(err: unknown): boolean {
  return err instanceof ApiFailure && err.status === 409 && err.code === 'CONFLICT_STATE';
}
