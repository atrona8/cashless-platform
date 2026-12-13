// Profil par soi-même (mission K, WP06 ; interfaces.md §3.2, E3, E4, E5, E8, E10). L'identité vient
// toujours du jeton (`CustomerContext`, `Principal`), jamais d'un corps ni d'un chemin. Festivalier
// : accès direct à `customer_profile` et `profile_photo` sous la RLS de son prestataire. Personnel
// (personne de la plateforme comprise) : UNIQUEMENT les fonctions `staff_*` par
// `TenantTx.withoutTenant` ; aucune politique élargie, pas de `PlatformTx`. Aucune donnée du profil
// dans une erreur ni un journal : les erreurs portent un code fixe.
import { Injectable } from '@nestjs/common';
import type { CustomerContext } from '../../customer-identity/customer-identity.port';
import { TenantTx, type TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import type { Principal } from '../../identity/principal';
import { checkProfilePhoto, ProfilePhotoRejectedError } from '../vault/profile-photo-format';
import { ProfilePhotoVault, type PhotoOwner } from '../vault/profile-photo-vault';
import type { PhotoUpload, ProfileUpdate } from './profile.dto';

export interface UserProfileDto {
  birth_date: string | null;
  sex: string | null;
  city: string | null;
  district: string | null;
  has_photo: boolean;
  complete: boolean;
  updated_at: string | null;
}

export interface StaffUserProfileDto extends UserProfileDto {
  phone: string | null;
  phone_verified: boolean;
}

export interface ProfilePhotoDto {
  media_type: 'image/jpeg' | 'image/png';
  data_base64: string;
}

interface ProfileRow {
  birth_date: string | null;
  sex: string | null;
  city: string | null;
  district: string | null;
  has_photo: boolean;
  updated_at: Date | null;
}

interface StaffProfileRow extends ProfileRow {
  phone: string | null;
  phone_verified: boolean;
}

interface PhotoRow {
  media_type: 'image/jpeg' | 'image/png';
  ciphertext: Buffer;
  kid: string;
}

// `birth_date` rendue en texte par la requête (`to_char`), jamais par le pilote (fuseau).
const DATE_TEXT = `to_char(birth_date, 'YYYY-MM-DD')`;

const base = (row: ProfileRow | undefined) => ({
  birth_date: row?.birth_date ?? null,
  sex: row?.sex ?? null,
  city: row?.city ?? null,
  district: row?.district ?? null,
  has_photo: row?.has_photo ?? false,
  updated_at: row?.updated_at ? row.updated_at.toISOString() : null,
});

const customerOwner = (customer: CustomerContext): PhotoOwner => ({
  type: 'CUSTOMER',
  id: customer.customerId,
  operatorId: customer.operatorId,
});

const staffOwner = (person: Principal): PhotoOwner => ({
  type: 'APP_USER',
  id: person.userId,
  operatorId: person.operatorId,
});

/**
 * Photo contrôlée : octets magiques, type annoncé égal au type réel. Message fixe, jamais un octet.
 */
function checkedPhoto(upload: PhotoUpload): { bytes: Buffer; mediaType: PhotoUpload['mediaType'] } {
  try {
    const checked = checkProfilePhoto(upload.dataBase64);
    if (checked.mediaType !== upload.mediaType) throw new ProfilePhotoRejectedError();
    return checked;
  } catch (error) {
    if (error instanceof ProfilePhotoRejectedError)
      throw new ProblemException('PROFILE_PHOTO_INVALID', { status: 422 });
    throw error;
  }
}

@Injectable()
export class ProfileSelfService {
  constructor(
    private readonly tenantTx: TenantTx,
    private readonly vault: ProfilePhotoVault,
  ) {}

  // ----- Festivalier ---------------------------------------------------------------------------

  customerProfile(customer: CustomerContext): Promise<UserProfileDto> {
    return this.tenantTx.run(customer.operatorId, async (client) => {
      const row = await this.readCustomer(client, customer.customerId);
      // E8 : la lecture de son propre profil compte comme activité, au plus une écriture par jour.
      if (row)
        await client.query(
          `UPDATE customer_profile SET last_activity_at = clock_timestamp()
            WHERE customer_id = $1 AND last_activity_at < clock_timestamp() - interval '1 day'`,
          [customer.customerId],
        );
      return this.customerDto(row);
    });
  }

  async putCustomerProfile(
    client: TxClient,
    customer: CustomerContext,
    update: ProfileUpdate,
  ): Promise<void> {
    await client.query(
      `INSERT INTO customer_profile (customer_id, operator_id, birth_date, sex, city, district)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (customer_id) DO UPDATE
         SET birth_date = EXCLUDED.birth_date, sex = EXCLUDED.sex, city = EXCLUDED.city,
             district = EXCLUDED.district, last_activity_at = clock_timestamp(),
             anonymized_at = NULL`,
      [
        customer.customerId,
        customer.operatorId,
        update.birthDate,
        update.sex,
        update.city,
        update.district,
      ],
    );
  }

  async putCustomerPhoto(
    client: TxClient,
    customer: CustomerContext,
    upload: PhotoUpload,
  ): Promise<void> {
    const { bytes, mediaType } = checkedPhoto(upload);
    const sealed = this.vault.seal(bytes, customerOwner(customer));
    // `cashless_app` n'a pas UPDATE sur `profile_photo` (post-roles.sql § 24) : remplacer =
    // supprimer puis insérer.
    await client.query(
      `DELETE FROM profile_photo WHERE owner_type = 'CUSTOMER' AND owner_id = $1`,
      [customer.customerId],
    );
    await client.query(
      `INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
       VALUES ('CUSTOMER', $1, $2, $3, $4, $5)`,
      [customer.customerId, customer.operatorId, mediaType, sealed.ciphertext, sealed.kid],
    );
    // E10 : la photo crée ou remet à jour la ligne de profil, sinon elle échapperait à la purge.
    await client.query(
      `INSERT INTO customer_profile (customer_id, operator_id) VALUES ($1, $2)
       ON CONFLICT (customer_id) DO UPDATE
         SET last_activity_at = clock_timestamp(), anonymized_at = NULL`,
      [customer.customerId, customer.operatorId],
    );
  }

  customerPhoto(customer: CustomerContext): Promise<ProfilePhotoDto> {
    return this.tenantTx.run(customer.operatorId, async (client) => {
      const { rows } = await client.query<PhotoRow>(
        `SELECT media_type, ciphertext, kid FROM profile_photo
          WHERE owner_type = 'CUSTOMER' AND owner_id = $1`,
        [customer.customerId],
      );
      return this.openPhoto(rows[0], customerOwner(customer));
    });
  }

  async deleteCustomerPhoto(client: TxClient, customer: CustomerContext): Promise<void> {
    await client.query(
      `DELETE FROM profile_photo WHERE owner_type = 'CUSTOMER' AND owner_id = $1`,
      [customer.customerId],
    );
  }

  private async readCustomer(
    client: TxClient,
    customerId: string,
  ): Promise<ProfileRow | undefined> {
    const { rows } = await client.query<ProfileRow>(
      `SELECT ${DATE_TEXT} AS birth_date, sex, city, district, updated_at,
              EXISTS (SELECT 1 FROM profile_photo f
                       WHERE f.owner_type = 'CUSTOMER' AND f.owner_id = $1) AS has_photo
         FROM customer_profile WHERE customer_id = $1`,
      [customerId],
    );
    // Sans ligne de profil, une photo peut tout de même exister seulement par erreur : la présence
    // se relit.
    if (rows[0]) return rows[0];
    const photo = await client.query<{ has_photo: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM profile_photo f
                       WHERE f.owner_type = 'CUSTOMER' AND f.owner_id = $1) AS has_photo`,
      [customerId],
    );
    return photo.rows[0]?.has_photo
      ? {
          birth_date: null,
          sex: null,
          city: null,
          district: null,
          has_photo: true,
          updated_at: null,
        }
      : undefined;
  }

  private customerDto(row: ProfileRow | undefined): UserProfileDto {
    return { ...base(row), complete: row?.birth_date != null && row?.sex != null };
  }

  // ----- Personnel (fonctions `staff_*`, personne de la plateforme comprise) -------------------

  async staffProfile(person: Principal): Promise<StaffUserProfileDto> {
    return this.tenantTx.withoutTenant((client) => this.readStaff(client, person));
  }

  putStaffProfile(person: Principal, update: ProfileUpdate): Promise<void> {
    return this.tenantTx.withoutTenant(async (client) => {
      await client.query('SELECT staff_profile_put($1, $2, $3, $4, $5, $6)', [
        person.userId,
        person.operatorId,
        update.birthDate,
        update.sex,
        update.city,
        update.district,
      ]);
    });
  }

  putStaffPhoto(person: Principal, upload: PhotoUpload): Promise<void> {
    const { bytes, mediaType } = checkedPhoto(upload);
    const sealed = this.vault.seal(bytes, staffOwner(person));
    return this.tenantTx.withoutTenant(async (client) => {
      await client.query('SELECT staff_photo_put($1, $2, $3, $4, $5)', [
        person.userId,
        person.operatorId,
        mediaType,
        sealed.ciphertext,
        sealed.kid,
      ]);
    });
  }

  staffPhoto(person: Principal): Promise<ProfilePhotoDto> {
    return this.tenantTx.withoutTenant(async (client) => {
      const { rows } = await client.query<PhotoRow>(
        'SELECT media_type, ciphertext, kid FROM staff_photo_get($1, $2)',
        [person.userId, person.operatorId],
      );
      return this.openPhoto(rows[0], staffOwner(person));
    });
  }

  deleteStaffPhoto(person: Principal): Promise<void> {
    return this.tenantTx.withoutTenant(async (client) => {
      await client.query('SELECT staff_photo_delete($1, $2)', [person.userId, person.operatorId]);
    });
  }

  private async readStaff(client: TxClient, person: Principal): Promise<StaffUserProfileDto> {
    const { rows } = await client.query<StaffProfileRow>(
      `SELECT to_char(birth_date, 'YYYY-MM-DD') AS birth_date, sex, city, district, has_photo,
              phone, phone_verified, updated_at
         FROM staff_profile_get($1, $2)`,
      [person.userId, person.operatorId],
    );
    // Personne désactivée ou d'un autre prestataire : la fonction ne rend aucune ligne.
    const row = rows[0];
    if (!row) throw new ProblemException('NOT_FOUND');
    return {
      ...base(row),
      complete: row.birth_date != null && row.sex != null && row.phone_verified,
      phone: row.phone,
      phone_verified: row.phone_verified,
    };
  }

  // ----- Commun --------------------------------------------------------------------------------

  private openPhoto(row: PhotoRow | undefined, owner: PhotoOwner): ProfilePhotoDto {
    if (!row) throw new ProblemException('NOT_FOUND');
    const clear = this.vault.open(row.ciphertext, row.kid, owner);
    return { media_type: row.media_type, data_base64: clear.toString('base64') };
  }
}
