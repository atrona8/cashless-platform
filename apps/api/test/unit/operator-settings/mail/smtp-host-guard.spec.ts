// Garde anti-SSRF de l'essai SMTP (WP05 ; A1 à A6 de research R6) : une ligne par plage, noms résolvant vers une
// adresse privée parmi des publiques, IPv4 mappée, adresse publique admise, résolveur simulé (aucun DNS réel).
import { ProblemException } from '../../../../src/errors/problem';
import {
  BLOCKED_IPV4,
  BLOCKED_IPV6,
  isBlockedAddress,
  resolveAllowedSmtpAddress,
  SmtpHostUnresolvableError,
  type HostResolver,
} from '../../../../src/operator-settings/mail/smtp-host-guard';

const resolving =
  (...addresses: string[]): HostResolver =>
  () =>
    Promise.resolve(addresses.map((address) => ({ address })));

describe('plages refusées', () => {
  it.each([
    '127.0.0.1',
    '127.255.255.254',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '100.127.255.255',
    '0.0.0.0',
    '0.1.2.3',
    '224.0.0.1',
    '239.255.255.255',
    '240.0.0.1',
    '255.255.255.255',
    '::1',
    '::',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'febf::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:10.0.0.1',
    '::ffff:169.254.169.254',
    '::127.0.0.1',
    '64:ff9b::7f00:1',
    '2002:7f00:1::',
    '2002:c0a8:101::1',
  ])('%s est refusée', (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each([
    '8.8.8.8',
    '1.1.1.1',
    '172.32.0.1',
    '172.15.255.255',
    '100.128.0.1',
    '100.63.255.255',
    '2606:4700:4700::1111',
    '::ffff:8.8.8.8',
    '64:ff9b::808:808',
  ])('%s est admise', (address) => {
    expect(isBlockedAddress(address)).toBe(false);
  });

  it('une adresse illisible ou un identifiant de zone est refusé', () => {
    for (const bad of ['', 'abc', 'fe80::1%eth0', '1.2.3', '1.2.3.4.5', '::g', '1::2::3'])
      expect(isBlockedAddress(bad)).toBe(true);
  });

  it('les constantes de plages ne rétrécissent pas', () => {
    expect(BLOCKED_IPV4.map(([net, bits]) => `${net}/${bits}`)).toEqual(
      expect.arrayContaining([
        '0.0.0.0/8',
        '10.0.0.0/8',
        '100.64.0.0/10',
        '127.0.0.0/8',
        '169.254.0.0/16',
        '172.16.0.0/12',
        '192.168.0.0/16',
        '224.0.0.0/4',
      ]),
    );
    expect(BLOCKED_IPV6.map(([net, bits]) => `${net}/${bits}`)).toEqual(
      expect.arrayContaining(['::1/128', '::/128', 'fc00::/7', 'fe80::/10', 'ff00::/8']),
    );
  });
});

describe('resolveAllowedSmtpAddress', () => {
  const refused = async (host: string, resolver: HostResolver) => {
    const error = await resolveAllowedSmtpAddress(host, resolver).then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ProblemException);
    expect((error as ProblemException).code).toBe('SMTP_HOST_NOT_ALLOWED');
    expect((error as ProblemException).status).toBe(422);
  };

  it('adresse publique : la première adresse est rendue', async () => {
    await expect(
      resolveAllowedSmtpAddress('smtp.exemple.sn', resolving('93.184.216.34', '8.8.8.8')),
    ).resolves.toBe('93.184.216.34');
  });

  it('un nom qui résout vers une adresse privée parmi des publiques est refusé', async () => {
    await refused('smtp.exemple.sn', resolving('93.184.216.34', '10.0.0.5', '8.8.8.8'));
    await refused('smtp.exemple.sn', resolving('8.8.8.8', '2606:4700::1111', 'fe80::1'));
    await refused('smtp.exemple.sn', resolving('8.8.8.8', '::ffff:127.0.0.1'));
  });

  it('une adresse IP littérale refusée est refusée (le résolveur la rend telle quelle)', async () => {
    for (const literal of ['127.0.0.1', '169.254.169.254', '::1', '::ffff:127.0.0.1'])
      await refused(literal, resolving(literal));
  });

  it('un nom en forme d’adresse (crochets) est refusé sans résolution', async () => {
    const resolver = jest.fn<ReturnType<HostResolver>, Parameters<HostResolver>>();
    await refused('[::1]', resolver);
    expect(resolver).not.toHaveBeenCalled();
  });

  it('nom qui ne se résout pas, ou sans adresse : erreur nommée (échec CONNECTION_FAILED, pas un 422)', async () => {
    await expect(
      resolveAllowedSmtpAddress('introuvable.example', () =>
        Promise.reject(new Error('ENOTFOUND')),
      ),
    ).rejects.toBeInstanceOf(SmtpHostUnresolvableError);
    await expect(resolveAllowedSmtpAddress('vide.example', resolving())).rejects.toBeInstanceOf(
      SmtpHostUnresolvableError,
    );
  });
});
