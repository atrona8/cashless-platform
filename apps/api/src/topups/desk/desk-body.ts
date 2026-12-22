// Corps de `POST /topups/desk` (mission RS, WP08 ; même principe que `offline/batches/batch-body.ts`). La limite
// globale du corps JSON reste 100 ko : SEULE cette route lit son corps elle-même (3 Mio, photo du reçu), avant
// l'analyseur global, et seulement après vérification du terminal ET de la personne. Ce filtre n'accorde rien : les
// gardes refont tous les contrôles, et un refus (ou une panne du filtre) laisse le corps non lu. Aucune erreur ne
// reprend le corps : le message de `JSON.parse` en citerait un extrait.
import type { INestApplication } from '@nestjs/common';
import express, { type NextFunction, type Request, type Response } from 'express';
import { API_PREFIX } from '../../config/config';
import { TenantTx } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { IDENTITY_VERIFIER, type IdentityVerifier } from '../../identity/oidc-verifier';
import { STAFF_AUTHORIZATION_HEADER } from '../../identity/staff-token.decorator';
import { deviceBodyGate, gatedBody, type BodyGate } from '../../offline/batches/body-gate';

export const DESK_BODY_BYTES = 3 * 1_048_576;

const ROUTE = `/${API_PREFIX}/topups/desk`;
export const isDeskTopupRoute = (req: Request): boolean =>
  req.method === 'POST' && req.path.replace(/\/+$/, '').toLowerCase() === ROUTE;

const parse = express.json({
  limit: DESK_BODY_BYTES,
  type: 'application/json',
  // Octets bruts gardés : la garde du terminal vérifie `Content-Digest` dessus.
  verify: (req, _res, bytes) => {
    (req as Request & { rawBody?: Buffer }).rawBody = bytes;
  },
});

export function deskTopupBodyMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!isDeskTopupRoute(req)) return next();
  parse(req, res, (error?: unknown) => {
    if (!error) return next();
    const tooLarge = (error as { type?: string }).type === 'entity.too.large';
    next(new ProblemException(tooLarge ? 'PAYLOAD_TOO_LARGE' : 'VALIDATION_FAILED'));
  });
}

/**
 * Terminal prouvé ET jeton de session d'une personne active. Le rôle et la liaison : les gardes. `undefined` si le
 * processus n'a pas ces identités (il ne sert pas la route) : le corps n'est alors jamais lu.
 */
function deskGate(app: INestApplication): BodyGate | undefined {
  const device = deviceBodyGate(app);
  let verifier: IdentityVerifier;
  let tx: TenantTx;
  try {
    verifier = app.get<IdentityVerifier>(IDENTITY_VERIFIER, { strict: false });
    tx = app.get(TenantTx, { strict: false });
  } catch {
    return undefined;
  }
  return async (req) => {
    const token = /^Bearer\s+(\S+)\s*$/i.exec(req.header(STAFF_AUTHORIZATION_HEADER) ?? '')?.[1];
    if (!token || !device || !(await device(req))) return false;
    const verified = await verifier.verifyStaffSession(token);
    const { rows } = await tx.withoutTenant((client) =>
      client.query<{ status: string }>('SELECT status FROM identify_staff_mirror($1, $2)', [
        verified.issuer,
        verified.subject,
      ]),
    );
    return rows[0]?.status === 'ACTIVE';
  };
}

/** À appeler avant l'initialisation de l'application (avant l'analyseur global de Nest). */
export function applyDeskTopupBody(app: INestApplication): void {
  // Sans filtre possible, fermé : `gatedBody` lirait le corps si on ne lui en donnait aucun.
  const gate = deskGate(app) ?? (() => Promise.resolve(false));
  app.use(gatedBody(deskTopupBodyMiddleware, isDeskTopupRoute, gate));
}
