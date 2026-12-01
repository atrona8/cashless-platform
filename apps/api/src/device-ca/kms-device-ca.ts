// Autorité réelle des terminaux (mission 12b-2, research R-03 et R-04) : signe les certificats clients avec la clé
// P-256 ACTIVE de l'usage `ca`, tenue dans KMS. Aucune référence de clé n'apparaît ici : tout passe par
// `DeviceSigningKeys.sign('ca', …)` (écart C-006). Les règles d'émission sont celles de `issueDeviceCertificate`,
// partagées avec le faux ; le certificat est vérifié localement contre l'autorité active avant d'être remis.
import type { DeviceSigningKeys } from '../device-keys/device-signing-keys';
import type { DeviceAuthority } from '../device-keys/public-keys';
import {
  issueDeviceCertificate,
  type DeviceCaPort,
  type DeviceSubject,
  type IssuedDeviceCertificate,
  type Pkcs10,
} from './device-ca.port';

export class KmsDeviceCa implements DeviceCaPort {
  readonly isFake = false;
  readonly service = 'device-ca' as const;
  private readonly active: DeviceAuthority;

  /** `authorities` : le faisceau rendu par `readAuthorityBundle` (une active, les autres retirées). */
  constructor(
    private readonly keys: DeviceSigningKeys,
    private readonly authorities: readonly DeviceAuthority[],
  ) {
    const actives = authorities.filter((authority) => authority.active);
    if (actives.length !== 1) throw new Error('Une seule autorité active attendue');
    this.active = actives[0]!;
  }

  issue(
    csr: Pkcs10,
    subject: DeviceSubject,
    notAfter: Date,
    now: Date = new Date(),
  ): Promise<IssuedDeviceCertificate> {
    // Jamais au-delà de l'autorité active ni avec une autorité active expirée (FR-012), même si l'appelant se trompe.
    const authorityEnd = this.active.cert.notAfter.getTime();
    if (!(authorityEnd > now.getTime()))
      return Promise.reject(new Error('Autorité active des terminaux expirée'));
    if (notAfter.getTime() > authorityEnd)
      return Promise.reject(new Error('Échéance au-delà de l’autorité active des terminaux'));
    return issueDeviceCertificate(
      { cert: this.active.cert, sign: (tbs) => this.keys.sign('ca', tbs) },
      csr,
      subject,
      notAfter,
      now,
    );
  }

  caCertificatesPem(): string[] {
    return this.authorities.map((authority) => authority.pem);
  }

  activeCaCertificatePem(): string {
    return this.active.pem;
  }
}
