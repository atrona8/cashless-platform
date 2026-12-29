// Lecture du corps de la SEULE route des notifications de PSP (mission AL, lot WP14 ; ADR-435,
// précision 2 du 28/12/2026). Montée avant l'analyseur global : un corps illisible, trop gros, d'un
// autre type ou coupé est ainsi compté et gardé, jamais ignoré en silence (SPEC §11.1).
// Les octets sont lus ici, bornés, puis passés aux MÊMES analyseurs et options que Nest : ce qui
// est vérifié (`req.rawBody`) et les codes de refus ne changent pas. Seule différence : au-delà de
// 100 Kio la lecture est coupée et la réponse est `413` (c'était `500`).
// Contenu d'un inconnu : jamais journalisé. A FAIRE RELIRE PAR UNE PERSONNE.
import { PassThrough } from 'node:stream';
import * as zlib from 'node:zlib';
import type { Transform } from 'node:stream';
import type { INestApplication } from '@nestjs/common';
import express, { type NextFunction, type Request, type Response } from 'express';
import { API_PREFIX } from '../config/config';
import { ProblemException } from '../errors/problem';
import { WebhookIntake } from './webhook-intake.service';
import { runOnceAfterResponse } from './webhooks.controller';

/** Octets lus au plus, avant comme après décompression : la limite de l'analyseur JSON global. */
export const WEBHOOK_READ_MAX_BYTES = 102_400;

/** `POST /webhooks/{provider}/{psp_config_id}`, comme le routage d'Express (casse, `/` final). */
const ROUTE = new RegExp(`^/${API_PREFIX}/webhooks/([^/]+)/([^/]+)/?$`, 'i');
export const isPspWebhookRoute = (method: string, path: string): boolean =>
  method === 'POST' && ROUTE.test(path);

export type WebhookBodyRequest = Request & {
  rawBody?: Buffer;
  /** Octets reçus (décompressés), quel que soit le type : ce qui est gardé en cas de refus. */
  webhookContent?: Buffer;
};

interface ReadBody {
  bytes: Buffer;
  end: 'COMPLETE' | 'TOO_LARGE' | 'ABORTED' | 'CORRUPT';
  error?: unknown;
}

const zstd = (zlib as { createZstdDecompress?: () => Transform }).createZstdDecompress;
/** Encodages que l'analyseur d'Express sait décompresser. */
const DECODERS: Record<string, (() => Transform) | undefined> = {
  gzip: () => zlib.createGunzip(),
  deflate: () => zlib.createInflate(),
  br: () => zlib.createBrotliDecompress(),
  ...(zstd ? { zstd } : {}),
};

const encodingOf = (req: Request): string =>
  (req.headers['content-encoding'] || 'identity').toLowerCase();

/** `x-gzip` n'est pas analysé (refus, comme avant) mais décompressé : le masque doit le voir. */
const decoderFor = (encoding: string): Transform | null =>
  DECODERS[encoding === 'x-gzip' ? 'gzip' : encoding]?.() ?? null;

/** Lit le corps sans en tenir plus de `WEBHOOK_READ_MAX_BYTES` ; au-delà, le flux est coupé. */
function readBounded(req: Request): Promise<ReadBody> {
  return new Promise((resolve) => {
    const decoder = decoderFor(encodingOf(req));
    // Encodé : les octets reçus ne servent que si la décompression ne rend rien.
    const received: Buffer[] = [];
    const chunks: Buffer[] = [];
    let receivedSize = 0;
    let size = 0;
    let done = false;
    const finish = (end: ReadBody['end'], error?: unknown): void => {
      if (done) return;
      done = true;
      req.removeListener('data', onData);
      if (end !== 'COMPLETE') req.pause();
      decoder?.destroy();
      resolve({ bytes: Buffer.concat(chunks.length > 0 ? chunks : received), end, error });
    };
    const keep = (chunk: Buffer): void => {
      if (done) return;
      const room = WEBHOOK_READ_MAX_BYTES - size;
      if (chunk.length > 0 && room > 0) chunks.push(chunk.subarray(0, room));
      size += chunk.length;
      if (size > WEBHOOK_READ_MAX_BYTES) finish('TOO_LARGE');
    };
    const onData = (chunk: Buffer): void => {
      if (!decoder) return keep(chunk);
      const room = WEBHOOK_READ_MAX_BYTES - receivedSize;
      if (room > 0) received.push(chunk.subarray(0, room));
      receivedSize += chunk.length;
      // Un flux compressé qui ne rend rien ne se lit pas sans fin.
      if (receivedSize > WEBHOOK_READ_MAX_BYTES) return finish('TOO_LARGE');
      if (!decoder.writableEnded) decoder.write(chunk);
    };
    decoder?.on('data', keep);
    decoder?.on('end', () => finish('COMPLETE'));
    decoder?.on('error', (error) => finish('CORRUPT', error));
    req.on('data', onData);
    req.on('end', () => (decoder ? decoder.end() : finish('COMPLETE')));
    // Connexion coupée ou délai de requête dépassé avant la fin.
    req.on('error', () => finish('ABORTED'));
    req.on('close', () => {
      if (!req.complete) finish('ABORTED');
    });
  });
}

type Parsed = { rawBody?: Buffer; body?: unknown };

/** Les deux analyseurs de Nest (`rawBody: true`), sur les octets déjà lus. */
function parserOf(): (req: Request, res: Response, bytes: Buffer) => Promise<Parsed> {
  const verify = (req: unknown, _res: unknown, bytes: Buffer): void => {
    (req as Parsed).rawBody = bytes;
  };
  const json = express.json({ verify });
  const urlencoded = express.urlencoded({ extended: true, verify });
  return (req, res, bytes) =>
    new Promise((resolve, reject) => {
      const headers = { ...req.headers, 'content-length': String(bytes.length) };
      delete (headers as Record<string, unknown>)['transfer-encoding'];
      // Encodage pris en charge : déjà décompressé. Autre : laissé, l'analyseur le refuse.
      if (DECODERS[encodingOf(req)]) delete headers['content-encoding'];
      const copy = Object.assign(new PassThrough(), { headers }) as unknown as Request & Parsed;
      (copy as unknown as PassThrough).end(bytes);
      const done = (error?: unknown): void =>
        error ? reject(error) : resolve({ rawBody: copy.rawBody, body: copy.body });
      json(copy, res, (error?: unknown) => (error ? done(error) : urlencoded(copy, res, done)));
    });
}

/** Segment d'URL décodé comme par Express ; illisible : tel quel (aucune configuration). */
function segment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** À appeler avant l'initialisation de l'application (avant l'analyseur global de Nest). */
export function applyWebhookBody(app: INestApplication): void {
  let intake: WebhookIntake;
  try {
    intake = app.get(WebhookIntake, { strict: false });
  } catch {
    return; // Processus sans la route des notifications.
  }
  const parse = parserOf();

  const read = async (req: WebhookBodyRequest, res: Response): Promise<void> => {
    // Sans corps annoncé : rien à lire (comme les analyseurs globaux).
    const length = req.headers['content-length'];
    if (length === undefined && req.headers['transfer-encoding'] === undefined) return;
    const { bytes, end, error } = await readBounded(req);
    req.webhookContent = bytes;
    const refuse = (reason: 'BODY_TOO_LARGE' | 'BODY_MALFORMED'): Promise<void> => {
      const [, provider, configId] = ROUTE.exec(req.path)!;
      return intake.refuseUnreadable(reason, {
        providerSegment: segment(provider!),
        configId: segment(configId!),
        content: bytes,
        declaredLength: Number(length),
        ip: req.ip,
        afterResponse: (task) => runOnceAfterResponse(res, task),
      });
    };
    if (end === 'TOO_LARGE') {
      // Le reste du corps n'est pas lu : la connexion ne se réutilise pas.
      res.setHeader('Connection', 'close');
      await refuse('BODY_TOO_LARGE');
      throw new ProblemException('PAYLOAD_TOO_LARGE', { status: 413 });
    }
    if (end === 'ABORTED') {
      await refuse('BODY_MALFORMED');
      throw new ProblemException('VALIDATION_FAILED', { status: 400 });
    }
    // Compression illisible : erreur pour un type analysé (comme avant), ignorée sinon.
    if (end === 'CORRUPT') {
      if (!req.is(['application/json', 'application/x-www-form-urlencoded'])) return;
      await refuse('BODY_MALFORMED');
      throw error;
    }
    try {
      const parsed = await parse(req, res, bytes);
      req.body = parsed.body;
      if (parsed.rawBody) req.rawBody = parsed.rawBody;
    } catch (parseError) {
      await refuse('BODY_MALFORMED');
      throw parseError;
    }
  };

  app.use(function pspWebhookBody(req: Request, res: Response, next: NextFunction): void {
    if (!isPspWebhookRoute(req.method, req.path)) return next();
    read(req, res).then(() => next(), next);
  });
}
