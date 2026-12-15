// Comptes de connexion du personnel sur le serveur d'identité (décision du porteur du 10/12/2026, ADR-346) : l'API crée
// le compte Keycloak d'une personne avec un mot de passe provisoire, par un compte de service limité à « gérer les
// utilisateurs » du royaume. LISTE FERMÉE de quatre actions (ADR-359, OP-N332, mission E) : créer un compte, supprimer un
// compte QUE l'API vient de créer (compensation), `setEnabled` (activer ou désactiver) et `resetPassword` (mot de passe
// provisoire). Jamais de lecture, de rôle donné ni de groupe, et JAMAIS sur une personne de la plateforme : le client
// refuse toute cible `PLATFORM_ADMIN` avant tout appel (test de borne : test/unit/identity/staff-accounts.spec.ts).
// À FAIRE RELIRE PAR UNE PERSONNE (compte de service).
// Règles : aucune redirection suivie, réponse bornée à 64 Kio, aucun nouvel essai (une création a pu aboutir), jamais de
// mot de passe, de secret, de jeton ni d'identifiant de connexion dans un journal ou une erreur.
import { randomInt, randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import axios, { type AxiosInstance } from 'axios';
import type { IdentityAdminSettings } from '../../config/config';

/** Service externe de `PRODUCTION_ENABLED_SERVICES` (garde de production, mission 12b-1). */
export const IDENTITY_ADMIN_SERVICE = 'identity.keycloak-admin';
export const IDENTITY_ACCOUNTS = Symbol('IDENTITY_ACCOUNTS');
export const IDENTITY_ADMIN_MAX_RESPONSE_BYTES = 64 * 1024;

export interface NewAccount {
  /** Identifiant de connexion : l'e-mail en minuscules, à défaut le téléphone. */
  login: string;
  email: string | null;
  displayName: string;
  /** Absent : compte sans mot de passe, la personne le choisit par le lien d'invitation (ADR-375). */
  temporaryPassword?: string;
}

/** Durée du lien d'invitation (carte p.1 : 72 h). */
export const INVITATION_LIFESPAN_SECONDS = 72 * 3600;

/** `EXISTS` : un compte porte déjà cet identifiant (ou cet e-mail) ; `UNAVAILABLE` : rien n'a été créé, ou on ne sait pas. */
export class IdentityAccountError extends Error {
  constructor(readonly kind: 'EXISTS' | 'REJECTED' | 'UNAVAILABLE') {
    super(`serveur d'identité : ${kind}`);
    this.name = 'IdentityAccountError';
  }
}

/** Cible d'une action sur un compte existant : le client refuse toute personne de la plateforme (ADR-359). */
export interface AccountTarget {
  platformAdmin: boolean;
}

export interface IdentityAccounts {
  readonly isFake: boolean;
  /** Crée le compte ; rend son identifiant (`sub` des jetons). Lève `IdentityAccountError`. */
  create(account: NewAccount): Promise<{ subject: string }>;
  /** Supprime un compte que `create` vient de rendre (compensation). Ne lève jamais : rend faux en cas d'échec. */
  removeCreated(subject: string): Promise<boolean>;
  /**
   * E-mail envoyé PAR le serveur d'identité à l'adresse du compte, avec un lien pour choisir son mot de passe
   * (ADR-375). L'appelant ne choisit ni le destinataire ni le contenu. Lève `IdentityAccountError`.
   */
  sendInvitation(subject: string): Promise<void>;
  /** Active ou désactive le compte. `REJECTED` si la cible est une personne de la plateforme (aucun appel). */
  setEnabled(subject: string, enabled: boolean, target: AccountTarget): Promise<void>;
  /** Pose un mot de passe provisoire (à changer à la première connexion). Même refus de la plateforme. */
  resetPassword(subject: string, password: string, target: AccountTarget): Promise<void>;
}

const PASSWORD_ALPHABETS = [
  'ABCDEFGHJKLMNPQRSTUVWXYZ',
  'abcdefghijkmnopqrstuvwxyz',
  '23456789',
  '-_.!?@#%+=',
] as const;

/** Mot de passe provisoire de 16 caractères (tirage cryptographique), au moins un caractère de chaque famille. */
export function generateTemporaryPassword(length = 16): string {
  const all = PASSWORD_ALPHABETS.join('');
  const chars = PASSWORD_ALPHABETS.map((a) => a[randomInt(a.length)]!);
  while (chars.length < length) chars.push(all[randomInt(all.length)]!);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

/** Prénom et nom pour le profil Keycloak : premier mot, puis le reste (le nom entier s'il n'y a qu'un mot). */
export function splitDisplayName(displayName: string): { firstName: string; lastName: string } {
  const words = displayName.trim().split(/\s+/);
  const first = words[0] ?? displayName;
  return { firstName: first, lastName: words.length > 1 ? words.slice(1).join(' ') : first };
}

/** Faux (tests, poste local) : comptes en mémoire. Refusé en production par la garde du démarrage (règle 2). */
export class FakeIdentityAccounts implements IdentityAccounts {
  readonly isFake = true;
  behavior: 'OK' | 'UNAVAILABLE' | 'MAIL_DOWN' = 'OK';
  /** Sujets à qui une invitation a été envoyée, dans l'ordre. */
  readonly invitations: string[] = [];
  readonly accounts = new Map<string, { subject: string; account: NewAccount }>();
  readonly removed: string[] = [];
  /** État voulu par sujet (dernier `setEnabled`) et mots de passe provisoires posés. */
  readonly enabled = new Map<string, boolean>();
  readonly passwords = new Map<string, string>();

  create(account: NewAccount): Promise<{ subject: string }> {
    if (this.behavior === 'UNAVAILABLE')
      return Promise.reject(new IdentityAccountError('UNAVAILABLE'));
    if (this.accounts.has(account.login.toLowerCase()))
      return Promise.reject(new IdentityAccountError('EXISTS'));
    const subject = randomUUID();
    this.accounts.set(account.login.toLowerCase(), { subject, account });
    return Promise.resolve({ subject });
  }

  sendInvitation(subject: string): Promise<void> {
    if (this.behavior !== 'OK') return Promise.reject(new IdentityAccountError('UNAVAILABLE'));
    this.invitations.push(subject);
    return Promise.resolve();
  }

  removeCreated(subject: string): Promise<boolean> {
    for (const [login, entry] of this.accounts)
      if (entry.subject === subject) {
        this.accounts.delete(login);
        this.removed.push(subject);
        return Promise.resolve(true);
      }
    return Promise.resolve(false);
  }

  setEnabled(subject: string, enabled: boolean, target: AccountTarget): Promise<void> {
    return this.act(subject, target, () => this.enabled.set(subject, enabled));
  }

  resetPassword(subject: string, password: string, target: AccountTarget): Promise<void> {
    return this.act(subject, target, () => this.passwords.set(subject, password));
  }

  private act(subject: string, target: AccountTarget, apply: () => void): Promise<void> {
    if (target.platformAdmin) return Promise.reject(new IdentityAccountError('REJECTED'));
    if (this.behavior === 'UNAVAILABLE')
      return Promise.reject(new IdentityAccountError('UNAVAILABLE'));
    const known = [...this.accounts.values()].some((entry) => entry.subject === subject);
    if (!known) return Promise.reject(new IdentityAccountError('REJECTED'));
    apply();
    return Promise.resolve();
  }
}

/** Requête sortante, isolée pour le test de borne (méthodes et chemins appelés). */
export type IdentityAdminHttp = (request: {
  method: 'POST' | 'PUT' | 'DELETE';
  url: string;
  headers: Record<string, string>;
  data?: string;
}) => Promise<{ status: number; headers: Record<string, string | undefined>; json: unknown }>;

function axiosTransport(timeoutMs: number): IdentityAdminHttp {
  const http: AxiosInstance = axios.create({
    timeout: timeoutMs,
    validateStatus: () => true,
    responseType: 'arraybuffer',
    maxRedirects: 0,
    proxy: false,
    maxContentLength: IDENTITY_ADMIN_MAX_RESPONSE_BYTES,
    maxBodyLength: IDENTITY_ADMIN_MAX_RESPONSE_BYTES,
    transformResponse: (data: unknown) => data,
  });
  return async (request) => {
    const res = await http.request<ArrayBuffer>(request);
    const text = Buffer.from(res.data ?? []).toString('utf8');
    let json: unknown = null;
    try {
      json = text === '' ? null : JSON.parse(text);
    } catch {
      json = null;
    }
    const headers: Record<string, string | undefined> = {};
    for (const [name, value] of Object.entries(res.headers ?? {}))
      headers[name.toLowerCase()] = typeof value === 'string' ? value : undefined;
    return { status: res.status, headers, json };
  };
}

/**
 * Keycloak (API d'administration REST) : jeton du compte de service par `client_credentials`, gardé jusqu'à 30 s de sa
 * fin, puis `POST /admin/realms/<royaume>/users` ; l'identifiant est lu dans l'en-tête `Location`.
 */
export class KeycloakIdentityAccounts implements IdentityAccounts {
  readonly isFake = false;
  readonly service = IDENTITY_ADMIN_SERVICE;
  private readonly logger = new Logger('IdentityAccounts');
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly settings: IdentityAdminSettings,
    private readonly http: IdentityAdminHttp = axiosTransport(settings.httpTimeoutMs),
    private readonly now: () => number = Date.now,
  ) {}

  /** Réglages complets (adresse, royaume, client, secret). */
  isConfigured(): boolean {
    const s = this.settings;
    return s.baseUrl !== null && s.realm !== null && s.clientId !== null && s.clientSecret !== null;
  }

  private adminUrl(path: string): string {
    return `${this.settings.baseUrl}/admin/realms/${encodeURIComponent(this.settings.realm!)}/${path}`;
  }

  async create(account: NewAccount): Promise<{ subject: string }> {
    if (!this.isConfigured()) {
      this.journal('create', null, 'UNCONFIGURED');
      throw new IdentityAccountError('UNAVAILABLE');
    }
    const { firstName, lastName } = splitDisplayName(account.displayName);
    const body = JSON.stringify({
      username: account.login,
      ...(account.email === null ? {} : { email: account.email, emailVerified: false }),
      firstName,
      lastName,
      enabled: true,
      ...(account.temporaryPassword === undefined
        ? {}
        : {
            credentials: [{ type: 'password', value: account.temporaryPassword, temporary: true }],
          }),
      requiredActions: ['UPDATE_PASSWORD'],
    });
    const res = await this.call('create', 'POST', this.adminUrl('users'), body);
    if (res.status === 409) {
      this.journal('create', 409, 'EXISTS');
      throw new IdentityAccountError('EXISTS');
    }
    if (res.status === 400) {
      this.journal('create', 400, 'REJECTED');
      throw new IdentityAccountError('REJECTED');
    }
    const subject = /\/users\/([0-9a-f-]{36})$/i.exec(res.headers.location ?? '')?.[1];
    if (res.status !== 201 || subject === undefined) {
      this.journal('create', res.status, 'UNEXPECTED');
      throw new IdentityAccountError('UNAVAILABLE');
    }
    this.journal('create', 201, 'OK');
    return { subject: subject.toLowerCase() };
  }

  async sendInvitation(subject: string): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(subject) || !this.isConfigured()) {
      this.journal('invite', null, 'UNCONFIGURED');
      throw new IdentityAccountError('UNAVAILABLE');
    }
    const res = await this.call(
      'invite',
      'PUT',
      this.adminUrl(
        `users/${subject}/execute-actions-email?lifespan=${INVITATION_LIFESPAN_SECONDS}`,
      ),
      JSON.stringify(['UPDATE_PASSWORD']),
    );
    if (res.status === 400 || res.status === 404) {
      this.journal('invite', res.status, 'REJECTED');
      throw new IdentityAccountError('REJECTED');
    }
    if (res.status !== 204 && res.status !== 200) {
      this.journal('invite', res.status, 'UNEXPECTED');
      throw new IdentityAccountError('UNAVAILABLE');
    }
    this.journal('invite', res.status, 'OK');
  }

  async removeCreated(subject: string): Promise<boolean> {
    if (!/^[0-9a-f-]{36}$/i.test(subject) || !this.isConfigured()) return false;
    try {
      const res = await this.call('remove', 'DELETE', this.adminUrl(`users/${subject}`));
      this.journal('remove', res.status, res.status === 204 ? 'OK' : 'UNEXPECTED');
      return res.status === 204;
    } catch {
      return false;
    }
  }

  /** Action 3 : `setEnabled` (mise à jour partielle `enabled`). Jamais sur une personne de la plateforme. */
  async setEnabled(subject: string, enabled: boolean, target: AccountTarget): Promise<void> {
    await this.existing('setEnabled', subject, target, `users/${subject}`, { enabled });
  }

  /** Action 4 : `resetPassword`, mot de passe provisoire. Jamais sur une personne de la plateforme. */
  async resetPassword(subject: string, password: string, target: AccountTarget): Promise<void> {
    await this.existing('resetPassword', subject, target, `users/${subject}/reset-password`, {
      type: 'password',
      value: password,
      temporary: true,
    });
  }

  private async existing(
    operation: string,
    subject: string,
    target: AccountTarget,
    path: string,
    body: object,
  ): Promise<void> {
    if (target.platformAdmin || !/^[0-9a-f-]{36}$/i.test(subject)) {
      this.journal(operation, null, 'REJECTED');
      throw new IdentityAccountError('REJECTED');
    }
    if (!this.isConfigured()) {
      this.journal(operation, null, 'UNCONFIGURED');
      throw new IdentityAccountError('UNAVAILABLE');
    }
    const res = await this.call(operation, 'PUT', this.adminUrl(path), JSON.stringify(body));
    if (res.status === 404) {
      this.journal(operation, 404, 'REJECTED');
      throw new IdentityAccountError('REJECTED');
    }
    if (res.status !== 204) {
      this.journal(operation, res.status, 'UNEXPECTED');
      throw new IdentityAccountError('UNAVAILABLE');
    }
    this.journal(operation, 204, 'OK');
  }

  /** Appel authentifié ; un 401 renouvelle le jeton une fois (jeton révoqué avant sa fin). */
  private async call(
    operation: string,
    method: 'POST' | 'PUT' | 'DELETE',
    url: string,
    data?: string,
  ): Promise<{ status: number; headers: Record<string, string | undefined> }> {
    for (let attempt = 1; ; attempt += 1) {
      const token = await this.accessToken(operation);
      let res;
      try {
        res = await this.http({
          method,
          url,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
          },
          data,
        });
      } catch {
        // Délai dépassé ou réseau : la création a pu aboutir ; jamais de nouvel essai.
        this.journal(operation, null, 'NETWORK');
        throw new IdentityAccountError('UNAVAILABLE');
      }
      if (res.status === 401 && attempt === 1) {
        this.token = null;
        continue;
      }
      if (res.status === 401 || res.status === 403 || res.status >= 500) {
        this.journal(operation, res.status, 'REFUSED');
        throw new IdentityAccountError('UNAVAILABLE');
      }
      return res;
    }
  }

  private async accessToken(operation: string): Promise<string> {
    if (this.token !== null && this.token.expiresAt > this.now()) return this.token.value;
    const form = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: this.settings.clientId!,
      client_secret: this.settings.clientSecret!.reveal(),
    }).toString();
    let res;
    try {
      res = await this.http({
        method: 'POST',
        url: `${this.settings.baseUrl}/realms/${encodeURIComponent(this.settings.realm!)}/protocol/openid-connect/token`,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        data: form,
      });
    } catch {
      this.journal(`${operation}:token`, null, 'NETWORK');
      throw new IdentityAccountError('UNAVAILABLE');
    }
    const json = (res.json ?? {}) as { access_token?: unknown; expires_in?: unknown };
    if (res.status !== 200 || typeof json.access_token !== 'string') {
      this.journal(`${operation}:token`, res.status, 'REFUSED');
      throw new IdentityAccountError('UNAVAILABLE');
    }
    const lifetime = typeof json.expires_in === 'number' ? json.expires_in : 60;
    this.token = {
      value: json.access_token,
      expiresAt: this.now() + Math.max(0, lifetime - 30) * 1000,
    };
    return this.token.value;
  }

  private journal(operation: string, status: number | null, outcome: string): void {
    // Ni identifiant de connexion, ni mot de passe, ni jeton, ni corps : opération, état, issue.
    this.logger.log(
      JSON.stringify({ service: IDENTITY_ADMIN_SERVICE, operation, status, outcome }),
    );
  }
}

/** Mode du service : réglage `IDENTITY_ADMIN`, sinon `real` en production et `fake` ailleurs. */
export function createIdentityAccounts(config: {
  production: boolean;
  externalModes?: { identityAdmin?: 'fake' | 'real' };
  identityAdmin: IdentityAdminSettings;
}): IdentityAccounts {
  const mode = config.externalModes?.identityAdmin ?? (config.production ? 'real' : 'fake');
  return mode === 'real'
    ? new KeycloakIdentityAccounts(config.identityAdmin)
    : new FakeIdentityAccounts();
}
