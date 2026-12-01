// `tlsServerOptions` en mode real (mission 12b-2, WP03, FR-006, SC-003) : le TLS mutuel fait confiance à TOUT le
// faisceau (active ET retirées) ; hors real, le fichier est transmis tel quel (comportement inchangé).
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { tlsServerOptions } from '../../../src/processes/bootstrap';
import type { AppConfig } from '../../../src/config/config';
import {
  authorityVariant,
  makeAuthorityBundle,
  writeBundle,
} from '../../support/device-keys-fixtures';
import { testTls } from '../../support/tls';

const real = { deviceKeys: 'real' } as AppConfig['externalModes'];

describe('tlsServerOptions : faisceau des autorités des terminaux', () => {
  it('real : le `ca` contient l’active ET la retirée', async () => {
    const tls = await testTls();
    const bundle = await makeAuthorityBundle(2);
    const options = tlsServerOptions({
      tlsCertFile: tls.tlsCertFile,
      tlsKeyFile: tls.tlsKeyFile,
      deviceCaCertFile: bundle.file,
      deviceCaActiveCertSha256: bundle.activeSha256,
      externalModes: real,
    });
    const ca = String(options?.ca);
    for (const authority of bundle.authorities) expect(ca).toContain(authority.pem.trim());
    expect(ca.match(/BEGIN CERTIFICATE/g)).toHaveLength(2);
    expect(options).toMatchObject({
      requestCert: true,
      rejectUnauthorized: false,
      minVersion: 'TLSv1.3',
    });
  });

  it('real : un faisceau invalide ou sans active est refusé, jamais transmis au TLS', async () => {
    const tls = await testTls();
    const bundle = await makeAuthorityBundle(2);
    const base = {
      tlsCertFile: tls.tlsCertFile,
      tlsKeyFile: tls.tlsKeyFile,
      externalModes: real,
    };
    const rsa = await authorityVariant('rsa');
    expect(() =>
      tlsServerOptions({
        ...base,
        deviceCaCertFile: writeBundle(bundle.dir, [bundle.authorities[0]!.pem, rsa.pem]),
        deviceCaActiveCertSha256: bundle.activeSha256,
      }),
    ).toThrow(/DEVICE_CA_CERT_FILE/);
    expect(() =>
      tlsServerOptions({
        ...base,
        deviceCaCertFile: bundle.file,
        deviceCaActiveCertSha256: 'a'.repeat(64),
      }),
    ).toThrow(/DEVICE_CA_ACTIVE_CERT_SHA256/);
    expect(() =>
      tlsServerOptions({ ...base, deviceCaCertFile: bundle.file, deviceCaActiveCertSha256: null }),
    ).toThrow(/DEVICE_CA_ACTIVE_CERT_SHA256/);
  });

  it('fake ou mode absent : le fichier est transmis à l’octet près', async () => {
    const tls = await testTls();
    for (const externalModes of [undefined, { deviceKeys: 'fake' } as AppConfig['externalModes']]) {
      const options = tlsServerOptions({
        tlsCertFile: tls.tlsCertFile,
        tlsKeyFile: tls.tlsKeyFile,
        deviceCaCertFile: tls.deviceCaCertFile,
        externalModes,
      });
      expect(Buffer.from(options!.ca as Buffer)).toEqual(readFileSync(tls.deviceCaCertFile));
    }
  });
});
