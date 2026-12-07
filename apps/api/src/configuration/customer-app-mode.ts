// Mode de l'application cliente du prestataire (`customer_app_mode`, SPEC 2.0 §17 et §6.5, ADR-306 ; mission 14f,
// WP02, décision du porteur DM 01M985VWF4Z94YNTKVV65W04TC, OP-B3). Fonctions pures. Aucun usage ne lit ce mode
// encore : les contrôles `APP_USE_NOT_ALLOWED` restent à la mission H.
import { ProblemException } from '../errors/problem';
import type { Language } from '../http/language';
import { violationMessage, type Violation } from './messages';
import { CUSTOMER_APP_MODES, type CustomerAppMode } from './settings-catalog';

const isMode = (value: unknown): value is CustomerAppMode =>
  typeof value === 'string' && (CUSTOMER_APP_MODES as readonly string[]).includes(value);

/**
 * Plafond du pays : `rules.app_modes_allowed` du profil de législation, restreint aux valeurs connues.
 * Absent, mal formé ou vide : `['NONE']` (seul `NONE` sans avis écrit du juriste).
 */
export function allowedAppModes(rules: unknown): readonly CustomerAppMode[] {
  if (typeof rules !== 'object' || rules === null || Array.isArray(rules)) return ['NONE'];
  const listed = (rules as Record<string, unknown>).app_modes_allowed;
  if (!Array.isArray(listed)) return ['NONE'];
  const known = [...new Set(listed.filter(isMode))];
  return known.length > 0 ? known : ['NONE'];
}

// Échelle des modes comparables ; `APP_WALLET` n'y figure pas (jamais déduit d'un plafond qui ne le liste pas).
const LADDER: readonly CustomerAppMode[] = ['NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR'];

/**
 * Mode effectif : `NONE` en production ; sinon le choix s'il est permis, sinon le plus permissif des modes permis
 * inférieurs au choix (`APP_WALLET` retombe sur `MEDIA_TOPUP_QR`, etc.), à défaut `NONE`.
 */
export function effectiveAppMode(
  chosen: CustomerAppMode,
  allowed: readonly CustomerAppMode[],
  production: boolean,
): CustomerAppMode {
  if (production) return 'NONE';
  if (allowed.includes(chosen)) return chosen;
  const from = chosen === 'APP_WALLET' ? LADDER.length : LADDER.indexOf(chosen);
  for (let rank = from - 1; rank >= 0; rank -= 1) {
    if (allowed.includes(LADDER[rank]!)) return LADDER[rank]!;
  }
  return 'NONE';
}

export const APP_MODE_PRODUCTION_RULE = 'APP_MODE_NOT_ALLOWED_IN_PRODUCTION';

/** Violation si une valeur autre que `NONE` est écrite en production ; sinon `undefined`. */
export function appModeViolation(value: unknown, production: boolean): Violation | undefined {
  if (!production || value === 'NONE') return undefined;
  return {
    field: 'settings.customer_app_mode',
    rule: APP_MODE_PRODUCTION_RULE,
    requested: value,
    limit: 'NONE',
    source: 'production',
  };
}

/** Refuse en `422 VALIDATION_FAILED` toute valeur autre que `NONE` écrite en production. */
export function assertAppModeWritable(
  value: unknown,
  production: boolean,
  language: Language = 'fr',
): void {
  const violation = appModeViolation(value, production);
  if (!violation) return;
  throw new ProblemException('VALIDATION_FAILED', {
    status: 422,
    detail: violationMessage(violation, language),
    extensions: { violations: [violation] },
  });
}
