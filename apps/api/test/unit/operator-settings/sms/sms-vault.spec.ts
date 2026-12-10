// Coffre du secret SMS (mission 14m, WP06 ; research R4) : aller-retour, AAD propre au SMS (une enveloppe SMTP ne
// s'ouvre pas ici, ni l'inverse), prestataire lié, format, aucun import de kms/.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SmsVault, SmsVaultError } from '../../../../src/operator-settings/sms/sms-vault';
import { SmtpVault } from '../../../../src/operator-settings/smtp-vault';

const OP_A = '11111111-1111-4111-8111-111111111111';
const OP_B = '22222222-2222-4222-8222-222222222222';
const ring = { smtpKeyring: new Map([['k1', Buffer.alloc(32, 1)]]), smtpActiveKid: 'k1' };
const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return e instanceof SmsVaultError ? e.code : `autre:${String(e)}`;
  }
  return undefined;
};

describe('coffre SMS', () => {
  const v = new SmsVault(ring);

  it('aller-retour : le clair revient, l’enveloppe ne le contient pas, le tampon se met à zéro', () => {
    const sealed = v.sealSmsSecret(OP_A, 'Cle-API-tres-secrete');
    expect(sealed.startsWith('enc:v1:k1:')).toBe(true);
    expect(sealed).not.toContain('Cle-API');
    const clear = v.openSmsSecret(OP_A, sealed);
    expect(clear.toString('utf8')).toBe('Cle-API-tres-secrete');
    clear.fill(0);
    expect(clear.every((b) => b === 0)).toBe(true);
  });

  it('autre prestataire : ouverture refusée', () => {
    const sealed = v.sealSmsSecret(OP_A, 'secret');
    expect(codeOf(() => v.openSmsSecret(OP_B, sealed))).toBe('SMS_VAULT_OPEN_FAILED');
  });

  it('une enveloppe SMTP est refusée par le coffre SMS, et inversement', () => {
    const smtp = new SmtpVault(ring);
    const smtpSealed = smtp.sealSmtpPassword(OP_A, 'secret');
    expect(codeOf(() => v.openSmsSecret(OP_A, smtpSealed))).toBe('SMS_VAULT_OPEN_FAILED');
    const smsSealed = v.sealSmsSecret(OP_A, 'secret');
    expect(() => smtp.openSmtpPassword(OP_A, smsSealed)).toThrow();
  });

  it('format et double scellé refusés ; ni clé ni clair dans la représentation', () => {
    const sealed = v.sealSmsSecret(OP_A, 'secret');
    expect(codeOf(() => v.openSmsSecret(OP_A, 'secret'))).toBe('SMS_VAULT_BAD_FORMAT');
    expect(codeOf(() => v.openSmsSecret(OP_A, 'enc:v1:k1:abc'))).toBe('SMS_VAULT_BAD_FORMAT');
    expect(codeOf(() => v.openSmsSecret(OP_A, sealed.replace(':k1:', ':k9:')))).toBe(
      'SMS_VAULT_UNKNOWN_KID',
    );
    expect(codeOf(() => v.sealSmsSecret(OP_A, sealed))).toBe('SMS_VAULT_ALREADY_SEALED');
    expect(JSON.stringify(v)).toBe('"SmsVault"');
    expect(String(v)).toBe('SmsVault');
  });

  it('anneau invalide refusé', () => {
    expect(
      codeOf(
        () =>
          new SmsVault({ smtpKeyring: new Map([['k1', Buffer.alloc(16)]]), smtpActiveKid: 'k1' }),
      ),
    ).toBe('SMS_VAULT_CONFIG');
  });

  it('aucun import de kms/ dans le coffre', () => {
    const src = readFileSync(
      join(__dirname, '../../../../src/operator-settings/sms/sms-vault.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/from\s+['"][^'"]*kms/);
  });
});
