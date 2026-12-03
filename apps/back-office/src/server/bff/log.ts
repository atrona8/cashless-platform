// Sécurité : journal du relais. Une ligne JSON par appel : opération, statut, durée, identifiant de requête, `sub`.
// Jamais de jeton, de corps, de chaîne de requête ni de paramètre (numéro de téléphone). À faire relire.

export interface BffLogLine {
  operationId: string;
  status: number;
  durationMs: number;
  requestId: string;
  sub?: string;
}

export function logBff(line: BffLogLine): void {
  // Liste blanche explicite : aucun autre champ ne peut s'ajouter par erreur.
  console.info(
    JSON.stringify({
      event: 'bo.bff',
      operationId: line.operationId,
      status: line.status,
      durationMs: line.durationMs,
      requestId: line.requestId,
      sub: line.sub,
    }),
  );
}

/** Lecture d'un corps CSV interrompue pour délai dépassé : identifiant de requête seulement. */
export function logBffStreamTimeout(requestId: string): void {
  console.info(JSON.stringify({ event: 'bo.bff.stream_timeout', requestId }));
}
