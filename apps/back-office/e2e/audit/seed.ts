import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import pg from 'pg';

/**
 * Semis du banc d'audit (hors production). Tout passe par l'API, avec le jeton de la personne qui a le droit :
 * jamais d'INSERT direct, sauf l'unique amorçage de la première personne de la plateforme (racine de confiance,
 * comme `tools/demo-data/seed-staff.ts`). Les mots de passe viennent de `AUDIT_PASSWORD` (variable du script).
 *
 * Données préfixées par l'identifiant du passage (`AUDIT_PASS`) : deux passages ne se recouvrent jamais.
 * Chaque `ensure*` est idempotent dans un passage (l'état est gardé dans `AUDIT_STATE_FILE`).
 */

export const ROLES = [
  'PLATFORM_ADMIN',
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
  'SUPERVISOR',
  'MERCHANT_ADMIN',
  'CASHIER',
] as const;
export type AuditRole = (typeof ROLES)[number];

export interface Account {
  role: AuditRole;
  /** 1 ou 2 : deux comptes par rôle. */
  n: 1 | 2;
  /** Identifiant de connexion Keycloak (l'e-mail en minuscules). */
  login: string;
  displayName: string;
  subject: string;
  userId: string;
  /** Prestataire (A ou B) auquel la personne appartient ; `null` pour la plateforme. */
  operator: 'A' | 'B' | null;
}

export interface AuditState {
  pass: string;
  issuer: string;
  operatorA?: { id: string; name: string };
  operatorB?: { id: string; name: string };
  organizerA?: { id: string; name: string; contractId: string };
  organizerB?: { id: string; name: string; contractId: string };
  jurisdictionId?: string;
  eventId?: string;
  eventName?: string;
  merchantInternal?: { id: string; name: string; participationId: string; posId: string };
  merchantExternal?: { id: string; name: string; participationId: string; posId: string };
  accounts: Account[];
  /** Objets créés par les scénarios (libre : identifiants et noms, jamais de secret). */
  facts: Record<string, string>;
}

export interface AuditEnv {
  bo: string;
  api: string;
  kc: string;
  realm: string;
  kcAdminPassword: string;
  password: string;
  runDir: string;
  pass: string;
  stateFile: string;
  mailDir: string;
  ownerUrl: string;
}

export function auditEnv(env: NodeJS.ProcessEnv = process.env): AuditEnv {
  const need = (name: string): string => {
    const v = env[name];
    if (!v)
      throw new Error(`Variable ${name} absente : lancer par tools/audit-ui/run-scenarios.sh`);
    return v;
  };
  const runDir = need('AUDIT_RUN_DIR');
  return {
    bo: env.AUDIT_BO_URL ?? 'http://localhost:3190',
    api: env.AUDIT_API_URL ?? 'http://localhost:3090/v1',
    kc: env.AUDIT_KC_URL ?? 'http://localhost:8280',
    realm: env.AUDIT_KC_REALM ?? 'cashless',
    kcAdminPassword: need('AUDIT_KC_ADMIN_PASSWORD'),
    password: need('AUDIT_PASSWORD'),
    runDir,
    pass: need('AUDIT_PASS'),
    stateFile: env.AUDIT_STATE_FILE ?? `${runDir}/state.json`,
    mailDir: env.AUDIT_MAIL_DIR ?? `${runDir}/mail`,
    ownerUrl: need('AUDIT_DB_OWNER_URL'),
  };
}

export function loadState(e: AuditEnv): AuditState {
  if (existsSync(e.stateFile)) {
    const s = JSON.parse(readFileSync(e.stateFile, 'utf8')) as AuditState;
    if (s.pass === e.pass) return s;
  }
  return { pass: e.pass, issuer: `${e.kc}/realms/${e.realm}`, accounts: [], facts: {} };
}

export function saveState(e: AuditEnv, s: AuditState): void {
  mkdirSync(dirname(e.stateFile), { recursive: true });
  writeFileSync(e.stateFile, JSON.stringify(s, null, 2));
}

export function account(s: AuditState, role: AuditRole, n: 1 | 2, operator?: 'A' | 'B'): Account {
  const found = s.accounts.find(
    (a) => a.role === role && a.n === n && (operator === undefined || a.operator === operator),
  );
  if (!found) throw new Error(`Compte ${role} ${n}${operator ?? ''} absent du semis`);
  return found;
}

// --- Keycloak du banc (royaume importé, compte d'administration du banc) ----------------------------------------

async function json<T>(res: Response, what: string): Promise<T> {
  if (!res.ok) throw new Error(`${what} : HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

async function kcAdminToken(e: AuditEnv): Promise<string> {
  const res = await fetch(`${e.kc}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'admin-cli',
      username: 'admin',
      password: e.kcAdminPassword,
    }),
  });
  return (await json<{ access_token: string }>(res, 'jeton admin Keycloak')).access_token;
}

interface KcUser {
  id: string;
  username: string;
  email?: string;
}

async function kcFindUser(e: AuditEnv, login: string): Promise<KcUser | undefined> {
  const token = await kcAdminToken(e);
  const res = await fetch(
    `${e.kc}/admin/realms/${e.realm}/users?username=${encodeURIComponent(login)}&exact=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return (await json<KcUser[]>(res, 'recherche Keycloak'))[0];
}

/**
 * Envoie une invitation d'une durée de vie d'UNE seconde (API d'administration du Keycloak du banc) : une fois
 * la seconde passée, le lien du courrier est réellement expiré (CU-03).
 */
export async function kcSendShortLivedInvitation(e: AuditEnv, login: string): Promise<void> {
  const user = await kcFindUser(e, login);
  if (!user) throw new Error(`Compte Keycloak introuvable : ${login}`);
  const token = await kcAdminToken(e);
  const res = await fetch(
    `${e.kc}/admin/realms/${e.realm}/users/${user.id}/execute-actions-email?lifespan=1`,
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['UPDATE_PASSWORD']),
    },
  );
  if (!res.ok) throw new Error(`invitation courte : HTTP ${res.status}`);
}

/**
 * Pose le mot de passe du banc et lève les actions requises : remplace, POUR LE SEMIS SEULEMENT, le lien
 * d'invitation (CU-03 joue le vrai lien du courrier pour une personne).
 */
export async function kcActivate(e: AuditEnv, login: string): Promise<string> {
  const user = await kcFindUser(e, login);
  if (!user) throw new Error(`Compte Keycloak introuvable : ${login}`);
  const token = await kcAdminToken(e);
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const base = `${e.kc}/admin/realms/${e.realm}/users/${user.id}`;
  const put = await fetch(base, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ emailVerified: true, enabled: true, requiredActions: [] }),
  });
  if (!put.ok) throw new Error(`mise à jour Keycloak : HTTP ${put.status}`);
  const pw = await fetch(`${base}/reset-password`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ type: 'password', value: e.password, temporary: false }),
  });
  if (!pw.ok) throw new Error(`mot de passe Keycloak : HTTP ${pw.status}`);
  return user.id;
}

async function kcCreateActive(e: AuditEnv, login: string, name: string): Promise<string> {
  const token = await kcAdminToken(e);
  const [first, ...rest] = name.split(' ');
  const res = await fetch(`${e.kc}/admin/realms/${e.realm}/users`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: login,
      email: login,
      firstName: first,
      lastName: rest.join(' ') || first,
      enabled: true,
      emailVerified: true,
    }),
  });
  if (!res.ok && res.status !== 409) throw new Error(`création Keycloak : HTTP ${res.status}`);
  return kcActivate(e, login);
}

// --- API : jeton par flux direct (client `audit-seed` du royaume du banc) -----------------------------------------

/** Jetons gardés 3 minutes au plus (WP15) : un passage long (accessibilité puis 32 scénarios) rendait des 401 avec un jeton expiré. */
const tokens = new Map<string, { token: string; at: number }>();
const TOKEN_KEEP_MS = 180_000;

export async function apiToken(e: AuditEnv, login: string): Promise<string> {
  const cached = tokens.get(login);
  if (cached && Date.now() - cached.at < TOKEN_KEEP_MS) return cached.token;
  // Flux par code, sans navigateur : le jeton porte `auth_time` (absent d'un flux direct), exigé par l'API.
  const redirect = `${e.bo}/seed-callback`;
  const auth = new URL(`${e.kc}/realms/${e.realm}/protocol/openid-connect/auth`);
  auth.search = new URLSearchParams({
    client_id: 'audit-seed',
    response_type: 'code',
    redirect_uri: redirect,
    scope: 'openid',
    state: 's',
  }).toString();
  const jar = new Map<string, string>();
  const keep = (res: Response): void => {
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const i = kv!.indexOf('=');
      jar.set(kv!.slice(0, i), kv!.slice(i + 1));
    }
  };
  const cookie = (): string => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const page = await fetch(auth, { redirect: 'manual' });
  keep(page);
  const html = await page.text();
  const action = /action="([^"]+)"/.exec(html)?.[1]?.replaceAll('&amp;', '&');
  if (!action) throw new Error(`formulaire de connexion introuvable pour ${login}`);
  const post = await fetch(action, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie() },
    body: new URLSearchParams({ username: login, password: e.password, credentialId: '' }),
  });
  const code = new URL(post.headers.get('location') ?? 'http://x/').searchParams.get('code');
  if (!code) throw new Error(`connexion refusée pour ${login} (HTTP ${post.status})`);
  const res = await fetch(`${e.kc}/realms/${e.realm}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: 'audit-seed',
      code,
      redirect_uri: redirect,
    }),
  });
  const token = (await json<{ access_token: string }>(res, `jeton de ${login}`)).access_token;
  tokens.set(login, { token, at: Date.now() });
  return token;
}

export interface ApiResult<T> {
  status: number;
  body: T;
}

/** Appel de l'API avec le jeton de `login` ; une clé d'idempotence neuve par écriture. */
export async function api<T = Record<string, unknown>>(
  e: AuditEnv,
  login: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${await apiToken(e, login)}`,
    Accept: 'application/json',
  };
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers['Idempotency-Key'] = randomUUID();
  }
  const res = await fetch(`${e.api}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: unknown = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { raw: text.slice(0, 200) };
  }
  return { status: res.status, body: parsed as T };
}

async function must<T>(r: Promise<ApiResult<T>>, what: string, ok = [200, 201, 202]): Promise<T> {
  const res = await r;
  if (!ok.includes(res.status)) {
    throw new Error(`${what} : HTTP ${res.status} ${JSON.stringify(res.body).slice(0, 300)}`);
  }
  return res.body;
}

// --- Semis -----------------------------------------------------------------------------------------------------

export const PLATFORM_BOOT = {
  login: 'plateforme.demo',
  subject: '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0005',
  displayName: 'Seydou Camara',
};

/** Amorçage de la première personne de la plateforme (racine de confiance) : seul accès direct à la base. */
async function bootstrapPlatformAdmin(e: AuditEnv, issuer: string): Promise<string> {
  const client = new pg.Client({ connectionString: e.ownerUrl });
  await client.connect();
  try {
    // Partie « plateforme » : précondition de l'ouverture du grand livre d'un événement (comme seed-demo.ts).
    await client.query(
      `INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme du banc d''audit'
        WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM')`,
    );
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO app_user (operator_id, issuer, subject, email, display_name)
       VALUES (NULL, $1, $2, $3, $4)
       ON CONFLICT (issuer, subject) DO UPDATE SET display_name = EXCLUDED.display_name
       RETURNING id`,
      [
        issuer,
        PLATFORM_BOOT.subject,
        'seydou.camara@cashless-platform.example',
        PLATFORM_BOOT.displayName,
      ],
    );
    const id = rows[0]!.id;
    const has = await client.query(
      `SELECT 1 FROM role_assignment WHERE user_id = $1 AND role = 'PLATFORM_ADMIN' AND revoked_at IS NULL`,
      [id],
    );
    if (has.rowCount === 0) {
      await client.query(
        `INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
         VALUES ($1, 'PLATFORM_ADMIN', 'PLATFORM', NULL)`,
        [id],
      );
    }
    return id;
  } finally {
    await client.end();
  }
}

interface Invited {
  user: { user_id: string; subject: string };
  login: string;
}

/** Invitation par l'API (compte Keycloak créé par l'API), puis activation du banc (voir `kcActivate`). */
async function invite(
  e: AuditEnv,
  by: string,
  operatorId: string,
  displayName: string,
  login: string,
): Promise<{ userId: string; subject: string }> {
  const out = await must(
    api<Invited>(e, by, 'POST', `/operators/${operatorId}/staff-invitations`, {
      display_name: displayName,
      email: login,
    }),
    `invitation de ${login}`,
  );
  await kcActivate(e, out.login);
  return { userId: out.user.user_id, subject: out.user.subject };
}

async function grant(
  e: AuditEnv,
  by: string,
  operatorId: string,
  userId: string,
  role: AuditRole | 'MERCHANT_ADMIN',
  scopeType: string,
  scopeId: string | null,
): Promise<void> {
  await must(
    api(e, by, 'POST', `/operators/${operatorId}/users/${userId}/role-assignments`, {
      role,
      scope_type: scopeType,
      scope_id: scopeId,
    }),
    `rôle ${role}`,
  );
}

const mail = (s: AuditState, label: string): string =>
  `${label}.${s.pass}@audit.example`.toLowerCase();

/** Prestataires A et B, organisateurs A et B, deux comptes pour la plateforme, A: prestataire et organisateur. */
export async function ensureBase(e: AuditEnv, s: AuditState): Promise<AuditState> {
  if (s.organizerA && s.organizerB && s.jurisdictionId) return s;
  const issuer = s.issuer;
  const boot = PLATFORM_BOOT;
  await kcActivate(e, boot.login);
  const bootId = await bootstrapPlatformAdmin(e, issuer);
  s.accounts.push({
    role: 'PLATFORM_ADMIN',
    n: 1,
    login: boot.login,
    displayName: boot.displayName,
    subject: boot.subject,
    userId: bootId,
    operator: null,
  });
  const p1 = boot.login;

  // Seconde personne de la plateforme : compte Keycloak, puis l'API l'enregistre.
  const p2Login = mail(s, 'plateforme2');
  const p2Subject = await kcCreateActive(e, p2Login, 'Plateforme Deux');
  const p2 = await must(
    api<{ user_id: string }>(e, p1, 'POST', '/platform-admins', {
      issuer,
      subject: p2Subject,
      display_name: 'Plateforme Deux',
      email: p2Login,
    }),
    'seconde personne de la plateforme',
  );
  s.accounts.push({
    role: 'PLATFORM_ADMIN',
    n: 2,
    login: p2Login,
    displayName: 'Plateforme Deux',
    subject: p2Subject,
    userId: p2.user_id,
    operator: null,
  });

  const existing = await must(
    api<{ data: Array<{ profile_id: string; country_code: string }> }>(
      e,
      p1,
      'GET',
      '/jurisdiction-profiles',
    ),
    'profils de juridiction',
  );
  const found = existing.data.find((j) => j.country_code === 'SN');
  if (found) s.jurisdictionId = found.profile_id;
  else {
    const jurisdiction = await must(
      api<{ profile_id: string }>(e, p1, 'POST', '/jurisdiction-profiles', {
        country_code: 'SN',
        // Jour de la création : une version ne prend pas effet avant (SPEC §4.1).
        valid_from: new Date().toISOString().slice(0, 10),
        breakage_destination: 'ORGANIZER',
        rules: {},
      }),
      'profil de juridiction',
    );
    s.jurisdictionId = jurisdiction.profile_id;
  }

  for (const key of ['A', 'B'] as const) {
    const name = `AUDIT-Prestataire-${key}-${s.pass}`;
    const op = await must(
      api<{ operator_id: string }>(e, p1, 'POST', '/operators', {
        legal_name: name,
        country_code: 'SN',
      }),
      `prestataire ${key}`,
    );
    const operator = { id: op.operator_id, name };
    if (key === 'A') s.operatorA = operator;
    else s.operatorB = operator;
    for (const n of key === 'A' ? ([1, 2] as const) : ([1] as const)) {
      const login = mail(s, `prestataire${key}${n}`);
      const who = await invite(e, p1, op.operator_id, `Admin Prestataire ${key}${n}`, login);
      await grant(e, p1, op.operator_id, who.userId, 'OPERATOR_ADMIN', 'OPERATOR', op.operator_id);
      s.accounts.push({
        role: 'OPERATOR_ADMIN',
        n,
        login,
        displayName: `Admin Prestataire ${key}${n}`,
        subject: who.subject,
        userId: who.userId,
        operator: key,
      });
    }
    // Organisateur de ce prestataire, créé par son premier administrateur.
    const opAdmin = mail(s, `prestataire${key}1`);
    const orgName = `AUDIT-Organisateur-${key}-${s.pass}`;
    const org = await must(
      api<{ organizer_id: string }>(e, opAdmin, 'POST', `/operators/${op.operator_id}/organizers`, {
        legal_name: orgName,
        country_code: 'SN',
      }),
      `organisateur ${key}`,
    );
    // Contrat prestataire–organisateur en vigueur : condition du passage En cours.
    const contract = await must(
      api<{ contract_id: string }>(
        e,
        opAdmin,
        'POST',
        `/operators/${op.operator_id}/organizers/${org.organizer_id}/contracts`,
        {
          valid_from: new Date(Date.now() - 86_400_000).toISOString(),
          offline_loss_bearer: 'ORGANIZER',
          cash_diff_bearer: 'ORGANIZER',
          breakage_organizer_bps: 5000,
        },
      ),
      `contrat ${key}`,
    );
    const organizer = { id: org.organizer_id, name: orgName, contractId: contract.contract_id };
    if (key === 'A') s.organizerA = organizer;
    else s.organizerB = organizer;
    for (const n of key === 'A' ? ([1, 2] as const) : ([1] as const)) {
      const login = mail(s, `organisateur${key}${n}`);
      const who = await invite(e, opAdmin, op.operator_id, `Admin Organisateur ${key}${n}`, login);
      await grant(
        e,
        opAdmin,
        op.operator_id,
        who.userId,
        'ORGANIZER_ADMIN',
        'ORGANIZER',
        org.organizer_id,
      );
      s.accounts.push({
        role: 'ORGANIZER_ADMIN',
        n,
        login,
        displayName: `Admin Organisateur ${key}${n}`,
        subject: who.subject,
        userId: who.userId,
        operator: key,
      });
    }
  }
  saveState(e, s);
  return s;
}

/** Événement de l'organisateur A (créé par l'API) ; les scénarios CU-05 en créent un autre par l'écran. */
export async function ensureEvent(e: AuditEnv, s: AuditState): Promise<AuditState> {
  await ensureBase(e, s);
  if (s.eventId) return s;
  // L'événement créé par l'écran (CU-05) devient celui des scénarios suivants.
  if (s.facts.eventUiId) {
    s.eventId = s.facts.eventUiId;
    s.eventName = s.facts.eventUiName;
    saveState(e, s);
    return s;
  }
  const org1 = account(s, 'ORGANIZER_ADMIN', 1, 'A');
  const name = `AUDIT-Festival-API-${s.pass}`;
  const ev = await must(
    api<{ event_id: string }>(e, org1.login, 'POST', `/operators/${s.operatorA!.id}/events`, {
      organizer_id: s.organizerA!.id,
      name,
      currency: 'XOF',
      timezone: 'Africa/Dakar',
      jurisdiction_id: s.jurisdictionId,
      funds_holder: 'ORGANIZER',
      contract_id: s.organizerA!.contractId,
    }),
    'événement',
  );
  s.eventId = ev.event_id;
  s.eventName = name;
  saveState(e, s);
  return s;
}

/**
 * Second événement, déjà En cours (par l'API : demande de mise en ligne par l'administrateur 1, approuvée par le 2) :
 * sert aux scénarios qui exigent un événement en cours avant que CU-11 ne joue le passage par l'écran.
 */
export async function ensureLiveEvent(e: AuditEnv, s: AuditState): Promise<AuditState> {
  await ensureBase(e, s);
  if (s.facts.liveEventId) return s;
  const org1 = account(s, 'ORGANIZER_ADMIN', 1, 'A').login;
  const org2 = account(s, 'ORGANIZER_ADMIN', 2, 'A').login;
  const op = s.operatorA!.id;
  const name = `AUDIT-Festival-En-cours-${s.pass}`;
  const ev = await must(
    api<{ event_id: string }>(e, org1, 'POST', `/operators/${op}/events`, {
      organizer_id: s.organizerA!.id,
      name,
      currency: 'XOF',
      timezone: 'Africa/Dakar',
      jurisdiction_id: s.jurisdictionId,
      funds_holder: 'ORGANIZER',
      contract_id: s.organizerA!.contractId,
    }),
    'événement en cours',
  );
  const req = await must(
    api<{ approval_request_id?: string }>(
      e,
      org1,
      'POST',
      `/operators/${op}/events/${ev.event_id}/status-transitions`,
      { to: 'LIVE' },
    ),
    'demande de mise en ligne',
  );
  const pending = await must(
    api<{ data: Array<{ approval_request_id: string; action: string; status: string }> }>(
      e,
      org2,
      'GET',
      '/approval-requests?status=PENDING',
    ),
    'demandes en attente',
  );
  const found =
    req.approval_request_id ??
    pending.data.find((r) => r.action === 'EVENT_GO_LIVE')?.approval_request_id;
  if (!found) throw new Error('demande EVENT_GO_LIVE introuvable');
  await must(api(e, org2, 'POST', `/approval-requests/${found}/approve`, {}), 'approbation');
  s.facts.liveEventId = ev.event_id;
  s.facts.liveEventName = name;
  saveState(e, s);
  return s;
}

/** Événement de l'organisateur B (refus croisés) : créé par l'API par le premier administrateur de B. */
export async function ensureForeignEvent(e: AuditEnv, s: AuditState): Promise<AuditState> {
  await ensureBase(e, s);
  if (s.facts.foreignEventId) return s;
  const orgB = account(s, 'ORGANIZER_ADMIN', 1, 'B').login;
  const ev = await must(
    api<{ event_id: string }>(e, orgB, 'POST', `/operators/${s.operatorB!.id}/events`, {
      organizer_id: s.organizerB!.id,
      name: `AUDIT-Festival-B-${s.pass}`,
      currency: 'XOF',
      timezone: 'Africa/Dakar',
      jurisdiction_id: s.jurisdictionId,
      funds_holder: 'ORGANIZER',
      contract_id: s.organizerB!.contractId,
    }),
    'événement du prestataire B',
  );
  s.facts.foreignEventId = ev.event_id;
  saveState(e, s);
  return s;
}

/** Commerçants interne et externe, avec participation et point de vente (par l'API). */
export async function ensureMerchants(e: AuditEnv, s: AuditState): Promise<AuditState> {
  // Sur un événement dédié, laissé en Brouillon (jamais celui des scénarios de clôture, ni un événement En cours où
  // une participation exige deux personnes) : un scénario rejoué après CU-14 ne touche pas un événement clos.
  await ensureBase(e, s);
  if (s.merchantInternal && s.merchantExternal) return s;
  if (!s.facts.merchantEventId) {
    const org = account(s, 'ORGANIZER_ADMIN', 1, 'A').login;
    const ev = await must(
      api<{ event_id: string }>(e, org, 'POST', `/operators/${s.operatorA!.id}/events`, {
        organizer_id: s.organizerA!.id,
        name: `AUDIT-Festival-Commercants-${s.pass}`,
        currency: 'XOF',
        timezone: 'Africa/Dakar',
        jurisdiction_id: s.jurisdictionId,
        funds_holder: 'ORGANIZER',
        contract_id: s.organizerA!.contractId,
      }),
      'événement des commerçants',
    );
    s.facts.merchantEventId = ev.event_id;
    saveState(e, s);
  }
  const liveId = s.facts.merchantEventId;
  const org1 = account(s, 'ORGANIZER_ADMIN', 1, 'A').login;
  const op = s.operatorA!.id;
  for (const kind of ['INTERNAL', 'EXTERNAL'] as const) {
    const name = `AUDIT-Commercant-${kind === 'INTERNAL' ? 'Interne' : 'Externe'}-${s.pass}`;
    const m = await must(
      api<{ merchant_id: string }>(e, org1, 'POST', `/operators/${op}/merchants`, {
        legal_name: name,
        country_code: 'SN',
      }),
      `commerçant ${kind}`,
    );
    const part = await must(
      api<{ participation_id: string }>(
        e,
        org1,
        'POST',
        `/operators/${op}/events/${liveId}/participations`,
        { merchant_id: m.merchant_id, link_type: kind },
      ),
      `participation ${kind}`,
    );
    const pos = await must(
      api<{ pos_id: string }>(
        e,
        org1,
        'POST',
        `/operators/${op}/participations/${part.participation_id}/points-of-sale`,
        { name: `AUDIT-PDV-${kind}` },
      ),
      `point de vente ${kind}`,
    );
    const entry = {
      id: m.merchant_id,
      name,
      participationId: part.participation_id,
      posId: pos.pos_id,
    };
    if (kind === 'INTERNAL') s.merchantInternal = entry;
    else s.merchantExternal = entry;
  }
  saveState(e, s);
  return s;
}

/** Deux superviseurs, deux administrateurs de commerçant externe, deux caissiers (par l'API). */
export async function ensureStaff(e: AuditEnv, s: AuditState): Promise<AuditState> {
  await ensureMerchants(e, s);
  if (s.accounts.some((a) => a.role === 'SUPERVISOR')) return s;
  const org1 = account(s, 'ORGANIZER_ADMIN', 1, 'A').login;
  const op = s.operatorA!.id;
  for (const n of [1, 2] as const) {
    const login = mail(s, `superviseur${n}`);
    const who = await invite(e, org1, op, `Superviseur ${n}`, login);
    await grant(e, org1, op, who.userId, 'SUPERVISOR', 'EVENT', s.facts.merchantEventId!);
    s.accounts.push({
      role: 'SUPERVISOR',
      n,
      login,
      displayName: `Superviseur ${n}`,
      subject: who.subject,
      userId: who.userId,
      operator: 'A',
    });
    const mlogin = mail(s, `commercant${n}`);
    const mwho = await invite(e, org1, op, `Admin Commercant ${n}`, mlogin);
    await grant(e, org1, op, mwho.userId, 'MERCHANT_ADMIN', 'MERCHANT', s.merchantExternal!.id);
    s.accounts.push({
      role: 'MERCHANT_ADMIN',
      n,
      login: mlogin,
      displayName: `Admin Commercant ${n}`,
      subject: mwho.subject,
      userId: mwho.userId,
      operator: 'A',
    });
    const clogin = mail(s, `caissier${n}`);
    const cwho = await must(
      api<{ user: { user_id: string; subject: string } }>(
        e,
        org1,
        'POST',
        `/operators/${op}/staff-accounts`,
        { display_name: `Caissier ${n}`, email: clogin },
      ),
      `caissier ${n}`,
    );
    await grant(e, org1, op, cwho.user.user_id, 'CASHIER', 'EVENT', s.facts.merchantEventId!);
    s.accounts.push({
      role: 'CASHIER',
      n,
      login: clogin,
      displayName: `Caissier ${n}`,
      subject: cwho.user.subject,
      userId: cwho.user.user_id,
      operator: 'A',
    });
  }
  // Administrateur du commerçant INTERNE (MCH-08 : l'écran d'administration lui répond 404).
  const ilogin = mail(s, 'commercantinterne');
  const iwho = await invite(e, org1, op, 'Admin Commercant Interne', ilogin);
  await grant(e, org1, op, iwho.userId, 'MERCHANT_ADMIN', 'MERCHANT', s.merchantInternal!.id);
  s.facts.internalMerchantAdmin = ilogin;
  saveState(e, s);
  return s;
}

/** Point d'entrée du script : `npx tsx e2e/audit/seed.ts [base|event|merchants|staff]`. */
async function main(): Promise<void> {
  const e = auditEnv();
  const level = process.argv[2] ?? 'staff';
  let s = loadState(e);
  if (level === 'base') s = await ensureBase(e, s);
  else if (level === 'event') s = await ensureEvent(e, s);
  else if (level === 'live') s = await ensureLiveEvent(e, s);
  else if (level === 'foreign') s = await ensureForeignEvent(e, s);
  else if (level === 'merchants') s = await ensureMerchants(e, s);
  else s = await ensureStaff(e, s);
  saveState(e, s);
  console.log(`semis ${level} : ${s.accounts.length} comptes, passage ${s.pass}`);
}

if (process.argv[1]?.endsWith('seed.ts')) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
