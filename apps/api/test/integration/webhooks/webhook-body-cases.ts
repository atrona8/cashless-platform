// Intégration : lecture du corps propre à la route des notifications (mission AL, lot WP14 ;
// ADR-435, précision du 28/12/2026 ; SPEC §11.1). Cas joués DANS `rejections.spec.ts`. Les codes de
// réponse sont ceux relevés avant la correction, sauf le corps de plus de 100 Kio (500 -> 413).
import { randomUUID } from 'node:crypto';
import type { ClientRequest, OutgoingHttpHeaders } from 'node:http';
import { request } from 'node:https';
import { brotliCompressSync, deflateSync, gzipSync } from 'node:zlib';
import { signFakeNotification } from '../../../src/psp/fake/fake-notification-signer';
import { RejectedBodies } from '../../../src/webhooks/rejected-body';
import { isPspWebhookRoute, WEBHOOK_READ_MAX_BYTES } from '../../../src/webhooks/webhook-body';
import { ownerRows } from '../../support/media-fixtures';
import type { WebhookWorld } from './webhook-fixtures';

const JSON_TYPE = { 'content-type': 'application/json' };
const FORM_TYPE = { 'content-type': 'application/x-www-form-urlencoded' };

interface Answer {
  status: number;
  code: unknown;
}

export function describeWebhookBody(world: () => WebhookWorld): void {
  describe('corps lu par la route des notifications (ADR-435)', () => {
    let w: WebhookWorld;
    let config: string;
    let bodies: RejectedBodies;
    let settled: Promise<void>[] = [];

    beforeAll(async () => {
      w = world();
      config = (await w.p.topup()).row.configurationId;
      bodies = w.p.sw.api.app.get(RejectedBodies, { strict: false });
    });
    beforeEach(() => {
      settled = [];
      const original = bodies.keep.bind(bodies);
      jest.spyOn(bodies, 'keep').mockImplementation((...args) => {
        const done = original(...args);
        settled.push(done);
        return done;
      });
    });
    afterEach(() => jest.restoreAllMocks());

    /** Attend la mise en file puis l'écriture (elles suivent la réponse). */
    async function written(count = 1): Promise<void> {
      for (let i = 0; i < 500 && settled.length < count; i += 1)
        await new Promise((resolve) => setTimeout(resolve, 10));
      expect(settled).toHaveLength(count);
      await Promise.all(settled);
    }

    function open(
      headers: OutgoingHttpHeaders,
      path: string,
    ): { req: ClientRequest; answer: Promise<Answer> } {
      const url = new URL(`${w.p.sw.api.baseUrl}${path}`);
      let req!: ClientRequest;
      const answer = new Promise<Answer>((resolve, reject) => {
        req = request(
          {
            host: url.hostname,
            port: url.port,
            path: url.pathname,
            method: 'POST',
            headers,
            ca: w.p.sw.api.tls.serverCaPem,
            servername: url.hostname,
            agent: false,
          },
          (res) => {
            let text = '';
            res.on('data', (chunk: Buffer) => (text += chunk.toString()));
            res.on('end', () =>
              resolve({
                status: res.statusCode ?? 0,
                code: (JSON.parse(text || '{}') as { code?: unknown }).code,
              }),
            );
          },
        );
        req.on('error', reject);
      });
      return { req, answer };
    }

    function send(
      body: Buffer | string,
      headers: OutgoingHttpHeaders = JSON_TYPE,
      options: { chunked?: boolean; path?: string } = {},
    ): Promise<Answer> {
      const bytes = Buffer.from(body);
      const { req, answer } = open(
        options.chunked ? headers : { ...headers, 'content-length': bytes.length },
        options.path ?? `/webhooks/wave/${config}`,
      );
      if (options.chunked) req.write(bytes);
      req.end(options.chunked ? undefined : bytes);
      return answer;
    }

    const kept = (marker: string) =>
      ownerRows<{ reason: string; body: Buffer; body_size: number; bucket: string }>(
        `SELECT reason, body, body_size, bucket FROM psp_rejected_body
          WHERE position(convert_to($1, 'UTF8') IN body) > 0`,
        [marker],
      );

    const counted = async (reason: string): Promise<number> => {
      const [row] = await ownerRows<{ n: number }>(
        `SELECT coalesce(sum(count), 0)::int AS n FROM psp_webhook_rejection
          WHERE reason = $1 AND (operator_id = $2 OR operator_id IS NULL)`,
        [reason, w.p.op],
      );
      return row!.n;
    };

    /** Refus attendu : réponse, compteur et contenu gardé. */
    async function refused(
      send_: () => Promise<Answer>,
      marker: string,
      answer: Answer,
      reason: string,
    ) {
      const before = await counted(reason);
      expect(await send_()).toEqual(answer);
      await written();
      expect((await counted(reason)) - before).toBe(1);
      const rows = await kept(marker);
      expect(rows.map((r) => [r.reason, r.bucket])).toEqual([[reason, config]]);
      return rows[0]!;
    }

    const MALFORMED = { status: 400, code: 'VALIDATION_FAILED' };
    const TOO_LARGE = { status: 413, code: 'PAYLOAD_TOO_LARGE' };
    const INTERNAL = { status: 500, code: 'INTERNAL_ERROR' };
    const UNSIGNED = { status: 401, code: 'WEBHOOK_SIGNATURE_INVALID' };

    it.each([
      ['JSON invalide', (m: string) => `{"m":"${m}",`, JSON_TYPE, MALFORMED],
      ['JSON scalaire', (m: string) => `"${m}"`, JSON_TYPE, MALFORMED],
      ['octet-stream', (m: string) => m, { 'content-type': 'application/octet-stream' }, MALFORMED],
      ['texte', (m: string) => m, { 'content-type': 'text/plain' }, MALFORMED],
      [
        'multipart',
        (m: string) => `--b\r\n\r\n${m}\r\n--b--`,
        { 'content-type': 'multipart/form-data; boundary=b' },
        MALFORMED,
      ],
      ['sans type', (m: string) => `{"m":"${m}"}`, {}, UNSIGNED],
      [
        'jeu de caractères refusé',
        (m: string) => `{"m":"${m}"}`,
        { 'content-type': 'application/json; charset=latin1' },
        INTERNAL,
      ],
      ['trop de champs', (m: string) => `m=${m}&${'a=1&'.repeat(1500)}`, FORM_TYPE, INTERNAL],
      [
        'encodage inconnu',
        (m: string) => `{"m":"${m}"}`,
        { ...JSON_TYPE, 'content-encoding': 'compress' },
        INTERNAL,
      ],
      [
        'compression illisible',
        (m: string) => `{"m":"${m}"}`,
        { ...JSON_TYPE, 'content-encoding': 'gzip' },
        INTERNAL,
      ],
    ] as const)('%s : code inchangé, compté et gardé', async (_name, make, headers, answer) => {
      const marker = `cas-${randomUUID()}`;
      const body = make(marker);
      const reason = answer === UNSIGNED ? 'SIGNATURE_MISSING' : 'BODY_MALFORMED';
      const row = await refused(() => send(body, headers), marker, answer, reason);
      expect(row.body.toString()).toBe(body);
    });

    it.each([
      ['annoncé', false, JSON_TYPE],
      ['en morceaux', true, JSON_TYPE],
      ['formulaire', false, FORM_TYPE],
      ['autre type, en morceaux', true, { 'content-type': 'application/octet-stream' }],
    ] as const)('plus de 100 Kio (%s) : 413, gardé tronqué', async (_name, chunked, headers) => {
      const marker = `geant-${randomUUID()}`;
      const body = `{"m":"${marker}","p":"${'x'.repeat(300 * 1024)}"}`;
      const row = await refused(
        () => send(body, headers, { chunked }),
        marker,
        TOO_LARGE,
        'BODY_TOO_LARGE',
      );
      expect(row.body.length).toBe(65_536);
      expect(row.body_size).toBe(WEBHOOK_READ_MAX_BYTES);
    });

    it('entre 64 et 100 Kio, JSON invalide : toujours 400', async () => {
      const marker = `moyen-${randomUUID()}`;
      const body = `{${marker}`.padEnd(80_000, 'x');
      await refused(() => send(body), marker, MALFORMED, 'BODY_MALFORMED');
    });

    it('bombe gzip : 413, au plus 100 Kio décompressés, gardés en clair', async () => {
      const marker = `bombe-${randomUUID()}`;
      const bomb = gzipSync(`{"m":"${marker}","p":"${'x'.repeat(20 * 1024 * 1024)}"}`);
      const row = await refused(
        () => send(bomb, { ...JSON_TYPE, 'content-encoding': 'gzip' }),
        marker,
        TOO_LARGE,
        'BODY_TOO_LARGE',
      );
      expect(row.body_size).toBe(WEBHOOK_READ_MAX_BYTES);
    });

    it('flux compressé qui ne rend rien : la lecture s’arrête à 100 Kio', async () => {
      const header = Buffer.from([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 0]);
      const empty = Buffer.alloc(150_000, Buffer.from([0, 0, 0, 0xff, 0xff]));
      const before = await counted('BODY_TOO_LARGE');
      const answer = await send(Buffer.concat([header, empty]), {
        ...JSON_TYPE,
        'content-encoding': 'gzip',
      });
      expect(answer).toEqual(TOO_LARGE);
      await written();
      expect((await counted('BODY_TOO_LARGE')) - before).toBe(1);
    });

    it('connexion coupée au milieu du corps : comptée et gardée', async () => {
      const marker = `coupe-${randomUUID()}`;
      const before = await counted('BODY_MALFORMED');
      const { req, answer } = open(
        { ...JSON_TYPE, 'content-length': 5000 },
        `/webhooks/wave/${config}`,
      );
      answer.catch(() => undefined);
      req.write(`{"m":"${marker}"`, () => setTimeout(() => req.destroy(), 100));
      await written();
      expect((await counted('BODY_MALFORMED')) - before).toBe(1);
      expect(await kept(marker)).toHaveLength(1);
    });

    it.each([
      ['en morceaux', (b: Buffer) => b, {}, true],
      ['gzip', gzipSync, { 'content-encoding': 'gzip' }, false],
      ['deflate', deflateSync, { 'content-encoding': 'deflate' }, false],
      ['brotli', brotliCompressSync, { 'content-encoding': 'br' }, false],
    ] as const)(
      'notification signée %s : acceptée comme avant',
      async (_name, encode, extra, chunked) => {
        const topup = await w.p.topup();
        const signed = signFakeNotification({
          provider: 'WAVE',
          secret: await w.secretOf('WAVE'),
          event: w.event(topup.row, { id: `evt-${randomUUID()}` }),
        });
        const answer = await send(
          encode(signed.rawBody),
          { ...JSON_TYPE, ...signed.headers, ...extra },
          { chunked, path: `/webhooks/wave/${topup.row.configurationId}` },
        );
        expect(answer).toMatchObject({ status: 200 });
        expect(settled).toHaveLength(0);
      },
    );

    it('la lecture propre ne vaut que pour cette route : les autres sont inchangées', async () => {
      expect(isPspWebhookRoute('POST', `/v1/webhooks/wave/${config}`)).toBe(true);
      expect(isPspWebhookRoute('POST', `/V1/WEBHOOKS/wave/${config}/`)).toBe(true);
      for (const [method, path] of [
        ['GET', `/v1/webhooks/wave/${config}`],
        ['POST', '/v1/webhooks/whatsapp'],
        ['POST', `/v1/webhooks/wave/${config}/autre`],
        ['POST', '/v1/events/webhooks/wave/x'],
      ] as const)
        expect(isPspWebhookRoute(method, path)).toBe(false);
      const other = { path: '/webhooks/whatsapp' };
      expect(await send(`{"p":"${'x'.repeat(200_000)}"}`, JSON_TYPE, other)).toEqual(INTERNAL);
      expect(await send('{', JSON_TYPE, other)).toEqual(MALFORMED);
      expect(settled).toHaveLength(0);
    });
  });
}
