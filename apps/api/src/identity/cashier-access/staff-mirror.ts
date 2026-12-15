// Compte miroir du personnel de terrain dans le royaume `cashless-terminal` (mission E, WP07 ;
// R-15, ADR-365).
// Le sujet Keycloak ne se lit que par `staff_mirror_subject` (NULL = pas de compte, jamais une
// réponse distincte).
// Identifiant de connexion du miroir = `app_user.id` : ni e-mail ni nom. Aucun PIN ici.
import { Inject, Injectable } from '@nestjs/common';
import type { TxClient } from '../../db/tenant-tx';
import { TERMINAL_IDENTITY, type TerminalIdentity } from '../staff-accounts/terminal-identity';

@Injectable()
export class StaffMirror {
  constructor(@Inject(TERMINAL_IDENTITY) private readonly identity: TerminalIdentity) {}

  async subjectOf(client: TxClient, userId: string): Promise<string | null> {
    const { rows } = await client.query<{ subject: string | null }>(
      'SELECT staff_mirror_subject($1::uuid) AS subject',
      [userId],
    );
    return rows[0]?.subject ?? null;
  }

  /**
   * Sujet du miroir, créé au besoin (idempotent : un miroir existant n'est jamais recréé). `null`
   * si le royaume
   * est indisponible ou refuse : le miroir reste en attente (le rapprochement de WP05 le rattrape).
   */
  async ensure(client: TxClient, userId: string, pinSet: boolean): Promise<string | null> {
    const existing = await this.subjectOf(client, userId);
    if (existing !== null) return existing;
    try {
      const { subject } = await this.identity.createMirror(userId);
      await client.query('SELECT staff_mirror_upsert($1::uuid, $2::text, true, $3::boolean)', [
        userId,
        subject,
        pinSet,
      ]);
      return subject;
    } catch {
      return null;
    }
  }
}
