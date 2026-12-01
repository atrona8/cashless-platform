// Poignée de main mTLS réelle avec le faisceau des autorités (mission 12b-2, WP03, FR-006, SC-003) : un certificat
// signé par l'autorité RETIRÉE est authentifié, celui d'une autorité hors faisceau ne l'est pas.
import 'reflect-metadata';
import { generateKeyPairSync, webcrypto } from 'node:crypto';
import { createServer, request } from 'node:https';
import type { AddressInfo } from 'node:net';
import * as x509 from '@peculiar/x509';
import type { AppConfig } from '../../../src/config/config';
import { issueDeviceCertificate } from '../../../src/device-ca/device-ca.port';
import { tlsServerOptions } from '../../../src/processes/bootstrap';
import { makeAuthorityBundle, type AuthorityBundle } from '../../support/device-keys-fixtures';
import { testTls } from '../../support/tls';

x509.cryptoProvider.set(webcrypto as never);
const SUBJECT = { deviceId: 'dev-1', operatorId: 'op-1' };

async function clientCertificate(bundle: AuthorityBundle, index: number) {
  const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const keys = await webcrypto.subtle.importKey(
    'pkcs8',
    pair.privateKey.export({ type: 'pkcs8', format: 'der' }),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const publicKey = await webcrypto.subtle.importKey(
    'spki',
    pair.publicKey.export({ type: 'spki', format: 'der' }),
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['verify'],
  );
  const csr = await x509.Pkcs10CertificateRequestGenerator.create({
    name: 'CN=x',
    keys: { privateKey: keys, publicKey },
    signingAlgorithm: { name: 'ECDSA', hash: 'SHA-256' },
  });
  const authority = bundle.authorities[index]!;
  const issued = await issueDeviceCertificate(
    { cert: authority.cert, sign: (tbs) => authority.signer.sign(tbs) },
    csr,
    SUBJECT,
    new Date(Date.now() + 86_400_000),
  );
  return {
    cert: issued.pem,
    key: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
  };
}

describe('mTLS avec le faisceau (mode real)', () => {
  it('accepte l’active et la retirée, refuse une autorité hors faisceau', async () => {
    const tls = await testTls();
    const bundle = await makeAuthorityBundle(2);
    const outside = await makeAuthorityBundle(1);
    const options = tlsServerOptions({
      tlsCertFile: tls.tlsCertFile,
      tlsKeyFile: tls.tlsKeyFile,
      deviceCaCertFile: bundle.file,
      deviceCaActiveCertSha256: bundle.activeSha256,
      externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
    })!;
    const server = createServer(options, (req, res) =>
      res.end(String((req.socket as unknown as { authorized: boolean }).authorized)),
    );
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address() as AddressInfo;
    const authorized = (credentials: { cert: string; key: string }) =>
      new Promise<string>((resolve, reject) => {
        const req = request(
          { host: '127.0.0.1', servername: 'localhost', port, ca: tls.serverCaPem, ...credentials },
          (res) => {
            let body = '';
            res.on('data', (c) => (body += c));
            res.on('end', () => resolve(body));
          },
        );
        req.on('error', reject);
        req.end();
      });
    try {
      expect(await authorized(await clientCertificate(bundle, 0))).toBe('true');
      expect(await authorized(await clientCertificate(bundle, 1))).toBe('true');
      expect(await authorized(await clientCertificate(outside, 0))).toBe('false');
    } finally {
      await new Promise((r) => server.close(r));
    }
  });
});
