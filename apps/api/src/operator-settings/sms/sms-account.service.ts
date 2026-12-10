// Compte SMS du prestataire (PLT-09, ADR-336), réglé par la plateforme. Le secret est scellé avant tout stockage ; il
// n'est ni rendu, ni écrit dans l'audit (`secret: 'changed'` au plus), ni journalisé. Tout changement désactive le
// compte et incrémente `config_version` ; activer exige un essai réussi sur la version courante. L'essai s'envoie
// TOUJOURS au téléphone de la personne connectée ; la limite de 5 essais en 10 minutes est tenue en base.
import { Inject, Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { maskPhone, smsAccountDto, type SmsAccountInput } from './sms-account.dto';
import { SmsAccountRepository } from './sms-account.repository';
import { SMS_SENDER, type SmsFailureCode, type SmsResult, type SmsSender } from './sms-sender.port';
import { SmsVault } from './sms-vault';

export const SMS_TEST_LIMIT = 5;
const TEST_TEXT = 'Cashless : SMS d’essai du compte SMS.';

interface Actor {
  userId: string;
  audit: AuditContext;
}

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

  async read(client: TxClient, operatorId: string) {
    await this.assertOperator(client, operatorId);
    return smsAccountDto(await this.repository.find(client, operatorId));
  }

  async write(client: TxClient, operatorId: string, input: SmsAccountInput, actor: Actor) {
    await this.assertOperator(client, operatorId);
    const before = await this.repository.findForUpdate(client, operatorId);
    const sealed =
      input.secret === undefined ? null : this.vault.sealSmsSecret(operatorId, input.secret);
    const changed: Record<string, string> = {};
    if (!before || before.provider !== input.provider) changed.provider = input.provider;
    if (!before || before.sender_id !== input.senderId) changed.sender_id = input.senderId;
    if (input.secret !== undefined) changed.secret = 'changed';
    if (before && Object.keys(changed).length === 0) return smsAccountDto(before);
    const row = before
      ? await this.repository.change(client, operatorId, input, sealed, actor.userId)
      : await this.repository.insert(client, operatorId, input, sealed, actor.userId);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: null,
      action: 'OPERATOR_SMS_ACCOUNT_UPDATED',
      objectType: 'operator_sms_account',
      objectId: operatorId,
      after: { created: !before, changed },
    });
    return smsAccountDto(row);
  }

  async setState(client: TxClient, operatorId: string, active: boolean, actor: Actor) {
    await this.assertOperator(client, operatorId);
    const row = await this.repository.findForUpdate(client, operatorId);
    if (!row) throw new ProblemException('CONFLICT_STATE', { status: 409 });
    if (row.active === active) return smsAccountDto(row);
    if (active) {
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
      operatorId: null,
      action: active ? 'OPERATOR_SMS_ACCOUNT_ACTIVATED' : 'OPERATOR_SMS_ACCOUNT_DEACTIVATED',
      objectType: 'operator_sms_account',
      objectId: operatorId,
      after: { active },
    });
    return smsAccountDto(updated);
  }

  async test(client: TxClient, operatorId: string, actor: Actor) {
    await this.assertOperator(client, operatorId);
    const settings = await this.repository.findForTest(client, operatorId);
    if (!settings || settings.secret_sealed === null)
      throw new ProblemException('SMS_SECRET_MISSING', { status: 409 });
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
    const secret = this.vault.openSmsSecret(operatorId, settings.secret_sealed);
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
      operatorId: null,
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
