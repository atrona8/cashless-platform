// Sécurité : lit le cookie de session et le magasin ; ne rafraîchit pas et ne rend aucun jeton.
// À faire relire par une personne.
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '../session/cookie';
import { getSessionStore } from '../session/store';

export async function hasSession(): Promise<boolean> {
  const sid = (await cookies()).get(SESSION_COOKIE)?.value;
  return sid !== undefined && (await getSessionStore().get(sid)) !== undefined;
}
