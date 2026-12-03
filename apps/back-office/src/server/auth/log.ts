// Sécurité : journal d'authentification. N'écrit jamais de jeton, de code, de state, de nonce ni de vérificateur :
// uniquement un évènement, le `sub` et une raison courte. À faire relire par une personne.

export type AuthEvent =
  | 'login_success'
  | 'login_failed'
  | 'logout'
  | 'refresh_failed'
  | 'idp_unavailable';

export function logAuth(event: AuthEvent, fields: { sub?: string; reason?: string } = {}): void {
  console.info(
    JSON.stringify({ event: `bo.auth.${event}`, sub: fields.sub, reason: fields.reason }),
  );
}
