// Route 16 `getPartyStatement` : relevé d'une partie pour un événement, JSON paginé ou CSV (mission 9b, WP13).
// `getMerchantArticleStatement` : le commerçant par article et par taux (mission AL, WP16).
// Périmètre : `party-statement-scope.ts` (liste figée). Lecture seule ; `Idempotency-Key` sans objet.
import { Controller, Get, Param, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { invalid, isUuid, requireUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { clientGone, HeavyStatementLimit, statementKey } from './heavy-statement-limit';
import { MerchantArticleStatementService } from './merchant-article-statement.service';
import { assertStatementRole, authorizeStatement } from './statement-access';
import { ALL_STATEMENT_ROLES, isPartyKind, STATEMENT_ROLES } from './party-statement-scope';
import { parseCursor, PartyStatementService } from './party-statement.service';

function parseLimit(raw: string | undefined): number {
  if (raw === undefined || raw === '') return 50;
  const limit = Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 200)
    throw invalid('limit : entier de 1 à 200 attendu.');
  return limit;
}

function sendCsv(res: Response, filename: string): void {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
}

@Controller('operators/:operator_id/events/:event_id/statements')
export class PartyStatementController {
  constructor(
    private readonly access: TenantAccess,
    private readonly statements: PartyStatementService,
    private readonly articles: MerchantArticleStatementService,
    private readonly heavy: HeavyStatementLimit,
  ) {}

  // Déclarée avant `:party_kind`, qui capterait sinon ce chemin.
  @Get('merchant-articles')
  async merchantArticles(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('event_id') eventId: string,
    @Query('party_id') rawPartyId?: string,
    @Query('format') format?: string,
  ) {
    const actor = this.access.actor(req, STATEMENT_ROLES.MERCHANT);
    assertStatementRole(actor, 'MERCHANT');
    if (format !== undefined && format !== 'json' && format !== 'csv')
      // Le contrat déclare `422` pour cette route.
      throw new ProblemException('VALIDATION_FAILED', {
        status: 422,
        detail: 'format : json ou csv.',
      });
    if (rawPartyId !== undefined && !isUuid(rawPartyId)) throw new ProblemException('NOT_FOUND');
    const id = requireUuid(eventId);
    const gone = clientGone(res);
    const authorize = (client: TxClient) =>
      authorizeStatement(this.statements, client, actor, 'MERCHANT', rawPartyId ?? null, id);
    // Droits avant l'attente : un refus ne dépend jamais de l'affluence, et l'attente se fait sans
    // connexion. Le calcul peut être partagé : chacun passe ses contrôles et signe son export.
    const { event, partyId } = await this.access.read(actor, authorize);
    const view = 'ARTICLES';
    const key = statementKey({
      operatorId: actor.operatorId,
      eventId: event.id,
      kind: 'MERCHANT',
      partyId,
      format: format === 'csv' ? 'csv' : 'json',
      view,
    });
    const statement = await this.heavy.run(key, gone, () =>
      this.access.read(actor, (client) => this.articles.read(client, event, partyId!)),
    );
    if (!statement) return undefined;
    const csv = format === 'csv' ? this.articles.csv(statement) : null;
    // Droits relus après l'attente ; l'export est tracé avant que le fichier parte.
    await this.access.read(actor, async (client) => {
      await authorize(client);
      if (csv === null) return;
      await this.statements.recordCsvExport(
        client,
        actor.audit,
        event,
        'MERCHANT',
        partyId,
        statement.data.length,
        view,
      );
    });
    if (csv === null) return statement;
    sendCsv(res, `statement-merchant-articles-${event.id}.csv`);
    return csv;
  }

  @Get(':party_kind')
  async get(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('event_id') eventId: string,
    @Param('party_kind') rawKind: string,
    @Query('party_id') rawPartyId?: string,
    @Query('format') format?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, ALL_STATEMENT_ROLES);
    // Nature inconnue : même réponse qu'un chemin inexistant.
    if (!isPartyKind(rawKind)) throw new ProblemException('NOT_FOUND');
    assertStatementRole(actor, rawKind);
    if (format !== undefined && format !== 'json' && format !== 'csv')
      throw invalid('format : json ou csv.');
    if (rawPartyId !== undefined && !isUuid(rawPartyId)) throw new ProblemException('NOT_FOUND');
    const page = { after: parseCursor(cursor), limit: parseLimit(limit) };
    const id = requireUuid(eventId);
    const authorize = (client: TxClient) =>
      authorizeStatement(this.statements, client, actor, rawKind, rawPartyId ?? null, id);
    if (format !== 'csv')
      return this.access.read(actor, async (client) => {
        const { event, partyId } = await authorize(client);
        return this.statements.page(client, rawKind, event, partyId, page);
      });
    // CSV complet : calcul lourd, droits avant l'attente (voir `merchantArticles`).
    const gone = clientGone(res);
    const { event, partyId } = await this.access.read(actor, authorize);
    const key = statementKey({
      operatorId: actor.operatorId,
      eventId: event.id,
      kind: rawKind,
      partyId,
      format: 'csv',
      view: 'LINES',
    });
    const csv = await this.heavy.run(key, gone, async () => {
      const runs = await this.access.read(actor, (client) =>
        this.statements.csvRows(client, rawKind, event, partyId),
      );
      // Mise en forme sans connexion ; la place reste tenue.
      return this.statements.formatCsv(rawKind, runs);
    });
    if (!csv) return undefined;
    // L'export est tracé, au nom de chaque demandeur, avant que le fichier parte.
    await this.access.read(actor, async (client) => {
      await authorize(client);
      await this.statements.recordCsvExport(
        client,
        actor.audit,
        event,
        rawKind,
        partyId,
        csv.lines,
      );
    });
    sendCsv(res, `statement-${rawKind.toLowerCase()}-${event.id}.csv`);
    return csv.text;
  }
}
