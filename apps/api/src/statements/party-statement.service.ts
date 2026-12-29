// Relevé d'une partie pour un événement (route 16, FR-022). Source de vérité : les écritures (`posting`) ; jamais
// `closing_step.summary`. Lecture seule, sous la RLS du prestataire. Convention de signe : montant du point de vue de
// la partie, crédit positif (`-posting.amount`) ; le solde est la somme des montants (colonne `balance` du CSV).
// `closing_balance` (facultatif au contrat) n'est PAS servi en JSON : sur les comptes chauds (commissions, taxes,
// commerçants) il exige de sommer toutes les écritures (35 à 45 ms par compte de 100 000 écritures, 2,2 s au 95e
// centile pour l'organisateur à 20 relevés simultanés), ce que NFR-004 ne permet pas sans index couvrant
// (`posting (account_id) INCLUDE (amount)`, une migration hors de ce lot) : point soumis au porteur.
// Une ligne = une écriture sur un compte de la partie. Le libellé est la catégorie (`statement-categories.ts`), jamais
// la note libre de l'écriture (elle peut nommer un festivalier) ; pour l'organisateur, le prestataire et la plateforme,
// le nom du commerçant s'ajoute quand la transaction n'en concerne qu'un.
import { Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../audit/audit.service';
import type { CsvColumn } from '../common/csv';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { mergeSorted, writeCsvInChunks } from './chunked-csv';
import { amountJson } from '../closing/closing-steps.dto';
import { categoryOf } from './statement-categories';
import type { PartyKind } from './party-statement-scope';

export interface StatementEventRow {
  id: string;
  operator_id: string;
  organizer_id: string;
  currency: string;
}

export interface StatementLineDto {
  transaction_id: string;
  occurred_at: string;
  type: string;
  label: string;
  amount: number;
}

export interface PartyStatementDto {
  party_kind: PartyKind;
  party_id?: string;
  event_id: string;
  currency: string;
  data: StatementLineDto[];
  next_cursor: string | null;
  has_more: boolean;
}

interface PartyAccount {
  id: string;
  purpose: string;
  /** Grand livre à portée organisateur : les écritures sont filtrées sur l'événement de la transaction. */
  org_scope: boolean;
  /** Compte d'un commerçant interne : seules les ventes et annulations sans règle de frais (« Ventes internes »). */
  sales_only?: boolean;
}

interface LineRow {
  posting_id: string;
  transaction_id: string;
  occurred_at: Date;
  type: string;
  purpose: string;
  fee: boolean;
  amount: string;
  counterparty: string | null;
  /** Signe du net dû au commerçant si la ligne vient d'une compensation (ADR-444), sinon `null`. */
  compensation: number | null;
}

const CSV_COLUMNS: readonly CsvColumn[] = [
  { key: 'occurred_at', header: 'occurred_at', kind: 'text' },
  { key: 'type', header: 'type', kind: 'text' },
  { key: 'label', header: 'label', kind: 'text' },
  { key: 'amount', header: 'amount', kind: 'number' },
  { key: 'balance', header: 'balance', kind: 'number' },
];

/** Curseur : numéro de la dernière écriture rendue (ordre d'écriture au grand livre, croissant). */
interface Cursor {
  i: string;
}

export function parseCursor(raw: string | undefined): Cursor | null {
  if (raw === undefined || raw === '') return null;
  const bad = () =>
    new ProblemException('VALIDATION_FAILED', {
      status: 400,
      detail: 'cursor : curseur invalide.',
    });
  if (raw.length > 128) throw bad();
  try {
    const value = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    if (typeof value.i === 'string' && /^[0-9]{1,18}$/.test(value.i)) return { i: value.i };
  } catch {
    // illisible : refusé ci-dessous
  }
  throw bad();
}

const encodeCursor = (row: LineRow): string =>
  Buffer.from(JSON.stringify({ i: row.posting_id })).toString('base64url');

/** Relevé du commerçant : libellé d'une compensation selon le signe de son net (ADR-444). */
export const COMPENSATION_LABEL = 'Compensation après versement, à payer hors système';
const COMPENSATION_NIL_LABEL = 'Compensation après versement, rien à payer';
const COMPENSATION_OWED_LABEL =
  'Compensation après versement, net dû par le commerçant hors système';
/** Autres parties : catégorie ordinaire, aucun ordre de paiement. */
const COMPENSATION_MENTION = ' (compensation, sans ordre de paiement)';

function compensationLabel(sign: number): string {
  if (sign > 0) return COMPENSATION_LABEL;
  return sign === 0 ? COMPENSATION_NIL_LABEL : COMPENSATION_OWED_LABEL;
}

/**
 * Une ligne d'annulation prend la nature (commission ou non) de la ligne qu'elle annule (SPEC §5.3,
 * inverse exact) : l'API ne recopie pas `fee_rule_id`, la passerelle si, et la lecture ignore celui
 * de l'annulation. La base garantit les comptes et les montants, pas l'ordre : parmi les lignes d'un
 * même compte et d'un même montant, les n premières (`line_no`) sont les commissions, n étant leur
 * nombre sur la vente. Ces lignes ne diffèrent que par leur rang : les montants par catégorie sont
 * exacts. `r` est l'écriture annulée, `v` celle que `r` annulait (annulation d'une annulation : la
 * vente est alors `v`, de même signe). Au-delà, aucune route ne le permet (seule une vente
 * s'annule) : pas de récursion. Deux sous-requêtes et non un `coalesce` : sous la RLS, seule une
 * égalité directe atteint l'index de l'écriture, sinon tout le compte est relu à chaque ligne. Seul
 * un compte de commerçant lit la nature (`$1`). `OFFSET 0` : la nature est calculée une fois par
 * ligne, pas recopiée dans le filtre et dans la colonne.
 */
const FEE_SQL = `CASE WHEN t.type::text = 'REVERSAL' AND $1::text = 'MERCHANT' THEN
  (SELECT count(*) FROM posting s
    WHERE s.transaction_id = p.transaction_id AND s.line_no <= p.line_no
      AND s.account_id = p.account_id AND s.amount = p.amount)
  <= (SELECT count(*) FROM posting x
       WHERE x.transaction_id = r.id AND v.id IS NULL AND x.fee_rule_id IS NOT NULL
         AND x.account_id = p.account_id AND x.amount = -p.amount)
   + (SELECT count(*) FROM posting y
       WHERE y.transaction_id = v.id AND y.fee_rule_id IS NOT NULL
         AND y.account_id = p.account_id AND y.amount = p.amount)
  ELSE p.fee_rule_id IS NOT NULL END`;

/** Lignes d'un compte après `$3`, dans l'ordre d'écriture ; `$6` nul : toutes. */
const LINES_SQL = `SELECT p.id::text AS posting_id, p.transaction_id, t.occurred_at, t.type::text AS type,
        $1::text AS purpose, n.fee, (-p.amount)::text AS amount,
        NULL::text AS counterparty,
        (SELECT sign(c.merchant_amount)::int FROM anomaly_resolution_compensation c
          WHERE c.transaction_id = p.transaction_id) AS compensation
   FROM posting p
   JOIN journal_transaction t ON t.id = p.transaction_id AND t.ledger_id = p.ledger_id
   LEFT JOIN journal_transaction r ON r.id = t.reverses_id
   LEFT JOIN journal_transaction v ON v.id = r.reverses_id
  CROSS JOIN LATERAL (SELECT ${FEE_SQL} AS fee OFFSET 0) n
  WHERE p.account_id = $2 AND p.id > $3::bigint AND ($4::boolean IS NOT TRUE OR t.event_id = $5)
    AND ($7::boolean IS NOT TRUE OR (NOT n.fee AND t.type::text IN ('PURCHASE', 'REVERSAL')))
  ORDER BY p.id LIMIT $6::bigint`;

const linesValues = (
  account: PartyAccount,
  event: StatementEventRow,
  after: Cursor | null,
  limit: number | null,
): unknown[] => [
  account.purpose,
  account.id,
  after?.i ?? '0',
  account.org_scope,
  event.id,
  limit,
  account.sales_only === true,
];

/** La compilation à la volée coûtait plus d'une seconde sur 66 000 lignes, sans rien accélérer. */
const NO_JIT_SQL = 'SET LOCAL jit = off';

/** Lignes rendues par un curseur à la fois : le pilote ne décode jamais tout le relevé d'un bloc. */
export const CSV_FETCH_ROWS = 2000;

/** `posting.id` en texte, entier positif sans zéro de tête : la plus courte est la plus petite. */
const writtenBefore = (a: LineRow, b: LineRow): boolean =>
  a.posting_id.length === b.posting_id.length
    ? a.posting_id < b.posting_id
    : a.posting_id.length < b.posting_id.length;

@Injectable()
export class PartyStatementService {
  constructor(private readonly audit: AuditService) {}

  /** Événement du prestataire (RLS) ; inconnu ou d'un autre prestataire : `404`. */
  async event(client: TxClient, eventId: string): Promise<StatementEventRow> {
    const { rows } = await client.query<StatementEventRow>(
      `SELECT id, operator_id, organizer_id, currency::text AS currency FROM event WHERE id = $1`,
      [eventId],
    );
    if (!rows[0]) throw new ProblemException('NOT_FOUND');
    return { ...rows[0], currency: rows[0].currency.trim() };
  }

  async participates(client: TxClient, eventId: string, merchantId: string): Promise<boolean> {
    const { rowCount } = await client.query(
      `SELECT 1 FROM merchant_participation WHERE event_id = $1 AND merchant_id = $2`,
      [eventId, merchantId],
    );
    return rowCount === 1;
  }

  async accounts(
    client: TxClient,
    kind: PartyKind,
    event: StatementEventRow,
    partyId: string | null,
  ): Promise<PartyAccount[]> {
    // Comptes de la partie dans le grand livre de l'événement (ou, à portée organisateur, de l'organisateur : les
    // écritures sont alors filtrées sur l'événement de la transaction, `org_scope`).
    const head = `SELECT a.id, a.purpose, (l.scope_type = 'ORGANIZER') AS org_scope FROM account a
        JOIN ledger l ON l.id = a.ledger_id
         AND ((l.scope_type = 'EVENT' AND l.scope_id = $1)
           OR (l.scope_type = 'ORGANIZER' AND l.scope_id = $2))`;
    const values: unknown[] = [event.id, event.organizer_id];
    let where: string;
    switch (kind) {
      case 'MERCHANT':
        values.push(partyId);
        where = `a.purpose = 'MERCHANT' AND a.participation_id IN
          (SELECT mp.id FROM merchant_participation mp WHERE mp.event_id = $1 AND mp.merchant_id = $3)`;
        break;
      case 'ORGANIZER':
        values.push(partyId);
        where = `a.owner_party_id = $3 AND left(a.purpose, 4) = 'ORG_'`;
        break;
      case 'OPERATOR':
        values.push(event.operator_id);
        where = `a.owner_party_id = $3 AND left(a.purpose, 4) = 'OPE_'`;
        break;
      case 'PLATFORM':
        where = `left(a.purpose, 4) = 'PLT_'`;
        break;
    }
    const { rows } = await client.query<PartyAccount>(
      `${head} WHERE ${where} ORDER BY a.id`,
      values,
    );
    if (kind !== 'ORGANIZER') return rows;
    // « Ventes internes » : comptes des participations INTERNAL des commerçants de CET événement (donc de cet
    // organisateur, l'événement étant le sien) ; jamais un commerçant EXTERNAL ni un autre événement.
    const internal = await client.query<PartyAccount>(
      `SELECT a.id, a.purpose, false AS org_scope, true AS sales_only FROM account a
         JOIN ledger l ON l.id = a.ledger_id AND l.scope_type = 'EVENT' AND l.scope_id = $1
         JOIN merchant_participation mp ON mp.id = a.participation_id
        WHERE a.purpose = 'MERCHANT' AND mp.event_id = $1 AND mp.link_type = 'INTERNAL'
          AND mp.payout_to = $2
        ORDER BY a.id`,
      [event.id, event.organizer_id],
    );
    return [...rows, ...internal.rows];
  }

  /**
   * Lignes dans l'ordre d'écriture après `after` ; `limit` absent : toutes. Une requête par compte, avec le numéro de
   * compte en valeur (le plan suit l'index (compte, écriture) même pour un compte sans écriture : une requête
   * unique en jointure latérale parcourait toute la table des écritures pour ces comptes), puis fusion par numéro.
   */
  private async lines(
    client: TxClient,
    kind: PartyKind,
    event: StatementEventRow,
    partyId: string | null,
    after: Cursor | null,
    limit: number | null,
  ): Promise<LineRow[]> {
    const merged: LineRow[] = [];
    await client.query(NO_JIT_SQL);
    for (const account of await this.accounts(client, kind, event, partyId)) {
      const { rows } = await client.query<LineRow>(
        LINES_SQL,
        linesValues(account, event, after, limit),
      );
      merged.push(...rows);
    }
    merged.sort((x, y) => (BigInt(x.posting_id) < BigInt(y.posting_id) ? -1 : 1));
    const rows = limit === null ? merged : merged.slice(0, limit);
    if (kind !== 'MERCHANT') await this.counterparties(client, rows);
    return rows;
  }

  /** Nom du commerçant quand la transaction n'en concerne qu'un (organisateur, prestataire, plateforme). */
  private async counterparties(client: TxClient, rows: LineRow[]): Promise<void> {
    if (rows.length === 0) return;
    const { rows: names } = await client.query<{ transaction_id: string; name: string }>(
      `SELECT q.transaction_id, min(mp.legal_name) AS name
         FROM posting q
         JOIN account qa ON qa.id = q.account_id
         JOIN merchant_participation pa ON pa.id = qa.participation_id
         JOIN party mp ON mp.id = pa.merchant_id
        WHERE q.transaction_id = ANY($1::uuid[])
        GROUP BY q.transaction_id HAVING count(DISTINCT pa.merchant_id) = 1`,
      [[...new Set(rows.map((r) => r.transaction_id))]],
    );
    const byTransaction = new Map(names.map((n) => [n.transaction_id, n.name]));
    for (const row of rows) row.counterparty = byTransaction.get(row.transaction_id) ?? null;
  }

  private label(kind: PartyKind, row: LineRow): string {
    let category: string;
    // Justificatif (ADR-444) : seul le commerçant est réglé hors du système.
    if (row.compensation !== null && kind === 'MERCHANT') {
      category = compensationLabel(row.compensation);
    } else {
      category = categoryOf(kind, { purpose: row.purpose, type: row.type, fee: row.fee });
      if (row.compensation !== null) category += COMPENSATION_MENTION;
    }
    return row.counterparty ? `${category} — ${row.counterparty}` : category;
  }

  private dto(kind: PartyKind, row: LineRow): StatementLineDto {
    return {
      transaction_id: row.transaction_id,
      occurred_at: row.occurred_at.toISOString(),
      type: row.type,
      label: this.label(kind, row),
      amount: amountJson(BigInt(row.amount)),
    };
  }

  /** JSON paginé (`limit` lignes, curseur stable sur (écriture) : ni doublon ni trou). */
  async page(
    client: TxClient,
    kind: PartyKind,
    event: StatementEventRow,
    partyId: string | null,
    page: { after: Cursor | null; limit: number },
  ): Promise<PartyStatementDto> {
    const rows = await this.lines(client, kind, event, partyId, page.after, page.limit + 1);
    const hasMore = rows.length > page.limit;
    const shown = rows.slice(0, page.limit);
    const last = shown[shown.length - 1];
    return {
      party_kind: kind,
      ...(partyId ? { party_id: partyId } : {}),
      event_id: event.id,
      currency: event.currency,
      data: shown.map((row) => this.dto(kind, row)),
      next_cursor: hasMore && last ? encodeCursor(last) : null,
      has_more: hasMore,
    };
  }

  /**
   * Toutes les lignes, pour le CSV : une suite triée par compte, lue par curseur (l'instantané du
   * curseur : ni trou ni doublon). La mise en forme (`formatCsv`) se fait ensuite, sans connexion.
   */
  async csvRows(
    client: TxClient,
    kind: PartyKind,
    event: StatementEventRow,
    partyId: string | null,
    fetchRows: number = CSV_FETCH_ROWS,
  ): Promise<LineRow[][]> {
    const runs: LineRow[][] = [];
    await client.query(NO_JIT_SQL);
    for (const account of await this.accounts(client, kind, event, partyId)) {
      await client.query(
        `DECLARE statement_lines NO SCROLL CURSOR FOR ${LINES_SQL}`,
        linesValues(account, event, null, null),
      );
      const run: LineRow[] = [];
      for (;;) {
        const { rows } = await client.query<LineRow>(`FETCH ${fetchRows} FROM statement_lines`);
        if (kind !== 'MERCHANT') await this.counterparties(client, rows);
        run.push(...rows);
        if (rows.length < fetchRows) break;
      }
      await client.query('CLOSE statement_lines');
      runs.push(run);
    }
    return runs;
  }

  /** CSV complet avec le solde courant ; mêmes montants que le JSON. */
  async formatCsv(kind: PartyKind, runs: LineRow[][]): Promise<{ text: string; lines: number }> {
    const rows = await mergeSorted(runs, writtenBefore);
    let balance = 0n;
    const text = await writeCsvInChunks(
      rows,
      (row) => {
        balance += BigInt(row.amount);
        return {
          occurred_at: row.occurred_at.toISOString(),
          type: row.type,
          label: this.label(kind, row),
          amount: amountJson(BigInt(row.amount)),
          balance: amountJson(balance),
        };
      },
      CSV_COLUMNS,
    );
    return { text, lines: rows.length };
  }

  /** Trace d'un relevé exporté en CSV (FR-024) : auteur, partie, événement, nombre de lignes ; aucun montant. */
  recordCsvExport(
    client: TxClient,
    audit: AuditContext,
    event: StatementEventRow,
    kind: PartyKind,
    partyId: string | null,
    lines: number,
    view?: 'ARTICLES',
  ): Promise<void> {
    return this.audit.record(client, {
      ...audit,
      operatorId: event.operator_id,
      action: 'PARTY_STATEMENT_EXPORTED',
      objectType: 'event',
      objectId: event.id,
      after: { party_kind: kind, party_id: partyId, lines, ...(view ? { view } : {}) },
    });
  }
}
