// Lectures, export CSV et résultat des versements (mission 9b, lot WP08, T035, T037, T038 ; FR-009,
// FR-011, FR-012).
// L'IBAN et le numéro ne sortent QUE du CSV de `exportBatch` ; aucune autre lecture ne les
// sélectionne. L'API ne
// verse rien (C-003) : `confirm` SAISIT le résultat d'un paiement fait hors système
// (`enter_payout_result`), une autre personne le valide ou le refuse (ADR-397, ADR-413).
import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { Csv, type CsvRow } from '../common/csv';
import { IbanVault, IbanVaultError } from '../common/iban-vault';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { exercisedRole, resolveChain, type ScopeLink } from '../identity/scope-resolver';
import { isUuid, notFound } from '../organization/platform/platform.dto';
import type { TenantActor } from '../organization/tenant/tenant-access';
import { EntitlementService, type PayeeKind } from './entitlements';
import {
  ledgerScope,
  missingRole,
  PAYOUT_ROLES,
  readLedger,
  type BeneficiaryKind,
} from './payout-action';
import {
  decodeCursor,
  encodeCursor,
  entitlementDto,
  EXPORT_COLUMNS,
  IS_LEGAL,
  PAYOUT_COLUMNS,
  payoutDto,
  type ConfirmInput,
  type PayoutRow,
} from './payouts.dto';

interface JustificationRow {
  party_id: string;
  party_kind: PayeeKind;
  account_code: string;
  amount: string;
}

/** Aucune ligne : versement inconnu pour ce grand livre (404). */
function justificationDto(ledgerId: string, payoutId: string, rows: JustificationRow[]) {
  if (rows.length === 0) throw notFound();
  const lines = rows.map((row) => ({
    party_id: row.party_id,
    party_kind: row.party_kind,
    account_code: row.account_code,
    amount: Number(row.amount),
  }));
  return {
    ledger_id: ledgerId,
    payout_id: payoutId,
    lines,
    total: lines.reduce((sum, line) => sum + line.amount, 0),
  };
}

export interface PageOut<T> {
  data: T[];
  next_cursor: string | null;
  has_more: boolean;
}

@Injectable()
export class PayoutsService {
  constructor(
    private readonly entitlements: EntitlementService,
    private readonly audit: AuditService,
    private readonly vault: IbanVault,
  ) {}

  /**
   * Grand livre (404 si inconnu ou d'un autre prestataire) et rôle tenu sur sa portée (403 sinon).
   * Une personne de la plateforme (arrivée par `PayoutTarget`) est un `PLATFORM_ADMIN` (ADR-413) ;
   * côté prestataire, `OPERATOR_ADMIN` seul : l'organisateur n'a aucun accès (SPEC §11.4).
   */
  private async scoped(
    client: TxClient,
    actor: TenantActor,
    ledgerId: string,
  ): Promise<{ ledgerId: string; chain: ScopeLink[] }> {
    const ledger = await readLedger(client, ledgerId);
    const chain = await resolveChain(client, ledgerScope(ledger));
    const allowed =
      actor.principal.operatorId === null
        ? actor.role === 'PLATFORM_ADMIN'
        : exercisedRole(actor.principal, PAYOUT_ROLES, chain) !== undefined;
    if (!allowed) throw new ProblemException('FORBIDDEN');
    return { ledgerId: ledger.id, chain };
  }

  /**
   * Lecture d'un versement ou d'un justificatif par une personne de la plateforme (ADR-420,
   * condition d'ADR-315) : une ligne à son nom dans la chaîne du prestataire, sans montant ni destination. À
   * appeler dans la transaction qui rend la réponse : un échec du journal fait échouer la lecture.
   * Une lecture par le prestataire n'est pas journalisée.
   */
  async recordPlatformRead(
    client: TxClient,
    actor: TenantActor,
    object: { objectType: 'ledger' | 'payout'; objectId: string; ledgerId: string },
  ): Promise<void> {
    if (actor.principal.operatorId !== null) return;
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'PAYOUT_VIEWED',
      objectType: object.objectType,
      objectId: object.objectId,
      after: { ledger_id: object.ledgerId },
    });
  }

  /** Route 5 : droits nets, une page par identifiant de partie. */
  async listEntitlements(
    client: TxClient,
    actor: TenantActor,
    ledgerId: string,
    page: { cursor: string | undefined; limit: number },
  ) {
    const ledger = await this.scoped(client, actor, ledgerId);
    const after = decodeCursor(page.cursor, false)?.[1] ?? null;
    const rows = await this.entitlements.forLedger(client, ledger.ledgerId, {
      after,
      limit: page.limit + 1,
    });
    const kept = rows.slice(0, page.limit);
    const hasMore = rows.length > page.limit;
    const last = kept[kept.length - 1];
    return {
      data: kept.map(entitlementDto),
      next_cursor: hasMore && last ? encodeCursor([null, last.partyId]) : null,
      has_more: hasMore,
    };
  }

  /**
   * Justificatif du versement unique au prestataire (mission J, ADR-313) : une ligne par droit soldé,
   * lue dans la vue de détail `operator_payout_justification_detail` (ADR-431 : après un échec, le
   * détail par compte est gardé ; security_invoker, la RLS borne au prestataire de la session). Le
   * rôle (`OPERATOR_ADMIN`) est exigé par le contrôleur ; versement inconnu : 404.
   */
  async justification(client: TxClient, ledgerId: string, payoutId: string) {
    const ledger = await readLedger(client, ledgerId);
    const { rows } = await client.query<JustificationRow>(
      `SELECT party_id, party_kind::text AS party_kind, account_code, amount::text AS amount
         FROM operator_payout_justification_detail
        WHERE ledger_id = $1 AND payout_id = $2
        ORDER BY account_code, party_id`,
      [ledger.id, payoutId],
    );
    return justificationDto(ledger.id, payoutId, rows);
  }

  /**
   * Le même justificatif pour la plateforme (OP-N237, partie lecture) : fonction étroite de la
   * base, sous le rôle `cashless_platform` (aucun droit de table).
   */
  async justificationForPlatform(
    client: TxClient,
    ledger: { operatorId: string; eventId: string; ledgerId: string },
    payoutId: string,
  ) {
    const { rows } = await client.query<JustificationRow>(
      `SELECT party_id, party_kind::text AS party_kind, account_code, amount::text AS amount
         FROM operator_payout_justification_for_platform($1, $2)
        WHERE ledger_id = $3 AND payout_id = $4
        ORDER BY account_code, party_id`,
      [ledger.operatorId, ledger.eventId, ledger.ledgerId, payoutId],
    );
    return justificationDto(ledger.ledgerId, payoutId, rows);
  }

  /** Route 7 : versements, du plus récent au plus ancien ; jamais de destination. */
  async listPayouts(
    client: TxClient,
    actor: TenantActor,
    ledgerId: string,
    filters: { status?: string; approvalRequestId?: string },
    page: { cursor: string | undefined; limit: number },
  ): Promise<PageOut<ReturnType<typeof payoutDto>>> {
    const ledger = await this.scoped(client, actor, ledgerId);
    const after = decodeCursor(page.cursor, true);
    const { rows } = await client.query<PayoutRow & { initiated_key: string }>(
      `SELECT ${PAYOUT_COLUMNS}, po.initiated_at::text AS initiated_key
         FROM payout po JOIN ledger l ON l.id = po.ledger_id
        WHERE po.ledger_id = $1
          AND ($2::text IS NULL OR po.status = $2)
          AND ($3::uuid IS NULL OR po.approval_request_id = $3)
          AND ($4::timestamptz IS NULL OR (po.initiated_at, po.id) < ($4::timestamptz, $5::uuid))
        ORDER BY po.initiated_at DESC, po.id DESC
        LIMIT $6`,
      [
        ledger.ledgerId,
        filters.status ?? null,
        filters.approvalRequestId ?? null,
        after?.[0] ?? null,
        after?.[1] ?? null,
        page.limit + 1,
      ],
    );
    const kept = rows.slice(0, page.limit);
    const hasMore = rows.length > page.limit;
    const last = kept[kept.length - 1];
    await this.recordPlatformRead(client, actor, {
      objectType: 'ledger',
      objectId: ledger.ledgerId,
      ledgerId: ledger.ledgerId,
    });
    return {
      data: kept.map(payoutDto),
      next_cursor: hasMore && last ? encodeCursor([last.initiated_key, last.id]) : null,
      has_more: hasMore,
    };
  }

  /**
   * Route 8 : CSV d'un lot exécuté. Lot inconnu, d'un autre grand livre ou non exécuté : 404. Rôle
   * de chaque classe
   * de bénéficiaire du lot exigé (403). Audité : nombre de lignes, jamais une destination.
   */
  async exportBatch(
    client: TxClient,
    actor: TenantActor,
    ledgerId: string,
    batchId: string,
  ): Promise<string> {
    const ledger = await this.scoped(client, actor, ledgerId);
    if (!isUuid(batchId)) throw notFound();
    const request = await client.query(
      `SELECT 1 FROM approval_request
        WHERE id = $1 AND action = 'PAYOUT' AND target_id = $2 AND status = 'EXECUTED'`,
      [batchId, ledger.ledgerId],
    );
    if (!request.rows[0]) throw notFound();
    const { rows } = await client.query<{
      id: string;
      kind: BeneficiaryKind;
      legal_name: string;
      method: string;
      msisdn: string | null;
      iban: string | null;
      amount: string;
      currency: string;
    }>(
      `SELECT po.id, CASE WHEN ${IS_LEGAL} THEN 'LEGAL' ELSE p.kind::text END AS kind,
              CASE WHEN ${IS_LEGAL} THEN 'Compte légal' ELSE p.legal_name END AS legal_name,
              po.method, po.msisdn, po.iban,
              po.amount::text AS amount, trim(l.currency) AS currency
         FROM payout po JOIN party p ON p.id = po.beneficiary_id JOIN ledger l ON l.id = po.ledger_id
        WHERE po.ledger_id = $1 AND po.approval_request_id = $2
        ORDER BY po.initiated_at, po.id`,
      [ledger.ledgerId, batchId],
    );
    if (rows.length === 0) throw notFound();
    const absent = missingRole(
      actor.principal,
      rows.map((r) => r.kind),
      ledger.chain,
    );
    if (absent) throw new ProblemException('FORBIDDEN');
    // Seul endroit où l'IBAN est rouvert (OP-N140). Une enveloppe illisible, ou un IBAN non chiffré
    // en base, lève une erreur nommée sans valeur : ni repli sur le clair, ni CSV partiel.
    const openIban = (iban: string): string => {
      if (!this.vault.isSealed(iban)) throw new IbanVaultError('IBAN_VAULT_BAD_FORMAT');
      return this.vault.open(iban, actor.operatorId);
    };
    const csv: CsvRow[] = rows.map((r) => ({
      beneficiary: r.legal_name,
      method: r.method,
      // Numéro en chiffres seuls (sans « + », décision 9) ; la neutralisation de Csv.write reste active.
      destination: r.iban ? openIban(r.iban) : r.msisdn ? r.msisdn.replace(/^\+/, '') : null,
      amount: Number(r.amount),
      currency: r.currency,
      reference: r.id,
    }));
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'PAYOUT_BATCH_EXPORTED',
      objectType: 'approval_request',
      objectId: batchId,
      after: { ledger_id: ledger.ledgerId, lines: rows.length },
    });
    return Csv.write(csv, EXPORT_COLUMNS);
  }

  /**
   * Route 9 : le résultat est SAISI par la plateforme seule (`PayoutConfirmGuard`), sans écriture au
   * grand livre ; une autre personne le valide ou le refuse (ADR-397, ADR-413). La ligne est
   * verrouillée (verrou consultatif) : deux saisies simultanées se suivent.
   */
  async confirm(client: TxClient, actor: TenantActor, id: string, input: ConfirmInput) {
    if (!isUuid(id)) throw notFound();
    // Le rôle applicatif n'a pas UPDATE sur `payout` (`FOR UPDATE` lui est refusé) : la seconde
    // saisie voit la première et audite un rejeu.
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
      `payout-confirm:${id}`,
    ]);
    const found = await client.query<{ ledger_id: string; result_kind: string | null }>(
      'SELECT ledger_id, result_kind FROM payout WHERE id = $1',
      [id],
    );
    const before = found.rows[0];
    if (!before) throw notFound();
    const confirmed = input.outcome === 'CONFIRMED';
    await client.query('SELECT enter_payout_result($1, $2, $3, $4, $5)', [
      id,
      input.outcome,
      confirmed ? input.externalReference : null,
      confirmed ? null : input.failureReason,
      actor.principal.userId,
    ]);
    const after = await this.read(client, id);
    // Jamais la référence ni le motif : ils sont sur la ligne.
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: before.result_kind === null ? 'PAYOUT_RESULT_ENTERED' : 'PAYOUT_CONFIRM_REPLAYED',
      objectType: 'payout',
      objectId: id,
      after: {
        ledger_id: before.ledger_id,
        outcome: input.outcome,
        result_entry_no: after.result_entry_no,
      },
    });
    return after;
  }

  private async read(client: TxClient, id: string) {
    const { rows } = await client.query<PayoutRow>(
      `SELECT ${PAYOUT_COLUMNS} FROM payout po JOIN ledger l ON l.id = po.ledger_id WHERE po.id = $1`,
      [id],
    );
    return payoutDto(rows[0]!);
  }

  /**
   * Validation d'un versement préparé par UNE personne de la plateforme (écart accepté OP-N378).
   */
  async validate(client: TxClient, actor: TenantActor, id: string) {
    await client.query('SELECT validate_payout($1, $2)', [id, actor.principal.userId]);
    return this.transitioned(client, actor, id, 'PAYOUT_VALIDATED');
  }

  async block(client: TxClient, actor: TenantActor, id: string, reason: string) {
    await client.query('SELECT block_payout($1, $2, $3)', [id, reason, actor.principal.userId]);
    // Jamais le motif (texte libre) : la ligne le porte.
    return this.transitioned(client, actor, id, 'PAYOUT_BLOCKED');
  }

  async unblock(client: TxClient, actor: TenantActor, id: string) {
    await client.query('SELECT unblock_payout($1, $2)', [id, actor.principal.userId]);
    return this.transitioned(client, actor, id, 'PAYOUT_UNBLOCKED');
  }

  /**
   * La saisie validée est celle que la personne a lue (`entryNo`) ; la base exige qu'elle diffère.
   */
  async validateResult(client: TxClient, actor: TenantActor, id: string, entryNo: number) {
    await client.query('SELECT validate_payout_result($1, $2, $3)', [
      id,
      entryNo,
      actor.principal.userId,
    ]);
    const after = await this.read(client, id);
    await this.transitioned(
      client,
      actor,
      id,
      after.status === 'CONFIRMED' ? 'PAYOUT_CONFIRMED' : 'PAYOUT_FAILED',
    );
    return after;
  }

  /** Refus d'une saisie (ADR-418) : la base écrit elle-même `PAYOUT_RESULT_REJECTED` au journal. */
  async rejectResult(
    client: TxClient,
    actor: TenantActor,
    id: string,
    input: { entryNo: number; reason: string },
  ) {
    await client.query('SELECT reject_payout_result($1, $2, $3, $4, $5, $6)', [
      id,
      input.reason,
      input.entryNo,
      actor.principal.userId,
      actor.audit.origin,
      actor.audit.requestId,
    ]);
    return this.read(client, id);
  }

  private async transitioned(
    client: TxClient,
    actor: TenantActor,
    id: string,
    action:
      | 'PAYOUT_VALIDATED'
      | 'PAYOUT_BLOCKED'
      | 'PAYOUT_UNBLOCKED'
      | 'PAYOUT_CONFIRMED'
      | 'PAYOUT_FAILED',
  ) {
    const after = await this.read(client, id);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action,
      objectType: 'payout',
      objectId: id,
      after: {
        ledger_id: after.ledger_id,
        status: after.status,
        amount: after.amount,
        ...(after.result_entry_no ? { result_entry_no: after.result_entry_no } : {}),
      },
    });
    return after;
  }
}
