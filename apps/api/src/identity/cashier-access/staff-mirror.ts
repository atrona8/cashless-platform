// Compte miroir du personnel de terrain dans le royaume `cashless-terminal` (mission E, WP07 ;
// R-15, ADR-365 ; mission AU, WP03, RISK-1).
// Le sujet Keycloak ne se lit que par `staff_mirror_subject` (NULL = pas de compte, jamais une
// réponse distincte).
// Identifiant de connexion du miroir = `app_user.id` : ni e-mail ni nom. Aucun PIN ici.
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import {
  TERMINAL_IDENTITY,
  TerminalIdentityError,
  type TerminalIdentity,
} from '../staff-accounts/terminal-identity';

@Injectable()
export class StaffMirror {
  private readonly logger = new Logger('StaffMirror');

  constructor(@Inject(TERMINAL_IDENTITY) private readonly identity: TerminalIdentity) {}

  async subjectOf(client: TxClient, userId: string): Promise<string | null> {
    const { rows } = await client.query<{ subject: string | null }>(
      'SELECT staff_mirror_subject($1::uuid) AS subject',
      [userId],
    );
    return rows[0]?.subject ?? null;
  }

  /**
   * Sujet du miroir, créé au besoin (idempotent : un miroir existant n'est jamais recréé). Toute
   * erreur du royaume autre que `409` remonte (`TerminalIdentityError`) : c'est à l'appelant de
   * décider, jamais un `null` silencieux. Le miroir manquant est retrouvé par le travailleur de
   * rapprochement (`staff_mirror_missing`).
   * Un compte déjà présent dans le royaume sans ligne en base (orphelin : `409`) est retrouvé par
   * sa recherche exacte, puis enregistré. Une erreur d'enregistrement n'est JAMAIS avalée : elle
   * remonte et abandonne la transaction (RISK-1).
   */
  async ensure(client: TxClient, userId: string, pinSet: boolean): Promise<string> {
    const existing = await this.subjectOf(client, userId);
    if (existing !== null) return existing;
    let subject: string;
    try {
      subject = (await this.identity.createMirror(userId)).subject;
    } catch (error) {
      if (!(error instanceof TerminalIdentityError) || error.kind !== 'EXISTS') throw error;
      subject = await this.orphan(userId);
    }
    await client.query('SELECT staff_mirror_upsert($1::uuid, $2::text, true, $3::boolean)', [
      userId,
      subject,
      pinSet,
    ]);
    return subject;
  }

  /** Compte orphelin : introuvable après un `409`, c'est une erreur (journal sans donnée personnelle). */
  private async orphan(userId: string): Promise<string> {
    let found: string | null = null;
    try {
      found = await this.identity.findMirrorSubject(userId);
    } catch {
      // Recherche impossible : même issue que « introuvable » ; le détail est dans le journal du client.
    }
    if (found === null) {
      this.logger.warn(JSON.stringify({ alert: 'STAFF_MIRROR_ORPHAN_NOT_FOUND' }));
      throw new ProblemException('SERVICE_UNAVAILABLE');
    }
    return found;
  }
}
