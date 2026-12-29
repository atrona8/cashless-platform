// Compte SMS du prestataire (PLT-09, ADR-336, ADR-434), réglé par la plateforme, ou par le prestataire quand elle
// l'autorise (fermé par défaut : `403`, contrôle tenu en base dans la même transaction que l'écriture). Le secret est scellé avant tout stockage ; il
// n'est ni rendu, ni écrit dans l'audit (`secret: 'changed'` au plus), ni journalisé. Tout changement désactive le
// compte et incrémente `config_version` ; activer exige un essai réussi sur la version courante. L'essai s'envoie
// TOUJOURS au téléphone de la personne connectée ; la limite de 5 essais en 10 minutes est tenue en base.
import { Inject, Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import type { Language } from '../../http/language';
import { maskPhone, rejectSms, smsAccountDto, type SmsAccountInput } from './sms-account.dto';
import { SmsAccountRepository, type SmsChannel } from './sms-account.repository';
import { SMS_SENDER, type SmsFailureCode, type SmsResult, type SmsSender } from './sms-sender.port';
import { SmsVault } from './sms-vault';

export const SMS_TEST_LIMIT = 5;
const TEST_TEXT = 'Cashless : SMS d’essai du compte SMS.';

export interface Actor {
  userId: string;
  audit: AuditContext;
  channel: SmsChannel;
}

/** Chaîne d'audit : celle de la plateforme (ADR-336), ou celle du prestataire qui agit. */
const auditChain = (actor: Actor, operatorId: string): string | null =>
  actor.channel === 'OPERATOR' ? operatorId : null;

@Injectable()
export class SmsAccountService {
  constructor(
    private readonly repository: SmsAccountRepository,
    private readonly vault: SmsVault,
    private readonly audit: AuditService,
    @Inject(SMS_SENDER) private readonly sender: SmsSender,
  ) {}

  private async assertOperator(client: TxClient, operatorId: string): Promise<void> {
    if (!(await this.repository.operatorExists(client, operatorId)))
      throw new ProblemException('NOT_FOUND');
  }

  /**
   * Premier geste de toute écriture : le réglage est tenu avant la ligne du compte (ordre des verrous du retrait).
   * Le prestataire n'est admis que s'il est ouvert ; rend l'état du réglage.
   */
  private async gate(client: TxClient, channel: SmsChannel, write: boolean): Promise<boolean> {
    const open = await this.repository.choiceOpen(client, write);
    if (channel === 'OPERATOR' && !open) throw new ProblemException('FORBIDDEN');
    return open;
  }

  /** Réglage fermé : la plateforme n'essaie ni n'active un compte dont le secret a été saisi par le prestataire. */
  private async assertUsable(client: TxClient, open: boolean, operatorId: string): Promise<void> {
    if (!open && (await this.repository.secretFromOperator(client, operatorId)))
      throw new ProblemException('CONFLICT_STATE', { status: 409 });
  }

  async read(client: TxClient, operatorId: string, channel: SmsChannel) {
    if (channel === 'OPERATOR') await this.gate(client, channel, false);
    await this.assertOperator(client, operatorId);
    return smsAccountDto(await this.repository.find(client, operatorId));
  }

  async write(
    client: TxClient,
    operatorId: string,
    input: SmsAccountInput,
    actor: Actor,
    language: Language,
  ) {
    await this.gate(client, actor.channel, true);
    await this.assertOperator(client, operatorId);
    const before = await this.repository.findForUpdate(client, operatorId);
    const sealed =
      input.secret === undefined ? null : this.vault.sealSmsSecret(operatorId, input.secret);
    const changed: Record<string, string> = {};
    if (!before || before.provider !== input.provider) changed.provider = input.provider;
    if (!before || before.sender_id !== input.senderId) changed.sender_id = input.senderId;
    if (input.secret !== undefined) changed.secret = 'changed';
    if (before && Object.keys(changed).length === 0) return smsAccountDto(before);
    let row;
    try {
      row = before
        ? await this.repository.change(client, operatorId, input, sealed, actor.userId)
        : await this.repository.insert(client, operatorId, input, sealed, actor.userId);
    } catch (error) {
      // CL001 de la garde (0156) : le secret en place a été saisi par la plateforme, il ne suit pas le changement.
      if (actor.channel === 'OPERATOR' && (error as { code?: string }).code === 'CL001')
        rejectSms(language, 'secret', 'sms_account.secret_required', 'required');
      throw error;
    }
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: auditChain(actor, operatorId),
      action: 'OPERATOR_SMS_ACCOUNT_UPDATED',
      objectType: 'operator_sms_account',
      objectId: operatorId,
      after: { created: !before, changed },
    });
    return smsAccountDto(row);
  }

  async setState(client: TxClient, operatorId: string, active: boolean, actor: Actor) {
    const open = await this.gate(client, actor.channel, true);
    await this.assertOperator(client, operatorId);
    const row = await this.repository.findForUpdate(client, operatorId);
    if (!row) throw new ProblemException('CONFLICT_STATE', { status: 409 });
    if (row.active === active) return smsAccountDto(row);
    if (active) {
      await this.assertUsable(client, open, operatorId);
      if (!row.secret_set) throw new ProblemException('SMS_SECRET_MISSING', { status: 409 });
      const tested = await client.query(
        `SELECT 1 FROM operator_sms_account
          WHERE operator_id = $1 AND last_test_ok IS TRUE AND last_test_config_version = config_version`,
        [operatorId],
      );
      if (tested.rows.length === 0)
        throw new ProblemException('SMS_ACCOUNT_NOT_TESTED', { status: 409 });
    }
    const updated = await this.repository.setActive(client, operatorId, active, actor.userId);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: auditChain(actor, operatorId),
      action: active ? 'OPERATOR_SMS_ACCOUNT_ACTIVATED' : 'OPERATOR_SMS_ACCOUNT_DEACTIVATED',
      objectType: 'operator_sms_account',
      objectId: operatorId,
      after: { active },
    });
    return smsAccountDto(updated);
  }

  async test(client: TxClient, operatorId: string, actor: Actor) {
    const open = await this.gate(client, actor.channel, true);
    await this.assertOperator(client, operatorId);
    const settings = await this.repository.findForTest(client, operatorId);
    if (!settings || !settings.secret_set)
      throw new ProblemException('SMS_SECRET_MISSING', { status: 409 });
    await this.assertUsable(client, open, operatorId);
    const phone = await this.repository.phoneOf(client, actor.userId);
    if (!phone) throw new ProblemException('RECIPIENT_MISSING', { status: 409 });
    if (settings.recent.length >= SMS_TEST_LIMIT) {
      const wait = settings.recent[0]!.getTime() + 10 * 60_000 - settings.now.getTime();
      throw new ProblemException('RATE_LIMITED', {
        status: 429,
        headers: { 'Retry-After': String(Math.max(1, Math.ceil(wait / 1000))) },
      });
    }
    let outcome: SmsResult;
    const sealed = await this.repository.sealedForTest(client, actor.channel, operatorId);
    const secret = this.vault.openSmsSecret(operatorId, sealed);
    try {
      outcome = await this.sender.send({
        provider: settings.provider,
        senderId: settings.sender_id,
        secret,
        to: phone,
        text: TEST_TEXT,
      });
    } catch {
      outcome = { ok: false, code: 'CONNECTION_FAILED' };
    } finally {
      secret.fill(0);
    }
    const failureCode: SmsFailureCode | null = outcome.ok ? null : outcome.code;
    const testedAt = await this.repository.recordTest(client, operatorId, outcome.ok, failureCode);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: auditChain(actor, operatorId),
      action: 'OPERATOR_SMS_TEST_SENT',
      objectType: 'operator_sms_account',
      objectId: operatorId,
      after: { ok: outcome.ok, failure_code: failureCode },
    });
    return {
      ok: outcome.ok,
      failure_code: failureCode,
      tested_at: testedAt.toISOString(),
      recipient_masked: maskPhone(phone),
    };
  }
}
