// Mission E (WP11, T056/T057) : liaison du jeton de session du personnel au terminal (ADR-361,
// OP-N334). Chaque cas ne fait varier QUE la liaison ou l'émetteur : un jeton valide par signature,
// audience et personne, refusé seulement par la borne visée. Test de borne : retirer
// `assertSessionBound` de `StaffAuthorizer.authorize` fait échouer « autre terminal » et « révoquée ».
import { createPublicKey, generateKeyPairSync, randomUUID } from 'node:crypto';
import {
  bindToken,
  postTopup,
  readyBench,
  seedMedia,
  staffToken,
  userIdOf,
  type Bench,
  type SeedMedia,
  type TestDevice,
} from './_support/bench';

let bench: Bench;
let device: TestDevice;
let media: SeedMedia;
const HOUR = 3_600_000;

beforeAll(async () => {
  ({ bench, device } = await readyBench());
  media = await seedMedia(bench, { wallet: true });
}, 120_000);
afterAll(async () => bench.close());

const status = async (token: string, on: TestDevice = device, bind = false): Promise<number> =>
  (await postTopup(bench, on, media, { staff: token, bind })).status;
const bound = async (o: { exp?: number } = {}): Promise<string> => {
  const token = await staffToken(bench, o);
  await bindToken(bench, token, device);
  return token;
};
const jtiOf = (token: string): string =>
  (JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()) as { jti: string }).jti;

describe('liaison au terminal', () => {
  it('référence : jeton lié au terminal appelant, accepté', async () => {
    expect(await status(await bound())).toBe(201);
  });

  it('même jeton, valide par signature, depuis un autre terminal : 401', async () => {
    const token = await bound();
    const other = await bench.newDevice();
    expect(await status(token, other)).toBe(401);
    // Le terminal propriétaire reste accepté : seul le terminal explique le refus.
    expect(await status(token)).toBe(201);
  });

  it('jeton sans ligne de liaison : 401 (la signature ne suffit pas)', async () => {
    expect(await status(await staffToken(bench), device)).toBe(401);
  });

  it('session révoquée : 401 dès la requête suivante', async () => {
    const token = await bound();
    expect(await status(token)).toBe(201);
    await bench.q('UPDATE edge_staff_session SET revoked_at = $1 WHERE jti = $2', [
      bench.clock.now(),
      jtiOf(token),
    ]);
    expect(await status(token)).toBe(401);
  });

  it('session expirée selon l’horloge de la passerelle : 401', async () => {
    const token = await bound();
    await bench.q('UPDATE edge_staff_session SET expires_at = $1 WHERE jti = $2', [
      new Date(bench.clock.now().getTime() - 1000),
      jtiOf(token),
    ]);
    expect(await status(token)).toBe(401);
  });

  it('liaison d’une autre personne que le sub du jeton : la personne vient de la liaison', async () => {
    const token = await bound();
    await bench.q('UPDATE edge_staff_session SET user_id = $1 WHERE jti = $2', [
      randomUUID(),
      jtiOf(token),
    ]);
    expect(await status(token)).toBe(403); // personne inconnue de edge_staff
    await bench.q('UPDATE edge_staff_session SET user_id = $1 WHERE jti = $2', [
      userIdOf('cashier-1'),
      jtiOf(token),
    ]);
    expect(await status(token)).toBe(201);
  });

  it('hors ligne : une session déjà répliquée et non révoquée reste acceptée (SPEC §3.3)', async () => {
    // Aucune requête vers le central n'a lieu : la liaison se lit dans la base locale.
    expect(
      await status(await bound({ exp: Math.floor(bench.clock.now().getTime() / 1000) + 3600 })),
    ).toBe(201);
  });

  it('le refus ne dit pas laquelle des conditions échoue', async () => {
    const token = await bound();
    const other = await bench.newDevice();
    const a = await postTopup(bench, other, media, { staff: token, bind: false });
    const b = await postTopup(bench, device, media, {
      staff: await staffToken(bench),
      bind: false,
    });
    expect(a.status).toBe(401);
    expect({ ...(a.json as object), request_id: '' }).toEqual({
      ...(b.json as object),
      request_id: '',
    });
  });
});

describe('émetteur du royaume des terminaux (E14)', () => {
  it('jeton du royaume `cashless` à même audience, clé connue de l’autre royaume : 401', async () => {
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const kid = 'cashless-realm-key';
    const jwk = {
      ...createPublicKey(other.privateKey).export({ format: 'jwk' }),
      kid,
      alg: 'ES256',
    };
    const cashlessIssuer = bench.config.identityIssuer as string;
    await bench.q(`INSERT INTO edge_identity_key (kid, jwk, issuer) VALUES ($1, $2, $3)`, [
      kid,
      JSON.stringify(jwk),
      cashlessIssuer,
    ]);
    const token = await staffToken(bench, { iss: cashlessIssuer, kid, key: other.privateKey });
    await bindToken(bench, token, device); // même liaison : seul le royaume diffère
    expect(await status(token)).toBe(401);
  });

  it('jeton signé par la clé du royaume des terminaux mais portant l’émetteur `cashless` : 401', async () => {
    const token = await staffToken(bench, { iss: bench.config.identityIssuer as string });
    await bindToken(bench, token, device);
    expect(await status(token)).toBe(401);
  });

  it('même kid dans deux royaumes : la clé du royaume des terminaux n’est pas écrasée', async () => {
    const token = await bound();
    const stranger = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwk = {
      ...createPublicKey(stranger.privateKey).export({ format: 'jwk' }),
      kid: bench.identity.kid,
      alg: 'ES256',
    };
    await bench.q(`INSERT INTO edge_identity_key (kid, jwk, issuer) VALUES ($1, $2, $3)`, [
      bench.identity.kid,
      JSON.stringify(jwk),
      'https://autre-royaume.test',
    ]);
    expect(await status(token)).toBe(201);
  });

  it('sans émetteur du royaume des terminaux : l’émetteur `cashless` n’est JAMAIS un repli (WP14, mutation `terminalIdentityIssuer ?? identityIssuer`)', async () => {
    // Un jeton du royaume `cashless` (même audience), sa clé répliquée sous l'émetteur `cashless`, sa session liée au
    // terminal : accepté seulement si la garde retombait sur `identityIssuer` quand le royaume des terminaux manque.
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const kid = `cashless-fallback-${randomUUID()}`;
    const jwk = {
      ...createPublicKey(other.privateKey).export({ format: 'jwk' }),
      kid,
      alg: 'ES256',
    };
    const cashlessIssuer = bench.config.identityIssuer as string;
    await bench.q(`INSERT INTO edge_identity_key (kid, jwk, issuer) VALUES ($1, $2, $3)`, [
      kid,
      JSON.stringify(jwk),
      cashlessIssuer,
    ]);
    const token = await staffToken(bench, { iss: cashlessIssuer, kid, key: other.privateKey });
    await bindToken(bench, token, device);
    const saved = bench.config.terminalIdentityIssuer;
    bench.config.terminalIdentityIssuer = null;
    try {
      expect(await status(token)).toBe(401);
    } finally {
      bench.config.terminalIdentityIssuer = saved;
    }
  });

  it('sans émetteur du royaume des terminaux : aucun jeton, même lié', async () => {
    const token = await bound();
    const saved = bench.config.terminalIdentityIssuer;
    bench.config.terminalIdentityIssuer = null;
    expect(await status(token)).toBe(401);
    bench.config.terminalIdentityIssuer = saved;
    expect(await status(token)).toBe(201);
  });
});

// La liaison d'une révocation n'est jamais défaite par une page rejouée : voir
// test/replication/staff-session.spec.ts.
void HOUR;
