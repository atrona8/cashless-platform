// Lecture et création des configurations PSP (mission 6, lot WP10, T049). La base est l'arbitre (titulaire,
// défaut unique, version) ; ce service ne recopie aucune de ses règles.
//
// A RELIRE PAR UNE PERSONNE : `toDto` (dto) et ce fichier décident qui voit `secret_ref`. Jamais par `SELECT *`
// ni par colonne : seule `psp_configuration_secret_ref(id)` le lit (WP05), et seulement pour l'OPERATOR_ADMIN.
import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../audit/audit.service';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import type { Role } from '../identity/principal';
import { notFound } from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';
import { PspSecretError, type PspSecretStore } from '../psp/psp-secret-store.port';
import { PSP_SECRET_STORE } from '../psp/psp.tokens';
import {
  CONFIG_COLUMNS,
  toDto,
  type PspSecretCreate,
  type PspConfigurationCreate,
  type PspConfigurationDto,
  type PspConfigurationRow,
} from './psp-configurations.dto';

/** Un ORGANIZER_ADMIN ne voit que ses organisateurs : tout autre est `404`, jamais `403`. */
export function assertOrganizerVisible(actor: TenantActor, organizerId: string): void {
  if (
    actor.role === 'ORGANIZER_ADMIN' &&
    !scopesHeld(actor.principal, 'ORGANIZER_ADMIN', 'ORGANIZER').includes(organizerId)
  )
    throw new ProblemException('NOT_FOUND');
}

/**
 * La partie est-elle la plateforme ? (lecture seule ; une partie inconnue ou invisible vaut « non
 * ».)
 */
export async function isPlatformParty(client: TxClient, partyId: string): Promise<boolean> {
  const { rows } = await client.query(`SELECT 1 FROM party WHERE id = $1 AND kind = 'PLATFORM'`, [
    partyId,
  ]);
  return rows.length > 0;
}

@Injectable()
export class PspConfigurationsService {
  constructor(
    private readonly audit: AuditService,
    @Inject(PSP_SECRET_STORE) private readonly secrets: PspSecretStore,
  ) {}

  /**
   * Dépôt des identifiants d'un PSP (ADR-348) : titulaire = le prestataire ou une de ses parties (jamais la plateforme),
   * nom tiré au hasard, secret jamais relu ni rendu ; l'audit ne porte que la référence. Le dépôt est fait avant la
   * fin de la transaction : si elle échoue ensuite, le secret reste orphelin (aucune configuration ne le vise).
   */
  async storeSecret(
    client: TxClient,
    actor: TenantActor,
    organizerId: string,
    input: PspSecretCreate,
  ): Promise<{ secret_ref: string }> {
    await this.assertOrganizer(client, actor, organizerId);
    if (await isPlatformParty(client, input.holder_party_id))
      throw new ProblemException('FORBIDDEN', {
        detail: 'Les secrets au titulaire de la plateforme ne se déposent pas ici.',
      });
    const { rows } = await client.query(
      `SELECT 1 FROM party WHERE id = $1 AND (id = $2 OR operator_id = $2)`,
      [input.holder_party_id, actor.operatorId],
    );
    if (!rows[0]) throw notFound();
    const name = `${input.provider.toLowerCase()}-${randomBytes(6).toString('hex')}`;
    const secretRef = `psp/${input.holder_party_id.toLowerCase()}/${name}`;
    if (this.secrets.store === undefined)
      throw new ProblemException('SERVICE_UNAVAILABLE', { detail: 'Coffre sans dépôt.' });
    try {
      await this.secrets.store(
        { holderPartyId: input.holder_party_id.toLowerCase(), secretRef, provider: input.provider },
        {
          provider: input.provider,
          credentials: input.credentials,
          notification: input.notification,
        },
      );
    } catch (error) {
      if (error instanceof PspSecretError && error.code === 'EXISTS')
        throw new ProblemException('CONFLICT_STATE', { status: 409 });
      throw new ProblemException('SERVICE_UNAVAILABLE');
    }
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'PSP_SECRET_STORED',
      objectType: 'psp_secret',
      // Référence et fournisseur seulement : jamais une valeur.
      after: {
        secret_ref: secretRef,
        provider: input.provider,
        holder_party_id: input.holder_party_id,
      },
    });
    return { secret_ref: secretRef };
  }

  /** Organisateur du prestataire de la transaction (RLS) ; autre prestataire ou inconnu : `404`. */
  async assertOrganizer(client: TxClient, actor: TenantActor, organizerId: string): Promise<void> {
    const { rows } = await client.query(
      `SELECT 1 FROM party WHERE id = $1 AND kind = 'ORGANIZER'`,
      [organizerId],
    );
    if (!rows[0]) throw notFound();
    assertOrganizerVisible(actor, organizerId);
  }

  /** Brouillon `DRAFT` (version 1) ; la réponse porte `secret_ref` (l'appelant est l'OPERATOR_ADMIN). */
  async create(
    client: TxClient,
    actor: TenantActor,
    organizerId: string,
    input: PspConfigurationCreate,
  ): Promise<PspConfigurationDto> {
    await this.assertOrganizer(client, actor, organizerId);
    // E5 (ADR-313, renforcement) : une configuration au titulaire plateforme vise le coffre
    // `psp/<plateforme>/…` ;
    // seul un PLATFORM_ADMIN peut la créer, jamais un administrateur de prestataire ou
    // d'organisateur.
    if (actor.role !== 'PLATFORM_ADMIN' && (await isPlatformParty(client, input.holder_party_id)))
      throw new ProblemException('FORBIDDEN', {
        detail: 'Une configuration au titulaire de la plateforme ne se crée que par la plateforme.',
      });
    const validFrom =
      input.valid_from ??
      (await client.query<{ now: Date }>('SELECT clock_timestamp() AS now')).rows[0]!.now;
    const { rows: created } = await client.query<{ id: string }>(
      'SELECT create_psp_configuration($1, $2, $3, $4, $5, $6, $7, $8, $9) AS id',
      [
        organizerId,
        input.method,
        input.provider,
        input.holder_party_id,
        input.secret_ref,
        input.is_default,
        validFrom,
        input.valid_until,
        actor.principal.userId,
      ],
    );
    const row = await this.row(client, created[0]!.id);
    const dto = toDto(row, actor.role, input.secret_ref);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'PSP_CONFIGURATION_CREATED',
      objectType: 'psp_configuration',
      objectId: row.psp_configuration_id,
      // Jamais `secret_ref` dans l'audit.
      after: toDto(row, 'ORGANIZER_ADMIN'),
    });
    return dto;
  }

  async list(
    client: TxClient,
    actor: TenantActor,
    organizerId: string,
    status: string | undefined,
    offset: number,
    limit: number,
  ): Promise<PspConfigurationDto[]> {
    await this.assertOrganizer(client, actor, organizerId);
    const { rows } = await client.query<PspConfigurationRow>(
      `SELECT ${CONFIG_COLUMNS} FROM psp_configuration
        WHERE organizer_id = $1 AND ($2::text IS NULL OR status = $2)
        ORDER BY created_at DESC, psp_configuration_id LIMIT $3 OFFSET $4`,
      [organizerId, status ?? null, limit, offset],
    );
    const out: PspConfigurationDto[] = [];
    for (const row of rows) out.push(await this.render(client, row, actor.role));
    return out;
  }

  async get(client: TxClient, actor: TenantActor, id: string): Promise<PspConfigurationDto> {
    const row = await this.row(client, id);
    assertOrganizerVisible(actor, row.organizer_id);
    return this.render(client, row, actor.role);
  }

  async row(client: TxClient, id: string): Promise<PspConfigurationRow> {
    const { rows } = await client.query<PspConfigurationRow>(
      `SELECT ${CONFIG_COLUMNS} FROM psp_configuration WHERE psp_configuration_id = $1`,
      [id],
    );
    if (!rows[0]) throw notFound();
    return rows[0];
  }

  /**
   * `secret_ref` lu par la seule fonction, pour l'OPERATOR_ADMIN seulement. Un brouillon n'a pas encore de
   * porte du coffre (la fonction ne sert que `ACTIVE` et `SUSPENDED`) : la référence est alors `null`.
   */
  private async render(
    client: TxClient,
    row: PspConfigurationRow,
    role: Role,
  ): Promise<PspConfigurationDto> {
    if (role !== 'OPERATOR_ADMIN' || row.status === 'DRAFT') return toDto(row, role);
    const { rows } = await client.query<{ ref: string }>(
      'SELECT psp_configuration_secret_ref($1) AS ref',
      [row.psp_configuration_id],
    );
    return toDto(row, role, rows[0]?.ref ?? null);
  }
}

export type { AuditContext };
