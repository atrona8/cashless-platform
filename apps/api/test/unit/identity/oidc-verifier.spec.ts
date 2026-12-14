// Unitaires : vérification des jetons d'accès et d'approbation (R-01, R-09, R-11 A2) avec le faux serveur.
import { errors } from 'jose';
import { IdentityError, JoseIdentityVerifier } from '../../../src/identity/oidc-verifier';
import { DEFECTIVE_KINDS, FakeIdp } from '../../support/fake-idp';
import { TERMINAL_ISSUER } from '../../support/terminal-realm-tokens';

describe('JoseIdentityVerifier', () => {
  let idp: FakeIdp;
  let verifier: JoseIdentityVerifier;

  beforeAll(async () => {
    idp = await FakeIdp.create();
    verifier = idp.verifier();
  });

  it('jeton d’accès valide : émetteur, sujet, échéance et claim operator_id', async () => {
    const token = await idp.accessToken('alice', {
      operator_id: 'op-1',
      roles: ['PLATFORM_ADMIN'],
    });
    const verified = await verifier.verifyAccess(token);
    expect(verified).toMatchObject({
      issuer: idp.config.issuer,
      subject: 'alice',
      operatorClaim: 'op-1',
    });
    expect(verified.expiresAt.getTime()).toBeGreaterThan(Date.now());
    // Les rôles annoncés par le jeton ne sont pas exposés (R-11 A3).
    expect(verified).not.toHaveProperty('roles');
  });

  it.each(DEFECTIVE_KINDS)('jeton défectueux « %s » : INVALID', async (kind) => {
    const token = await idp.defective(kind, 'alice');
    await expect(verifier.verifyAccess(token)).rejects.toMatchObject({
      name: 'IdentityError',
      kind: 'INVALID',
    });
  });

  it('jeton d’approbation présenté comme jeton d’accès (autre royaume, autre audience) : INVALID', async () => {
    const token = await idp.terminal.approvalToken({ subject: 'bob' });
    await expect(verifier.verifyAccess(token)).rejects.toMatchObject({ kind: 'INVALID' });
  });

  it('jeton d’approbation valide du royaume des terminaux : jti, sujet, aucun act ni act_hash lus', async () => {
    const token = await idp.terminal.approvalToken({
      subject: 'bob',
      jti: 'j-1',
      claims: { act: 'adjustLedger', act_hash: 'abc' },
    });
    const verified = await verifier.verifyApproval(token);
    expect(verified).toMatchObject({ subject: 'bob', jti: 'j-1', issuer: TERMINAL_ISSUER });
    expect(verified).not.toHaveProperty('act');
    expect(verified).not.toHaveProperty('actHash');
  });

  it('jeton d’approbation de plus de 300 s : INVALID', async () => {
    const token = await idp.terminal.approvalToken({ subject: 'bob', ttlSeconds: 301 });
    await expect(verifier.verifyApproval(token)).rejects.toMatchObject({ kind: 'INVALID' });
  });

  it('jeton d’approbation sans jti : INVALID', async () => {
    const token = await idp.terminal.approvalToken({ subject: 'bob', claims: { jti: undefined } });
    await expect(verifier.verifyApproval(token)).rejects.toMatchObject({ kind: 'INVALID' });
  });

  describe('borne entre royaumes (cashless et cashless-terminal)', () => {
    it('jeton du royaume cashless, même audience d’approbation : refusé comme approbation', async () => {
      const forged = await idp.sign({ aud: idp.config.approvalAudience, jti: 'j-2' }, 'bob', 120);
      await expect(verifier.verifyApproval(forged)).rejects.toMatchObject({ kind: 'INVALID' });
    });

    it('jeton du royaume cashless, même audience de session : refusé comme session', async () => {
      const forged = await idp.sign({ aud: 'cashless-api', jti: 'j-3' }, 'bob', 120);
      await expect(verifier.verifyStaffSession(forged)).rejects.toMatchObject({ kind: 'INVALID' });
    });

    it('jeton du royaume des terminaux, audience d’accès : refusé comme jeton d’accès', async () => {
      const session = await idp.terminal.sessionToken({ subject: 'bob' });
      await expect(verifier.verifyAccess(session)).rejects.toMatchObject({ kind: 'INVALID' });
    });

    it('émetteur du royaume des terminaux avec les clés du royaume cashless : refusé', async () => {
      // Seul l'émetteur est celui des terminaux ; la signature est celle de l'autre royaume.
      const forged = await idp.sign(
        { aud: idp.config.approvalAudience, jti: 'j-4', iss: TERMINAL_ISSUER },
        'bob',
        120,
      );
      await expect(verifier.verifyApproval(forged)).rejects.toMatchObject({ kind: 'INVALID' });
    });

    it('jeton signé par une autre clé que celle du royaume des terminaux : refusé', async () => {
      const token = await idp.terminal.approvalToken({ subject: 'bob', otherKey: true });
      await expect(verifier.verifyApproval(token)).rejects.toMatchObject({ kind: 'INVALID' });
    });

    it('sans second royaume configuré : approbation et session refusées, jamais de repli', async () => {
      const alone = new JoseIdentityVerifier(idp.keys, idp.config);
      await expect(
        alone.verifyApproval(await idp.terminal.approvalToken({ subject: 'bob' })),
      ).rejects.toMatchObject({ kind: 'INVALID' });
      await expect(
        alone.verifyStaffSession(await idp.terminal.sessionToken({ subject: 'bob' })),
      ).rejects.toMatchObject({ kind: 'INVALID' });
    });

    it('même émetteur pour les deux royaumes : construction refusée', () => {
      expect(
        () =>
          new JoseIdentityVerifier(idp.keys, idp.config, {
            ...idp.terminal.verification(),
            issuer: idp.config.issuer,
          }),
      ).toThrow();
    });
  });

  describe('jeton de session du personnel (verifyStaffSession)', () => {
    it('valide : sujet, jti (tokenId), échéance', async () => {
      const token = await idp.terminal.sessionToken({ subject: 'carol', jti: 's-1' });
      await expect(verifier.verifyStaffSession(token)).resolves.toMatchObject({
        subject: 'carol',
        tokenId: 's-1',
        issuer: TERMINAL_ISSUER,
      });
    });

    it('plus de 12 h, ou sans jti : INVALID', async () => {
      const long = await idp.terminal.sessionToken({ subject: 'carol', ttlSeconds: 12 * 3600 + 1 });
      await expect(verifier.verifyStaffSession(long)).rejects.toMatchObject({ kind: 'INVALID' });
      const noJti = await idp.terminal.sessionToken({
        subject: 'carol',
        claims: { jti: undefined },
      });
      await expect(verifier.verifyStaffSession(noJti)).rejects.toMatchObject({ kind: 'INVALID' });
    });

    it('jeton d’approbation (autre audience) présenté comme session : INVALID', async () => {
      const token = await idp.terminal.approvalToken({ subject: 'carol' });
      await expect(verifier.verifyStaffSession(token)).rejects.toMatchObject({ kind: 'INVALID' });
    });
  });

  it('jeton d’accès présenté comme jeton d’approbation : INVALID', async () => {
    await expect(verifier.verifyApproval(await idp.accessToken('bob'))).rejects.toMatchObject({
      kind: 'INVALID',
    });
  });

  it('clés publiques injoignables (délai dépassé, erreur réseau) : UNAVAILABLE', async () => {
    const token = await idp.accessToken('alice');
    const timeout = new JoseIdentityVerifier(
      () => Promise.reject(new errors.JWKSTimeout()),
      idp.config,
    );
    await expect(timeout.verifyAccess(token)).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    const network = new JoseIdentityVerifier(
      () => Promise.reject(new TypeError('fetch failed')),
      idp.config,
    );
    await expect(network.verifyAccess(token)).rejects.toBeInstanceOf(IdentityError);
    await expect(network.verifyAccess(token)).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
  });

  it('clé inconnue dans la JWKS : INVALID (pas une indisponibilité)', async () => {
    const token = await idp.accessToken('alice');
    const noKey = new JoseIdentityVerifier(
      () => Promise.reject(new errors.JWKSNoMatchingKey()),
      idp.config,
    );
    await expect(noKey.verifyAccess(token)).rejects.toMatchObject({ kind: 'INVALID' });
  });
});
