// Corps et chemin des routes de jeton (`PushTokenRegistration` du contrat). Un refus ne recopie
// jamais la valeur reçue.
import { unprocessable } from '../organization/platform/platform.dto';

const INSTALLATION = /^[A-Za-z0-9._:-]{1,128}$/;
const TOKEN = /^[!-~]{1,2048}$/;

export interface PushTokenInput {
  platform: 'ANDROID' | 'IOS';
  token: string;
}

export function parseInstallationId(raw: string): string {
  if (!INSTALLATION.test(raw)) throw unprocessable('installation_id : valeur invalide.');
  return raw;
}

export function parsePushToken(body: unknown): PushTokenInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw unprocessable('Corps : objet attendu.');
  const { platform, token, ...rest } = body as Record<string, unknown>;
  if (Object.keys(rest).length > 0) throw unprocessable('Corps : champ inconnu.');
  if (platform !== 'ANDROID' && platform !== 'IOS')
    throw unprocessable('platform : ANDROID ou IOS attendu.');
  if (typeof token !== 'string' || !TOKEN.test(token))
    throw unprocessable('token : valeur invalide.');
  return { platform, token };
}
