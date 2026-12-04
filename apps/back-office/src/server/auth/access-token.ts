// Sécurité : fournit le jeton d'accès au relais (jamais au navigateur) ; un seul rafraîchissement en vol par session ;
// échec de rafraîchissement : session supprimée. À faire relire par une personne.
import * as client from 'openid-client';
import { getSessionStore } from '../session/store';
import { getOidcConfiguration } from './oidc';
import { logAuth } from './log';

export type AccessResult =
  | { ok: true; token: string; sessionId: string }
  | { ok: false; reason: 'NO_SESSION' | 'EXPIRED' };

export const REFRESH_MARGIN_MS = 30_000;

const inflight = new Map<string, Promise<AccessResult>>();

// Le serveur d'identité a répondu et refusé (jeton de rafraîchissement mort) : pas une panne réseau.
function isRefusal(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  return code === 'OAUTH_RESPONSE_BODY_ERROR' || code === 'OAUTH_INVALID_RESPONSE';
}

async function refresh(sessionId: string): Promise<AccessResult> {
  const store = getSessionStore();
  const session = await store.get(sessionId);
  if (!session) return { ok: false, reason: 'NO_SESSION' };
  const stillValid = session.accessTokenExpiresAt > Date.now();
  const expire = async (reason: string): Promise<AccessResult> => {
    await store.delete(sessionId);
    logAuth('refresh_failed', { sub: session.subject, reason });
    return { ok: false, reason: 'EXPIRED' };
  };
  if (!session.refreshToken) return await expire('no_refresh_token');
  try {
    const config = await getOidcConfiguration();
    const tokens = await client.refreshTokenGrant(config, session.refreshToken);
    if (!(await store.get(sessionId))) return { ok: false, reason: 'NO_SESSION' };
    await store.update(sessionId, {
      accessToken: tokens.access_token,
      accessTokenExpiresAt: Date.now() + (tokens.expires_in ?? 300) * 1000,
      refreshToken: tokens.refresh_token ?? session.refreshToken,
      idToken: tokens.id_token ?? session.idToken,
    });
    return { ok: true, token: tokens.access_token, sessionId };
  } catch (err) {
    if (isRefusal(err)) return await expire('refused');
    // Serveur d'identité injoignable : on garde le jeton actuel tant qu'il est valide.
    if (stillValid) {
      logAuth('refresh_failed', { sub: session.subject, reason: 'idp_unavailable_token_kept' });
      return { ok: true, token: session.accessToken, sessionId };
    }
    return await expire('idp_unavailable_token_expired');
  }
}

export async function getAccessToken(sessionId: string | undefined): Promise<AccessResult> {
  if (!sessionId) return { ok: false, reason: 'NO_SESSION' };
  const session = await getSessionStore().get(sessionId);
  if (!session) return { ok: false, reason: 'NO_SESSION' };
  if (session.accessTokenExpiresAt - Date.now() >= REFRESH_MARGIN_MS) {
    return { ok: true, token: session.accessToken, sessionId };
  }
  let running = inflight.get(sessionId);
  if (!running) {
    running = refresh(sessionId).finally(() => inflight.delete(sessionId));
    inflight.set(sessionId, running);
  }
  return running;
}
