// Sécurité : attributs des cookies (HttpOnly, Secure, SameSite=Lax, Path=/, sans Domain) ; la valeur n'est
// qu'une clé du magasin côté serveur, jamais un jeton. À faire relire par une personne.

export const SESSION_COOKIE = '__Host-bo_sid';
export const LOGIN_COOKIE = '__Host-bo_login';
export const LOGIN_MAX_AGE_SECONDS = 600;

export interface CookieOptions {
  httpOnly: true;
  secure: true;
  sameSite: 'lax';
  path: '/';
  maxAge?: number;
}

export function sessionCookieOptions(): CookieOptions {
  return { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };
}

export function loginCookieOptions(): CookieOptions {
  return { ...sessionCookieOptions(), maxAge: LOGIN_MAX_AGE_SECONDS };
}

export function clearedCookieOptions(): CookieOptions {
  return { ...sessionCookieOptions(), maxAge: 0 };
}
