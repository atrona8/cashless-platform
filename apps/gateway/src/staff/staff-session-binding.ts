// Liaison jeton de session du personnel / terminal (mission E, WP11 ; ADR-361, OP-N334 ; R-03,
// R-11). FICHIER À FAIRE RELIRE PAR UNE PERSONNE (borne de sécurité du guichet).
//
// La signature du jeton ne dit pas QUEL terminal le tient : la liaison (`edge_staff_session`,
// répliquée de `staff_session` du central) le dit. Le jeton n'est accepté que si sa ligne :
//  - existe (un `jti` inconnu ou absent est refusé) ;
//  - appartient au terminal appelant (le même jeton depuis un autre terminal est refusé) ;
//  - n'est pas révoquée : une révocation refuse TOUJOURS, y compris pour la tolérance d'un jeton
//    expiré (R-20) ;
//  - n'est pas expirée à l'instant de `GatewayClock`, sauf pour un jeton lui-même expiré : la
//    tolérance de R-20 (conditions 2 à 6, borne fixe de 12 h) reste alors la seule règle de durée.
// Tous les refus sont des `401` identiques : le corps ne dit pas laquelle des conditions échoue.
// Hors ligne, une liaison déjà répliquée et non révoquée reste acceptée jusqu'à sa fin répliquée
// (SPEC §3.3) : limite voulue, non « corrigée ». Aucun jeton n'entre dans un journal.
import type { TxClient } from '../db/gateway-tx';
import { StaffTokenRefused } from './staff-token.guard';

interface BindingRow {
  user_id: string;
  device_id: string;
  expires_at: Date;
  revoked_at: Date | null;
}

export interface BindingOptions {
  /** Vrai seulement pour un jeton déjà expiré (tolérance de R-20) : l'échéance n'est pas jugée ici. */
  tokenExpired: boolean;
}

/** Rend le `user_id` de la personne liée, ou refuse (`401`). */
export async function assertSessionBound(
  tx: TxClient,
  jti: string | null,
  deviceId: string,
  now: Date,
  options: BindingOptions,
): Promise<string> {
  if (jti === null || jti === '') throw new StaffTokenRefused(0, 'liaison : jti absent');
  const { rows } = await tx.query<BindingRow>(
    'SELECT user_id, device_id, expires_at, revoked_at FROM edge_staff_session WHERE jti = $1',
    [jti],
  );
  const row = rows[0];
  if (row === undefined) throw new StaffTokenRefused(0, 'liaison : session inconnue');
  if (row.device_id.toLowerCase() !== deviceId.toLowerCase()) {
    throw new StaffTokenRefused(0, 'liaison : autre terminal');
  }
  if (row.revoked_at !== null) throw new StaffTokenRefused(0, 'liaison : session révoquée');
  if (!options.tokenExpired && row.expires_at.getTime() <= now.getTime()) {
    throw new StaffTokenRefused(0, 'liaison : session expirée');
  }
  return row.user_id;
}
