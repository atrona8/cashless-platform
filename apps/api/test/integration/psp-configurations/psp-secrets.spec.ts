// Dépôt des identifiants d'un PSP depuis le back-office (`storePspSecret`, ADR-348) avec le faux coffre : référence
// rendue et utilisable par `createPspConfiguration`, secret jamais rendu, ni audité, ni gardé dans le registre
// d'idempotence, refus nommant le champ sans répéter la valeur, titulaires admis, droits et isolement.
import { randomUUID } from 'node:crypto';
import type { PspSecretStore } from '../../../src/psp/psp-secret-store.port';
import { PSP_SECRET_STORE } from '../../../src/psp/psp.tokens';
import { createPspWorld, type PspWorld } from './psp-config-fixtures';

jest.setTimeout(240_000);

const CANARY = 'sk_live_CANARY_secret_9f8e7d6c5b4a';
const WEBHOOK = 'whsec_CANARY_signature_0a1b2c3d';
const REF = /^psp\/[0-9a-f-]{36}\/[a-z]+-[0-9a-f]{12}$/;

describe('dépôt des secrets PSP (storePspSecret)', () => {
  let w: PspWorld;
  let org: string;
  beforeAll(async () => {
    w = await createPspWorld();
    org = w.fx.parties.ORG;
  });
  afterAll(async () => {
    await w?.close();
  });

  const path = () => `/organizers/${org}/psp-secrets`;
  const stripe = (holder: string = org) => ({
    holder_party_id: holder,
    provider: 'STRIPE',
    credentials: { secret_key: CANARY },
    notification_secret: WEBHOOK,
  });

  it('201 : référence rendue seule, utilisable par une configuration ; le coffre la sert au bon titulaire', async () => {
    const res = await w.api(w.op1, 'post', path(), stripe());
    expect(res.status).toBe(201);
    expect(Object.keys(res.body)).toEqual(['secret_ref']);
    expect(res.body.secret_ref).toMatch(REF);
    expect(res.body.secret_ref.startsWith(`psp/${org.toLowerCase()}/stripe-`)).toBe(true);
    expect(res.text).not.toContain(CANARY);
    const store = w.app.get<PspSecretStore>(PSP_SECRET_STORE, { strict: false });
    const secrets = await store.get({
      configurationId: randomUUID(),
      holderPartyId: org,
      secretRef: res.body.secret_ref,
      provider: 'STRIPE',
    });
    expect(secrets.notification.current.reveal()).toBe(WEBHOOK);
    const created = await w.api(w.op1, 'post', `/organizers/${org}/psp-configurations`, {
      method: 'CARD',
      provider: 'STRIPE',
      holder_party_id: org,
      secret_ref: res.body.secret_ref,
    });
    expect(created.status).toBe(201);
  });

  it('jamais le secret : audit (référence seule) ni registre d’idempotence ; rejeu de la même clé = même référence', async () => {
    const key = randomUUID();
    const first = await w.api(w.op1, 'post', path(), stripe(), key);
    const replay = await w.api(w.op1, 'post', path(), stripe(), key);
    expect(first.status).toBe(201);
    expect(replay.body).toEqual(first.body);
    const audit = await w.owner<{ after: string }>(
      `SELECT after::text AS after FROM audit_log WHERE action = 'PSP_SECRET_STORED' AND after->>'secret_ref' = $1`,
      [first.body.secret_ref],
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]!.after).not.toContain(CANARY);
    expect(audit[0]!.after).not.toContain(WEBHOOK);
    const registry = await w.owner<{ line: string }>(
      `SELECT r.*::text AS line FROM api_idempotency r`,
    );
    const all = registry.map((r) => r.line).join('\n');
    expect(all).not.toContain(CANARY);
    expect(all).not.toContain(WEBHOOK);
  });

  it('WAVE et PAYDUNYA : champs propres au fournisseur ; PayDunya signe avec sa clé maître', async () => {
    const wave = await w.api(w.op1, 'post', path(), {
      holder_party_id: org,
      provider: 'WAVE',
      credentials: { api_key: CANARY, request_signing_secret: null },
      notification_secret: WEBHOOK,
    });
    expect(wave.status).toBe(201);
    const paydunya = await w.api(w.op1, 'post', path(), {
      holder_party_id: w.fx.parties.OPE,
      provider: 'PAYDUNYA',
      credentials: {
        master_key: 'master-CANARY',
        private_key: 'private-CANARY',
        token: 'token-CANARY',
      },
    });
    expect(paydunya.status).toBe(201);
    expect(
      paydunya.body.secret_ref.startsWith(`psp/${w.fx.parties.OPE.toLowerCase()}/paydunya-`),
    ).toBe(true);
  });

  it('refus de forme (422) : champ inconnu, champ manquant, Orange Money, secret de notification ; valeur jamais répétée', async () => {
    const cases: object[] = [
      { ...stripe(), credentials: { secret_key: CANARY, publishable: CANARY } },
      { ...stripe(), credentials: {} },
      { ...stripe(), notification_secret: undefined },
      { ...stripe(), provider: 'ORANGE_MONEY' },
      {
        holder_party_id: org,
        provider: 'PAYDUNYA',
        credentials: { master_key: CANARY, private_key: CANARY, token: CANARY },
        notification_secret: WEBHOOK,
      },
      { ...stripe(), extra: CANARY },
      { ...stripe(), credentials: { secret_key: ` ${CANARY} ` } },
    ];
    for (const body of cases) {
      const res = await w.api(w.op1, 'post', path(), body);
      expect([400, 422]).toContain(res.status);
      expect(res.text).not.toContain(CANARY);
      expect(res.text).not.toContain(WEBHOOK);
    }
  });

  it('titulaires : plateforme 403, partie d’un autre prestataire 404, inconnue 404', async () => {
    expect((await w.api(w.op1, 'post', path(), stripe(w.fx.parties.PLT))).status).toBe(403);
    expect((await w.api(w.op1, 'post', path(), stripe(w.organizerB))).status).toBe(404);
    expect((await w.api(w.op1, 'post', path(), stripe(randomUUID()))).status).toBe(404);
  });

  it('droits : ORGANIZER_ADMIN 403 ; autre prestataire sur cet organisateur 404', async () => {
    expect((await w.api(w.org1, 'post', path(), stripe())).status).toBe(403);
    expect((await w.api(w.opBAdmin, 'post', path(), stripe())).status).toBe(404);
  });
});
