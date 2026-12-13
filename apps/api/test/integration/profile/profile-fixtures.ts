// Fixtures communes de la mission K (WP06 ; WP07, WP08 et WP09 les importent sans les modifier) :
// un festivalier avec compte, une personne d'un prestataire, une personne de la plateforme, un PNG
// 1x1 et un JPEG minimal. Aucune photo n'est lue sur disque : les octets sont générés ici.
import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import type { Client } from 'pg';
import { freshPhone } from '../../support/customer-auth';
import { createTestCustomer, type TestCustomer } from '../../support/fake-customer';
import type { FakeIdp, TestPerson } from '../../support/fake-idp';

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
}

/** PNG 1x1 valide, généré ici (octets magiques `89 50 4E 47 0D 0A 1A 0A`, IHDR, IDAT, IEND). */
export const PNG_1X1 = (() => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1, 0); // largeur
  header.writeUInt32BE(1, 4); // hauteur
  header.set([8, 2, 0, 0, 0], 8); // 8 bits, RVB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(Buffer.from([0, 255, 0, 0]))),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
})();

/**
 * JPEG minimal (début d'image, JFIF, fin d'image) : seuls les octets magiques `FF D8 FF` comptent.
 */
export const JPEG_MINIMAL = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
  0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

/** Début d'un GIF : refusé comme photo. */
export const GIF_MINIMAL = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'latin1');

/** Corps de dépôt de photo. */
export const photoBody = (
  bytes: Buffer,
  mediaType: 'image/png' | 'image/jpeg' | string = 'image/png',
) => ({ media_type: mediaType, data_base64: bytes.toString('base64') });

/** Profil valide (date passée, sexe de la liste). */
export const VALID_PROFILE = {
  birth_date: '1990-05-17',
  sex: 'FEMALE',
  city: 'Dakar',
  district: 'Plateau',
};

/**
 * Festivalier avec son compte (numéro vérifié) : à appeler avec une connexion propriétaire
 * (`withOwner`).
 */
export async function createProfileCustomer(
  db: Client,
  operatorId: string,
): Promise<TestCustomer & { phone: string }> {
  const customer = await createTestCustomer(db, operatorId);
  const phone = freshPhone();
  await db.query(
    'INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)',
    [customer.customerId, operatorId, phone],
  );
  return { ...customer, phone };
}

/**
 * Personne d'un prestataire (`OPERATOR_ADMIN` du prestataire) ou de la plateforme (`operatorId`
 * nul).
 */
export function createProfileStaff(
  idp: FakeIdp,
  db: Client,
  operatorId: string | null,
): Promise<TestPerson> {
  return idp.createPerson(db, {
    operatorId,
    roles:
      operatorId === null
        ? [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }]
        : [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: operatorId }],
  });
}

/** Numéro vérifié posé sur une personne (propriétaire de la base). */
export async function verifyStaffPhone(db: Client, userId: string): Promise<string> {
  const phone = freshPhone();
  await db.query(
    'UPDATE app_user SET phone = $2, phone_verified_at = clock_timestamp() WHERE id = $1',
    [userId, phone],
  );
  return phone;
}

export const newKey = (): string => randomUUID();
