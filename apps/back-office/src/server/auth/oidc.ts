// Sécurité : client OIDC (code + PKCE S256, client confidentiel). `allowInsecureRequests` seulement hors
// production et pour un émetteur http (défense en profondeur avec la garde de config.ts). À faire relire par une personne.
import * as client from 'openid-client';
import { getBoConfig, type BoConfig } from '../config';
import type { Locale } from '@/lib/i18n/locales';

export class IdpUnavailableError extends Error {
  constructor() {
    super("Serveur d'identité injoignable");
    this.name = 'IdpUnavailableError';
  }
}

export const DISCOVERY_TIMEOUT_SECONDS = 5;

/** Vrai seulement hors production, pour un émetteur en http. */
export function shouldAllowInsecureRequests(config: Pick<BoConfig, 'env' | 'oidcIssuer'>): boolean {
  return config.env !== 'production' && new URL(config.oidcIssuer).protocol === 'http:';
}

let pending: Promise<client.Configuration> | undefined;

export function getOidcConfiguration(
  config: BoConfig = getBoConfig(),
): Promise<client.Configuration> {
  if (!pending) {
    const options: client.DiscoveryRequestOptions = { timeout: DISCOVERY_TIMEOUT_SECONDS };
    if (shouldAllowInsecureRequests(config)) options.execute = [client.allowInsecureRequests];
    const attempt = client
      .discovery(
        new URL(config.oidcIssuer),
        config.oidcClientId,
        config.oidcClientSecret,
        undefined,
        options,
      )
      .catch(() => {
        pending = undefined;
        throw new IdpUnavailableError();
      });
    pending = attempt;
  }
  return pending;
}

export interface AuthorizationRequestParams {
  redirectUri: string;
  codeChallenge: string;
  state: string;
  nonce: string;
  locale: Locale;
  /** Réauthentification seulement : `prompt=login` et `max_age` (secondes) forcent le mot de passe. */
  reauthMaxAgeSeconds?: number;
}

/** URL d'autorisation (code + PKCE S256). La connexion normale n'ajoute ni `prompt` ni `max_age`. */
export function buildAuthorizationRequestUrl(
  oidc: client.Configuration,
  p: AuthorizationRequestParams,
): URL {
  const params: Record<string, string> = {
    redirect_uri: p.redirectUri,
    scope: 'openid profile email',
    code_challenge: p.codeChallenge,
    code_challenge_method: 'S256',
    state: p.state,
    nonce: p.nonce,
    ui_locales: p.locale,
  };
  if (p.reauthMaxAgeSeconds !== undefined) {
    params.prompt = 'login';
    params.max_age = String(p.reauthMaxAgeSeconds);
  }
  return client.buildAuthorizationUrl(oidc, params);
}

/** Réservé aux tests. */
export function resetOidcConfigurationForTests(): void {
  pending = undefined;
}
