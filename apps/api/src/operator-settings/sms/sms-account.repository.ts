// Accès à `operator_sms_account` (migrations 0120 et 0156) par le rôle de la plateforme OU, quand la plateforme
// l'autorise, par le rôle applicatif borné à son prestataire (ADR-434). Les lectures sont des SELECT explicites SANS
// `secret_sealed` (`secret_set` vient de `secret_set_at`, lié par contrainte). Le secret scellé ne sert qu'à l'essai
// d'envoi : SELECT direct pour la plateforme, `operator_sms_secret_for_test` pour le prestataire.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../../db/tenant-tx';
import type { SmsAccountInput, SmsAccountRow } from './sms-account.dto';

const READ_COLUMNS = `provider, sender_id, (secret_set_at IS NOT NULL) AS secret_set, secret_set_at, active,
       config_version, last_test_at, last_test_ok, last_test_failure_code, updated_at`;

/** Qui agit : la plateforme (transaction de plateforme) ou le prestataire sur sa propre ligne. */
export type SmsChannel = 'PLATFORM' | 'OPERATOR';

export interface SmsTestRow {
  provider: SmsAccountRow['provider'];
  sender_id: string;
  secret_set: boolean;
  config_version: number;
  /** Essais de la fenêtre de 10 minutes (heure de la base), du plus ancien au plus récent (lecture seule). */
  recent: Date[];
  now: Date;
}

@Injectable()
export class SmsAccountRepository {
  async operatorExists(client: TxClient, operatorId: string): Promise<boolean> {
    const { rows } = await client.query(`SELECT 1 FROM party WHERE id = $1 AND kind = 'OPERATOR'`, [
      operatorId,
    ]);
    return rows.length > 0;
  }

  /** La plateforme autorise-t-elle les comptes des prestataires ? `lock` : tenu jusqu'à la fin de la transaction. */
  async choiceOpen(client: TxClient, lock: boolean): Promise<boolean> {
    const { rows } = await client.query<{ open: boolean }>(
      lock
        ? 'SELECT operator_sms_choice_lock() AS open'
        : 'SELECT operator_sms_choice_open() AS open',
    );
    return rows[0]!.open;
  }

  /** Plateforme seulement : le secret en place a-t-il été saisi par le prestataire ? */
  async secretFromOperator(client: TxClient, operatorId: string): Promise<boolean> {
    const { rows } = await client.query(
      `SELECT 1 FROM operator_sms_account WHERE operator_id = $1 AND secret_origin = 'OPERATOR'`,
      [operatorId],
    );
    return rows.length > 0;
  }

  async find(client: TxClient, operatorId: string): Promise<SmsAccountRow | undefined> {
    const { rows } = await client.query<SmsAccountRow>(
      `SELECT ${READ_COLUMNS} FROM operator_sms_account WHERE operator_id = $1`,
      [operatorId],
    );
    return rows[0];
  }

  async findForUpdate(client: TxClient, operatorId: string): Promise<SmsAccountRow | undefined> {
    const { rows } = await client.query<SmsAccountRow>(
      `SELECT ${READ_COLUMNS} FROM operator_sms_account WHERE operator_id = $1 FOR UPDATE`,
      [operatorId],
    );
    return rows[0];
  }

  async insert(
    client: TxClient,
    operatorId: string,
    input: SmsAccountInput,
    sealed: string | null,
    updatedBy: string | null,
  ): Promise<SmsAccountRow> {
    const { rows } = await client.query<SmsAccountRow>(
      `INSERT INTO operator_sms_account
         (operator_id, provider, sender_id, secret_sealed, secret_set_at, updated_by)
       VALUES ($1, $2, $3, $4::text, CASE WHEN $4::text IS NULL THEN NULL ELSE clock_timestamp() END, $5)
       RETURNING ${READ_COLUMNS}`,
      [operatorId, input.provider, input.senderId, sealed, updatedBy],
    );
    return rows[0]!;
  }

  /** Changement de réglage : version +1, désactivation ; `sealed` absent : le secret enregistré reste en place. */
  async change(
    client: TxClient,
    operatorId: string,
    input: SmsAccountInput,
    sealed: string | null,
    updatedBy: string | null,
  ): Promise<SmsAccountRow> {
    // Sans nouveau secret, la colonne n'est ni lue ni écrite : le rôle applicatif n'a pas le droit de la lire.
    const secret = sealed === null ? '' : 'secret_sealed = $5, secret_set_at = clock_timestamp(),';
    const { rows } = await client.query<SmsAccountRow>(
      `UPDATE operator_sms_account SET
         provider = $2, sender_id = $3, ${secret}
         active = false, config_version = config_version + 1,
         updated_at = clock_timestamp(), updated_by = $4
       WHERE operator_id = $1
       RETURNING ${READ_COLUMNS}`,
      sealed === null
        ? [operatorId, input.provider, input.senderId, updatedBy]
        : [operatorId, input.provider, input.senderId, updatedBy, sealed],
    );
    return rows[0]!;
  }

  async setActive(
    client: TxClient,
    operatorId: string,
    active: boolean,
    updatedBy: string | null,
  ): Promise<SmsAccountRow> {
    const { rows } = await client.query<SmsAccountRow>(
      `UPDATE operator_sms_account SET active = $2, updated_at = clock_timestamp(), updated_by = $3
       WHERE operator_id = $1 RETURNING ${READ_COLUMNS}`,
      [operatorId, active, updatedBy],
    );
    return rows[0]!;
  }

  async findForTest(client: TxClient, operatorId: string): Promise<SmsTestRow | undefined> {
    const { rows } = await client.query<SmsTestRow>(
      `SELECT provider, sender_id, (secret_set_at IS NOT NULL) AS secret_set, config_version,
              ARRAY(SELECT t FROM unnest(recent_test_at) AS t
                     WHERE t > clock_timestamp() - interval '10 minutes' ORDER BY t) AS recent,
              clock_timestamp() AS now
         FROM operator_sms_account WHERE operator_id = $1 FOR UPDATE`,
      [operatorId],
    );
    return rows[0];
  }

  /** Enveloppe scellée du compte, pour l'ouvrir au moment d'un essai (jamais rendue, jamais journalisée). */
  async sealedForTest(client: TxClient, channel: SmsChannel, operatorId: string): Promise<string> {
    const { rows } = await client.query<{ sealed: string }>(
      channel === 'OPERATOR'
        ? 'SELECT operator_sms_secret_for_test() AS sealed'
        : 'SELECT secret_sealed AS sealed FROM operator_sms_account WHERE operator_id = $1',
      channel === 'OPERATOR' ? [] : [operatorId],
    );
    return rows[0]!.sealed;
  }

  /** Téléphone de la personne connectée (destinataire de l'essai) ; `null` si elle n'en a pas. */
  async phoneOf(client: TxClient, userId: string): Promise<string | null> {
    const { rows } = await client.query<{ phone: string | null }>(
      `SELECT phone FROM app_user WHERE id = $1`,
      [userId],
    );
    return rows[0]?.phone ?? null;
  }

  /**
   * Enregistre l'essai : le dernier résultat (rattaché à la version courante) et l'instant dans les essais récents.
   * La fenêtre est recomposée DANS la base (jamais aller-retour par des `Date` JS : la précision en microsecondes se
   * perdrait et le trigger CL077, qui refuse d'effacer un essai de la fenêtre, se déclencherait à tort).
   */
  async recordTest(
    client: TxClient,
    operatorId: string,
    ok: boolean,
    failureCode: string | null,
  ): Promise<Date> {
    const { rows } = await client.query<{ last_test_at: Date }>(
      `UPDATE operator_sms_account
          SET recent_test_at = ARRAY(SELECT t FROM unnest(recent_test_at) AS t
                                      WHERE t > clock_timestamp() - interval '10 minutes' ORDER BY t)
                               || clock_timestamp(),
              last_test_at = clock_timestamp(), last_test_ok = $2, last_test_failure_code = $3,
              last_test_config_version = config_version
        WHERE operator_id = $1
        RETURNING last_test_at`,
      [operatorId, ok, failureCode],
    );
    return rows[0]!.last_test_at;
  }
}
