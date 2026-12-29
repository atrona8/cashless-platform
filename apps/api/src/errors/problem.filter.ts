// Filtre global : toute erreur devient une réponse application/problem+json (SPECIFICATION §10.1, research R-04).
// Le message d'une erreur SQL n'atteint jamais le client : il est journalisé côté serveur avec le X-Request-Id.
// `resolveProblem`, `problemBody` et `logProblem` sont aussi utilisés par l'idempotence (WP11), qui enregistre la
// réponse d'erreur 4xx telle que ce filtre l'aurait produite.
import {
  Catch,
  HttpException,
  Inject,
  Optional,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { ProblemCode } from '@cashless/contracts';
import type { Request, Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../config/config';
import { EdgeConflictEnricher } from '../debit-authority/edge-conflict';
import { messageFor, pickLanguage } from '../http/language';
import { requestIdOf } from '../http/request-id.middleware';
import { ProblemException } from './problem';
import { redactSecrets } from './redact';
import { SQLSTATE_DETAILS, SQLSTATE_REASONS, isSqlError, mapSqlState } from './sqlstate-map';

export const PROBLEM_CONTENT_TYPE = 'application/problem+json';

export interface ResolvedProblem {
  code: ProblemCode;
  status: number;
  detail?: string;
  extensions?: Record<string, unknown>;
  headers?: Record<string, string>;
}

export interface ProblemBody {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: ProblemCode;
  instance: string;
  /** Membres d'extension (RFC 9457). */
  [extension: string]: unknown;
}

export function resolveProblem(error: unknown): ResolvedProblem {
  if (error instanceof ProblemException) {
    return {
      code: error.code,
      status: error.status,
      detail: error.detail,
      extensions: error.extensions,
      headers: error.headers,
    };
  }
  if (isSqlError(error))
    return {
      ...mapSqlState(error.code, error.constraint),
      detail: SQLSTATE_DETAILS[error.code],
      ...(error.code in SQLSTATE_REASONS
        ? { extensions: { reason: SQLSTATE_REASONS[error.code] } }
        : {}),
    };
  if (error instanceof HttpException) {
    const status = error.getStatus();
    if (status === 404) return { code: 'NOT_FOUND', status };
    if (status === 400 || status === 413 || status === 415 || status === 422)
      return { code: 'VALIDATION_FAILED', status: status === 422 ? 422 : 400 };
    if (status === 401) return { code: 'UNAUTHENTICATED', status };
    if (status === 403) return { code: 'FORBIDDEN', status };
    if (status === 429) return { code: 'RATE_LIMITED', status };
  }
  return { code: 'INTERNAL_ERROR', status: 500 };
}

export function problemBody(
  problem: ResolvedProblem,
  req: Request,
  config: AppConfig,
): ProblemBody {
  const message = messageFor(problem.code, pickLanguage(req.header('Accept-Language')));
  return {
    // Les extensions ne remplacent jamais un membre standard.
    ...problem.extensions,
    type: `${config.problemTypeBase}${problem.code}`,
    title: message.title,
    status: problem.status,
    detail: problem.detail ?? message.detail,
    code: problem.code,
    instance: requestIdOf(req),
  };
}

/** Journal serveur des erreurs 5xx et SQL (le client ne reçoit que le code). */
export function logProblem(error: unknown, problem: ResolvedProblem, req: Request): void {
  if (problem.status < 500 && !isSqlError(error)) return;
  process.stderr.write(
    `${JSON.stringify({
      time: new Date().toISOString(),
      level: 'error',
      requestId: requestIdOf(req),
      code: problem.code,
      sqlstate: isSqlError(error) ? error.code : undefined,
      // Mission 5b (T037) : aucun PIN, empreinte ni jeton dans le journal (redact.ts).
      message: redactSecrets(error instanceof Error ? error.message : String(error)),
    })}\n`,
  );
}

@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly edgeConflicts?: EdgeConflictEnricher;

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Optional() moduleRef?: ModuleRef,
  ) {
    if (moduleRef) this.edgeConflicts = new EdgeConflictEnricher(moduleRef);
  }

  async catch(error: unknown, host: ArgumentsHost): Promise<void> {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const problem = await this.withEdgeConflict(resolveProblem(error), req);
    logProblem(error, problem, req);
    for (const [name, value] of Object.entries(problem.headers ?? {})) res.setHeader(name, value);
    res
      .status(problem.status)
      .type(PROBLEM_CONTENT_TYPE)
      .send(JSON.stringify(problemBody(problem, req, this.config)));
  }

  /**
   * T049 (WP11) : `409 DEBIT_AUTHORITY_EDGE` complété de `edge_base_url` et `authority_epoch` (edge-routes.md).
   * Un seul point d'accroche pour tous les chemins de débit ; sans certitude sur le grand livre, corps inchangé.
   */
  private async withEdgeConflict(problem: ResolvedProblem, req: Request): Promise<ResolvedProblem> {
    if (
      problem.code !== 'DEBIT_AUTHORITY_EDGE' ||
      !this.edgeConflicts ||
      problem.extensions?.authority_epoch !== undefined
    )
      return problem;
    const extra = await this.edgeConflicts.extensionsFor(req);
    if (!extra) return problem;
    return { ...problem, extensions: { ...problem.extensions, ...extra, retryable: true } };
  }
}
