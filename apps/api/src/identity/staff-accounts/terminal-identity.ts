// Identité du personnel de terrain sur le royaume Keycloak `cashless-terminal` (mission E, ADR-359 étendu, ADR-360,
// OP-N331 à OP-N336) : le PIN d'un caissier ou d'un superviseur est le mot de passe de son compte miroir ; l'API le
// vérifie par « direct grant » et ne le garde jamais. Compte de service `cashless-terminal-admin` : LISTE FERMÉE de six
// actions (interfaces.md §5, ADR-378 : la recherche exacte par identifiant a pris la place de l'état de la force brute),
// jamais plus (test de borne : test/unit/identity/terminal-admin-bounds.spec.ts).
// À FAIRE RELIRE PAR UNE PERSONNE (compte de service).
// Règles : aucune redirection suivie, réponse bornée à 64 Kio, aucun nouvel essai sur une écriture, jamais de PIN, de
// secret, de jeton ni d'identifiant de connexion dans un journal ou une erreur.
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import axios, { type AxiosInstance } from 'axios';
import type {
  AppConfig,
  TerminalClientSettings,
  TerminalIdentitySettings,
} from '../../config/config';

/** Service externe (garde de production) ; hors de `PRODUCTION_ENABLED_SERVICES` tant qu'il n'est pas essayé. */
export const TERMINAL_IDENTITY_SERVICE = 'identity.keycloak-terminal';
export const TERMINAL_IDENTITY = Symbol('TERMINAL_IDENTITY');
export const TERMINAL_MAX_RESPONSE_BYTES = 64 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Format du PIN : six chiffres (le royaume en porte aussi la politique). */
export const TERMINAL_PIN_PATTERN = /^[0-9]{6}$/;

/**
 * `REJECTED` : refus net (PIN faux ou bloqué, forme refusée) ; `EXISTS` : la création a rencontré un compte du même
 * identifiant (`409`, compte orphelin à retrouver) ; `UNAVAILABLE` : indisponible ou résultat inconnu.
 */
export class TerminalIdentityError extends Error {
  constructor(readonly kind: 'REJECTED' | 'EXISTS' | 'UNAVAILABLE') {
    super(`royaume des terminaux : ${kind}`);
    this.name = 'TerminalIdentityError';
  }
}

/** Client du royaume utilisé pour le « direct grant » : session (12 h) ou approbation (5 min). */
export type TerminalGrantClient = 'SESSION' | 'APPROVAL';

export interface TerminalGrant {
  accessToken: string;
  expiresIn: number;
}

export interface TerminalIdentity {
  readonly isFake: boolean;
  /** Crée le compte miroir (sans mot de passe, sans e-mail ni nom) ; rend son identifiant (`sub`). */
  createMirror(username: string): Promise<{ subject: string }>;
  setEnabled(subject: string, enabled: boolean): Promise<void>;
  /** Pose le PIN : mot de passe NON temporaire. `REJECTED` si la forme est refusée. */
  setPin(subject: string, pin: string): Promise<void>;
  /** Retire le PIN (le compte ne peut plus se connecter avant une nouvelle pose). */
  clearPin(subject: string): Promise<void>;
  /** Lève le blocage de force brute du royaume. */
  clearBruteForce(subject: string): Promise<void>;
  /**
   * Recherche EXACTE du compte miroir par son identifiant de connexion (`app_user.id`, un UUID : tout autre texte est
   * refusé avant tout appel). Rend le sujet, ou `null` s'il n'existe pas (ADR-378).
   */
  findMirrorSubject(userId: string): Promise<string | null>;
  /** « Direct grant » : jeton d'accès si le PIN est juste ; `REJECTED` sinon. */
  passwordGrant(client: TerminalGrantClient, username: string, pin: string): Promise<TerminalGrant>;
}

/** Faux (tests, poste local) : comptes en mémoire. Refusé en production par la garde du démarrage (règle 2). */
export class FakeTerminalIdentity implements TerminalIdentity {
  readonly isFake = true;
  /** Seuil du royaume (`failureFactor` 10, seconde couche). */
  static readonly FAILURE_FACTOR = 10;
  behavior: 'OK' | 'UNAVAILABLE' = 'OK';
  readonly accounts = new Map<
    string,
    { username: string; enabled: boolean; pin: string | null; failures: number }
  >();

  private bySubject(subject: string) {
    const account = this.accounts.get(subject);
    if (account === undefined) throw new TerminalIdentityError('REJECTED');
    return account;
  }

  private available(): void {
    if (this.behavior === 'UNAVAILABLE') throw new TerminalIdentityError('UNAVAILABLE');
  }

  createMirror(username: string): Promise<{ subject: string }> {
    return this.run(() => {
      for (const account of this.accounts.values())
        if (account.username === username) throw new TerminalIdentityError('EXISTS');
      const subject = randomUUID();
      this.accounts.set(subject, { username, enabled: true, pin: null, failures: 0 });
      return { subject };
    });
  }

  setEnabled(subject: string, enabled: boolean): Promise<void> {
    return this.run(() => {
      this.bySubject(subject).enabled = enabled;
    });
  }

  setPin(subject: string, pin: string): Promise<void> {
    return this.run(() => {
      const account = this.bySubject(subject);
      if (!TERMINAL_PIN_PATTERN.test(pin) || pin === account.username)
        throw new TerminalIdentityError('REJECTED');
      account.pin = pin;
    });
  }

  clearPin(subject: string): Promise<void> {
    return this.run(() => {
      this.bySubject(subject).pin = null;
    });
  }

  clearBruteForce(subject: string): Promise<void> {
    return this.run(() => {
      this.bySubject(subject).failures = 0;
    });
  }

  findMirrorSubject(userId: string): Promise<string | null> {
    return this.run(() => {
      if (!UUID.test(userId)) throw new TerminalIdentityError('REJECTED');
      const wanted = userId.toLowerCase();
      for (const [subject, account] of this.accounts)
        if (account.username === wanted) return subject;
      return null;
    });
  }

  passwordGrant(
    client: TerminalGrantClient,
    username: string,
    pin: string,
  ): Promise<TerminalGrant> {
    return this.run(() => {
      const account = [...this.accounts.values()].find((a) => a.username === username);
      if (
        account === undefined ||
        !account.enabled ||
        account.pin === null ||
        account.failures >= FakeTerminalIdentity.FAILURE_FACTOR
      )
        throw new TerminalIdentityError('REJECTED');
      if (account.pin !== pin) {
        account.failures += 1;
        throw new TerminalIdentityError('REJECTED');
      }
      account.failures = 0;
      return {
        accessToken: `fake-terminal-token.${client.toLowerCase()}.${username}`,
        expiresIn: client === 'SESSION' ? 43_200 : 300,
      };
    });
  }

  private run<T>(action: () => T): Promise<T> {
    try {
      this.available();
      return Promise.resolve(action());
    } catch (error) {
      return Promise.reject(error);
    }
  }
}

/** Requête sortante, isolée pour le test de borne (méthodes et chemins appelés). */
export type TerminalHttp = (request: {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  url: string;
  headers: Record<string, string>;
  data?: string;
}) => Promise<{ status: number; headers: Record<string, string | undefined>; json: unknown }>;

/** Délai d'un appel sortant : 1 à 15 s (NFR-007) ; hors de cette plage, le client refuse de se construire. */
export const TERMINAL_HTTP_TIMEOUT_MIN_MS = 1000;
export const TERMINAL_HTTP_TIMEOUT_MAX_MS = 15_000;

export function axiosTransport(timeoutMs: number): TerminalHttp {
  if (
    !Number.isInteger(timeoutMs) ||
    timeoutMs < TERMINAL_HTTP_TIMEOUT_MIN_MS ||
    timeoutMs > TERMINAL_HTTP_TIMEOUT_MAX_MS
  )
    throw new Error('délai du royaume des terminaux hors de 1 à 15 secondes');
  const http: AxiosInstance = axios.create({
    timeout: timeoutMs,
    validateStatus: () => true,
    responseType: 'arraybuffer',
    maxRedirects: 0,
    proxy: false,
    maxContentLength: TERMINAL_MAX_RESPONSE_BYTES,
    maxBodyLength: TERMINAL_MAX_RESPONSE_BYTES,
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

type AdminReply = Awaited<ReturnType<TerminalHttp>>;

/**
 * Keycloak, royaume `cashless-terminal`. Compte de service : jeton par `client_credentials` gardé jusqu'à 30 s de sa fin.
 * Les seules requêtes d'administration possibles sont celles des méthodes ci-dessous (liste fermée du §5).
 */
export class KeycloakTerminalIdentity implements TerminalIdentity {
  readonly isFake = false;
  readonly service = TERMINAL_IDENTITY_SERVICE;
  private readonly logger = new Logger('TerminalIdentity');
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly settings: TerminalIdentitySettings,
    private readonly http: TerminalHttp = axiosTransport(settings.httpTimeoutMs),
    private readonly now: () => number = Date.now,
  ) {}

  /** Adresse, royaume et les trois clients complets. */
  isConfigured(): boolean {
    const s = this.settings;
    const complete = (c: TerminalClientSettings) => c.clientId !== null && c.clientSecret !== null;
    return (
      s.baseUrl !== null &&
      s.realm !== null &&
      complete(s.session) &&
      complete(s.approval) &&
      complete(s.admin)
    );
  }

  private realmUrl(path: string): string {
    return `${this.settings.baseUrl}/${path}`.replace(
      '{realm}',
      encodeURIComponent(this.settings.realm!),
    );
  }

  private adminUrl(path: string): string {
    return this.realmUrl(`admin/realms/{realm}/${path}`);
  }

  private subjectOf(subject: string): string {
    if (!UUID.test(subject)) throw new TerminalIdentityError('REJECTED');
    return subject.toLowerCase();
  }

  /** Action 1 : `createUser`. Compte miroir sans e-mail ni nom ; l'identifiant est lu dans `Location`. */
  async createMirror(username: string): Promise<{ subject: string }> {
    const res = await this.admin(
      'createUser',
      'POST',
      'users',
      JSON.stringify({ username, enabled: true }),
    );
    if (res.status === 409) throw new TerminalIdentityError('EXISTS');
    if (res.status === 400) throw new TerminalIdentityError('REJECTED');
    const subject = /\/users\/([0-9a-f-]{36})$/i.exec(res.headers.location ?? '')?.[1];
    if (res.status !== 201 || subject === undefined) throw this.unexpected('createUser', res);
    return { subject: subject.toLowerCase() };
  }

  /** Action 2 : `setEnabled` (mise à jour partielle `enabled`). */
  async setEnabled(subject: string, enabled: boolean): Promise<void> {
    const res = await this.admin(
      'setEnabled',
      'PUT',
      `users/${this.subjectOf(subject)}`,
      JSON.stringify({ enabled }),
    );
    this.expect('setEnabled', res, 204);
  }

  /** Action 3 : `setPassword`, mot de passe non temporaire. 400 = politique du PIN refusée. */
  async setPin(subject: string, pin: string): Promise<void> {
    const res = await this.admin(
      'setPassword',
      'PUT',
      `users/${this.subjectOf(subject)}/reset-password`,
      JSON.stringify({ type: 'password', value: pin, temporary: false }),
    );
    if (res.status === 400) throw new TerminalIdentityError('REJECTED');
    this.expect('setPassword', res, 204);
  }

  /**
   * Action 4 : `deleteCredential`. L'identifiant de l'identifiant (credential) se lit d'abord sur le chemin
   * `users/<id>/credentials` (lecture de métadonnées, jamais de secret ; réponse non journalisée), puis il est supprimé.
   */
  async clearPin(subject: string): Promise<void> {
    const id = this.subjectOf(subject);
    const list = await this.admin('deleteCredential', 'GET', `users/${id}/credentials`);
    this.expect('deleteCredential', list, 200);
    const credentials = Array.isArray(list.json)
      ? (list.json as Array<Record<string, unknown>>)
      : [];
    for (const credential of credentials) {
      if (credential.type !== 'password' || typeof credential.id !== 'string') continue;
      if (!UUID.test(credential.id)) throw new TerminalIdentityError('UNAVAILABLE');
      const res = await this.admin(
        'deleteCredential',
        'DELETE',
        `users/${id}/credentials/${credential.id}`,
      );
      this.expect('deleteCredential', res, 204);
    }
  }

  /**
   * Action 5 : `findUser` (ADR-378, OP-N349 ; prend la place de la lecture de l'état de la force brute). Recherche EXACTE par identifiant
   * de connexion, lecture seule, représentation brève ; l'identifiant est un UUID (tout autre texte : refusé sans appel).
   */
  async findMirrorSubject(userId: string): Promise<string | null> {
    if (!UUID.test(userId)) throw new TerminalIdentityError('REJECTED');
    const username = userId.toLowerCase();
    const res = await this.admin(
      'findUser',
      'GET',
      `users?username=${username}&exact=true&briefRepresentation=true`,
    );
    this.expect('findUser', res, 200);
    if (!Array.isArray(res.json)) throw this.unexpected('findUser', res);
    for (const user of res.json as Array<Record<string, unknown>>) {
      if (typeof user.username !== 'string' || user.username.toLowerCase() !== username) continue;
      if (typeof user.id !== 'string' || !UUID.test(user.id))
        throw this.unexpected('findUser', res);
      return user.id.toLowerCase();
    }
    return null;
  }

  /** Action 6 : `clearBruteForce`. */
  async clearBruteForce(subject: string): Promise<void> {
    const res = await this.admin(
      'clearBruteForce',
      'DELETE',
      `attack-detection/brute-force/users/${this.subjectOf(subject)}`,
    );
    this.expect('clearBruteForce', res, 204);
  }

  /** « Direct grant » du client de la session ou de l'approbation ; jamais d'essai répété. */
  async passwordGrant(
    client: TerminalGrantClient,
    username: string,
    pin: string,
  ): Promise<TerminalGrant> {
    if (!this.isConfigured()) {
      this.journal('passwordGrant', null, 'UNCONFIGURED');
      throw new TerminalIdentityError('UNAVAILABLE');
    }
    const settings = client === 'SESSION' ? this.settings.session : this.settings.approval;
    const form = new URLSearchParams({
      grant_type: 'password',
      client_id: settings.clientId!,
      client_secret: settings.clientSecret!.reveal(),
      username,
      password: pin,
    }).toString();
    let res: AdminReply;
    try {
      res = await this.http({
        method: 'POST',
        url: this.realmUrl('realms/{realm}/protocol/openid-connect/token'),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        data: form,
      });
    } catch {
      this.journal('passwordGrant', null, 'NETWORK');
      throw new TerminalIdentityError('UNAVAILABLE');
    }
    const json = (res.json ?? {}) as { access_token?: unknown; expires_in?: unknown };
    if (res.status === 200 && typeof json.access_token === 'string') {
      this.journal('passwordGrant', 200, 'OK');
      return {
        accessToken: json.access_token,
        expiresIn: typeof json.expires_in === 'number' ? json.expires_in : 0,
      };
    }
    // 400 `invalid_grant` (PIN faux, compte bloqué ou désactivé) et 401 : refus net ; le reste : indisponible.
    if (res.status === 400 || res.status === 401) {
      this.journal('passwordGrant', res.status, 'REJECTED');
      throw new TerminalIdentityError('REJECTED');
    }
    this.journal('passwordGrant', res.status, 'UNEXPECTED');
    throw new TerminalIdentityError('UNAVAILABLE');
  }

  private expect(operation: string, res: AdminReply, status: number): void {
    if (res.status === status) {
      this.journal(operation, res.status, 'OK');
      return;
    }
    if (res.status === 404) {
      this.journal(operation, 404, 'REJECTED');
      throw new TerminalIdentityError('REJECTED');
    }
    throw this.unexpected(operation, res);
  }

  private unexpected(operation: string, res: AdminReply): TerminalIdentityError {
    this.journal(operation, res.status, 'UNEXPECTED');
    return new TerminalIdentityError('UNAVAILABLE');
  }

  /** Appel d'administration ; un 401 renouvelle le jeton une fois (jeton révoqué avant sa fin), jamais d'autre essai. */
  private async admin(
    operation: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    data?: string,
  ): Promise<AdminReply> {
    if (!this.isConfigured()) {
      this.journal(operation, null, 'UNCONFIGURED');
      throw new TerminalIdentityError('UNAVAILABLE');
    }
    for (let attempt = 1; ; attempt += 1) {
      const token = await this.accessToken(operation);
      let res: AdminReply;
      try {
        res = await this.http({
          method,
          url: this.adminUrl(path),
          headers: {
            Authorization: `Bearer ${token}`,
            ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
          },
          data,
        });
      } catch {
        // Délai dépassé ou réseau : l'écriture a pu aboutir ; jamais de nouvel essai.
        this.journal(operation, null, 'NETWORK');
        throw new TerminalIdentityError('UNAVAILABLE');
      }
      if (res.status === 401 && attempt === 1) {
        this.token = null;
        continue;
      }
      if (res.status === 401 || res.status === 403 || res.status >= 500) {
        this.journal(operation, res.status, 'REFUSED');
        throw new TerminalIdentityError('UNAVAILABLE');
      }
      return res;
    }
  }

  private async accessToken(operation: string): Promise<string> {
    if (this.token !== null && this.token.expiresAt > this.now()) return this.token.value;
    const admin = this.settings.admin;
    const form = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: admin.clientId!,
      client_secret: admin.clientSecret!.reveal(),
    }).toString();
    let res: AdminReply;
    try {
      res = await this.http({
        method: 'POST',
        url: this.realmUrl('realms/{realm}/protocol/openid-connect/token'),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        data: form,
      });
    } catch {
      this.journal(`${operation}:token`, null, 'NETWORK');
      throw new TerminalIdentityError('UNAVAILABLE');
    }
    const json = (res.json ?? {}) as { access_token?: unknown; expires_in?: unknown };
    if (res.status !== 200 || typeof json.access_token !== 'string') {
      this.journal(`${operation}:token`, res.status, 'REFUSED');
      throw new TerminalIdentityError('UNAVAILABLE');
    }
    const lifetime = typeof json.expires_in === 'number' ? json.expires_in : 60;
    this.token = {
      value: json.access_token,
      expiresAt: this.now() + Math.max(0, lifetime - 30) * 1000,
    };
    return this.token.value;
  }

  private journal(operation: string, status: number | null, outcome: string): void {
    // Ni identifiant de connexion, ni PIN, ni jeton, ni corps : opération, état, issue.
    this.logger.log(
      JSON.stringify({ service: TERMINAL_IDENTITY_SERVICE, operation, status, outcome }),
    );
  }
}

/** Mode du royaume des terminaux : `TERMINAL_IDENTITY_MODE` ; sans réglage (config à la main), `real` en production. */
export function createTerminalIdentity(
  config: Pick<AppConfig, 'production' | 'terminalIdentity'>,
): TerminalIdentity {
  const mode = config.terminalIdentity?.mode ?? (config.production ? 'real' : 'fake');
  if (mode === 'fake') return new FakeTerminalIdentity();
  return new KeycloakTerminalIdentity(
    config.terminalIdentity ?? {
      mode: 'real',
      issuer: null,
      jwksUri: null,
      sessionAudience: 'cashless-api',
      baseUrl: null,
      realm: null,
      session: { clientId: null, clientSecret: null },
      approval: { clientId: null, clientSecret: null },
      admin: { clientId: null, clientSecret: null },
      httpTimeoutMs: 5000,
    },
  );
}
