// Textes émis par le serveur hors de tout composant (titre du document, page de fin de réauthentification,
// titres des problèmes du relais). Cinq langues ; le français est le repli. Pas de 'use client' : utilisable
// côté serveur uniquement, sans dépendance au navigateur.
import {
  DEFAULT_LOCALE,
  LOCALE_PREFIX,
  localeFromAcceptLanguage,
  type Locale,
} from '@/lib/i18n/locales';

export type RelayStatus = 400 | 401 | 403 | 404 | 502;

interface ServerStrings {
  documentTitle: string;
  reauthDone: string;
  reauthRequiredTitle: string;
  relayTitles: Readonly<Record<RelayStatus, string>>;
  notFoundTitle: string;
  notFoundText: string;
  backHome: string;
  expiredTitle: string;
  expiredText: string;
  signInAgain: string;
}

export const SERVER_STRINGS: Readonly<Record<Locale, ServerStrings>> = {
  fr: {
    documentTitle: 'Cashless — back-office',
    notFoundTitle: 'Page introuvable',
    notFoundText: 'Cette adresse ne correspond à aucune page.',
    backHome: "Retour à l'accueil",
    expiredTitle: 'Session expirée',
    expiredText: 'Votre session a expiré. Reconnectez-vous : vous reviendrez sur cette page.',
    signInAgain: 'Se reconnecter',
    reauthDone: 'Authentification confirmée. Vous pouvez fermer cette fenêtre.',
    reauthRequiredTitle: 'Authentification récente requise',
    relayTitles: {
      400: 'Requête invalide',
      401: 'Session expirée',
      403: 'Interdit',
      404: 'Introuvable',
      502: 'Service indisponible',
    },
  },
  en: {
    documentTitle: 'Cashless — back office',
    notFoundTitle: 'Page not found',
    notFoundText: 'This address does not match any page.',
    backHome: 'Back to home',
    expiredTitle: 'Session expired',
    expiredText: 'Your session has expired. Sign in again: you will return to this page.',
    signInAgain: 'Sign in again',
    reauthDone: 'Sign-in confirmed. You can close this window.',
    reauthRequiredTitle: 'Recent sign-in required',
    relayTitles: {
      400: 'Invalid request',
      401: 'Session expired',
      403: 'Forbidden',
      404: 'Not found',
      502: 'Service unavailable',
    },
  },
  es: {
    documentTitle: 'Cashless — back-office',
    notFoundTitle: 'Página no encontrada',
    notFoundText: 'Esta dirección no corresponde a ninguna página.',
    backHome: 'Volver al inicio',
    expiredTitle: 'Sesión caducada',
    expiredText: 'Su sesión ha caducado. Vuelva a conectarse: regresará a esta página.',
    signInAgain: 'Volver a conectarse',
    reauthDone: 'Autenticación confirmada. Puede cerrar esta ventana.',
    reauthRequiredTitle: 'Se requiere una autenticación reciente',
    relayTitles: {
      400: 'Solicitud no válida',
      401: 'Sesión caducada',
      403: 'Prohibido',
      404: 'No encontrado',
      502: 'Servicio no disponible',
    },
  },
  it: {
    documentTitle: 'Cashless — back-office',
    notFoundTitle: 'Pagina non trovata',
    notFoundText: 'Questo indirizzo non corrisponde a nessuna pagina.',
    backHome: 'Torna alla home',
    expiredTitle: 'Sessione scaduta',
    expiredText: 'La sessione è scaduta. Acceda di nuovo: tornerà a questa pagina.',
    signInAgain: 'Accedi di nuovo',
    reauthDone: 'Autenticazione confermata. Può chiudere questa finestra.',
    reauthRequiredTitle: 'Autenticazione recente richiesta',
    relayTitles: {
      400: 'Richiesta non valida',
      401: 'Sessione scaduta',
      403: 'Vietato',
      404: 'Non trovato',
      502: 'Servizio non disponibile',
    },
  },
  pt: {
    documentTitle: 'Cashless — back-office',
    notFoundTitle: 'Página não encontrada',
    notFoundText: 'Este endereço não corresponde a nenhuma página.',
    backHome: 'Voltar ao início',
    expiredTitle: 'Sessão expirada',
    expiredText: 'A sua sessão expirou. Volte a iniciar sessão: regressará a esta página.',
    signInAgain: 'Iniciar sessão',
    reauthDone: 'Autenticação confirmada. Pode fechar esta janela.',
    reauthRequiredTitle: 'Autenticação recente necessária',
    relayTitles: {
      400: 'Pedido inválido',
      401: 'Sessão expirada',
      403: 'Proibido',
      404: 'Não encontrado',
      502: 'Serviço indisponível',
    },
  },
};

/**
 * Langue d'une requête serveur : préfixe de langue du chemin (`x-pathname`, posé par le middleware) s'il y
 * en a un, sinon la première langue prise en charge d'`Accept-Language`, sinon le français.
 */
export function serverLocale(pathname: string | null, acceptLanguage: string | null): Locale {
  const prefix = pathname === null ? null : LOCALE_PREFIX.exec(pathname)?.[1];
  if (prefix) return prefix as Locale;
  return acceptLanguage ? localeFromAcceptLanguage(acceptLanguage) : DEFAULT_LOCALE;
}
