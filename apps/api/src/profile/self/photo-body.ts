// Corps des deux routes de dépôt de photo (mission K, WP06 ; contrat : 3 Mio au plus, `413
// PAYLOAD_TOO_LARGE`). L'analyseur global de Nest reste à 100 ko : SEULES `PUT /me/profile/photo`
// et `PUT /staff/me/profile/photo` lisent leur corps ici, avec leur propre limite, montée AVANT
// l'analyseur global (comme `applyBatchBody`). Le corps n'est lu qu'en JSON ; la photo n'est jamais
// journalisée (le message de l'erreur ne contient aucun octet).
import type { INestApplication } from '@nestjs/common';
import express, { type NextFunction, type Request, type Response } from 'express';
import { API_PREFIX } from '../../config/config';
import { ProblemException } from '../../errors/problem';

/**
 * Limite du corps JSON (3 Mio) : la photo décodée est bornée à 2 Mio (WP05), le reste est la marge
 * du base64.
 */
export const PROFILE_PHOTO_BODY_BYTES = 3 * 1_048_576;

const ROUTES = [`/${API_PREFIX}/me/profile/photo`, `/${API_PREFIX}/staff/me/profile/photo`];
export const isProfilePhotoUpload = (req: Request): boolean =>
  req.method === 'PUT' && ROUTES.includes(req.path.replace(/\/+$/, '').toLowerCase());

const parse = express.json({ limit: PROFILE_PHOTO_BODY_BYTES, type: 'application/json' });

export function profilePhotoBodyMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!isProfilePhotoUpload(req)) return next();
  parse(req, res, (error?: unknown) => {
    if (error && (error as { type?: string }).type === 'entity.too.large')
      return next(new ProblemException('PAYLOAD_TOO_LARGE', { status: 413 }));
    next(error);
  });
}

/** À appeler avant l'initialisation de l'application (avant l'analyseur global de Nest). */
export function applyProfilePhotoBody(app: INestApplication): void {
  app.use(profilePhotoBodyMiddleware);
}
