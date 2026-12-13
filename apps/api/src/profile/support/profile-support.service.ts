// Lecture nominative du profil par le support (mission K, WP08 ; interfaces.md §3.4, E3, E5 ;
// FR-007, FR-008, FR-009, NFR-001, NFR-003, C-004). `OPERATOR_ADMIN` de son prestataire,
// `PLATFORM_ADMIN` par le prestataire du chemin : dans les deux cas le prestataire est
// `actor.operatorId` (jamais un corps ni une requête d'URL), la lecture est un SELECT direct sous
// la RLS de ce prestataire, et une personne de la plateforme (`operator_id` NULL) n'est jamais lue
// ici. Chaque lecture réussie écrit UNE ligne d'audit dans la même transaction : identifiants seuls
// (`before` et `after` NULL), jamais une valeur du profil. Compte inconnu ou d'un autre prestataire
// : 404, sans ligne d'audit. Cette lecture ne pose pas `last_activity_at` (seul l'utilisateur la
// pose). À faire relire par une personne : droit nouveau sur des données personnelles.
import { Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import type { TenantActor } from '../../organization/tenant/tenant-access';
import { ProfilePhotoVault, type PhotoOwner } from '../vault/profile-photo-vault';
import type {
  ProfilePhotoDto,
  StaffUserProfileDto,
  UserProfileDto,
} from '../self/profile-self.service';

type Subject = 'CUSTOMER' | 'APP_USER';

interface ProfileRow {
  birth_date: string | null;
  sex: string | null;
  city: string | null;
  district: string | null;
  has_photo: boolean;
  updated_at: Date | null;
}

interface StaffRow extends ProfileRow {
  phone: string | null;
  phone_verified: boolean;
}

interface PhotoRow {
  media_type: 'image/jpeg' | 'image/png';
  ciphertext: Buffer;
  kid: string;
}

const base = (row: ProfileRow) => ({
  birth_date: row.birth_date,
  sex: row.sex,
  city: row.city,
  district: row.district,
  has_photo: row.has_photo,
  updated_at: row.updated_at ? row.updated_at.toISOString() : null,
});

const PHOTO_EXISTS = (type: Subject, idColumn: string) =>
  `EXISTS (SELECT 1 FROM profile_photo f WHERE f.owner_type = '${type}' AND f.owner_id =
    ${idColumn})`;

@Injectable()
export class ProfileSupportService {
  constructor(
    private readonly audit: AuditService,
    private readonly vault: ProfilePhotoVault,
  ) {}

  async customerProfile(
    client: TxClient,
    actor: TenantActor,
    customerId: string,
  ): Promise<UserProfileDto> {
    const { rows } = await client.query<ProfileRow>(
      `SELECT to_char(p.birth_date, 'YYYY-MM-DD') AS birth_date, p.sex, p.city, p.district,
              ${PHOTO_EXISTS('CUSTOMER', 'i.customer_id')} AS has_photo, p.updated_at
         FROM customer_identity i
         LEFT JOIN customer_profile p ON p.customer_id = i.customer_id
        WHERE i.customer_id = $1 AND i.operator_id = $2`,
      [customerId, actor.operatorId],
    );
    const row = rows[0];
    if (!row) throw new ProblemException('NOT_FOUND');
    await this.record(client, actor, 'PROFILE_VIEWED', 'CUSTOMER', customerId);
    return { ...base(row), complete: row.birth_date != null && row.sex != null };
  }

  async staffProfile(
    client: TxClient,
    actor: TenantActor,
    userId: string,
  ): Promise<StaffUserProfileDto> {
    const { rows } = await client.query<StaffRow>(
      `SELECT to_char(p.birth_date, 'YYYY-MM-DD') AS birth_date, p.sex, p.city, p.district,
              ${PHOTO_EXISTS('APP_USER', 'a.id')} AS has_photo, p.updated_at,
              a.phone, a.phone_verified_at IS NOT NULL AS phone_verified
         FROM app_user a
         LEFT JOIN staff_profile p ON p.user_id = a.id
        WHERE a.id = $1 AND a.operator_id = $2 AND a.status = 'ACTIVE'`,
      [userId, actor.operatorId],
    );
    const row = rows[0];
    if (!row) throw new ProblemException('NOT_FOUND');
    await this.record(client, actor, 'PROFILE_VIEWED', 'APP_USER', userId);
    return {
      ...base(row),
      complete: row.birth_date != null && row.sex != null && row.phone_verified,
      phone: row.phone,
      phone_verified: row.phone_verified,
    };
  }

  customerPhoto(
    client: TxClient,
    actor: TenantActor,
    customerId: string,
  ): Promise<ProfilePhotoDto> {
    return this.photo(client, actor, 'CUSTOMER', customerId);
  }

  staffPhoto(client: TxClient, actor: TenantActor, userId: string): Promise<ProfilePhotoDto> {
    return this.photo(client, actor, 'APP_USER', userId);
  }

  /** Photo : le compte doit exister chez ce prestataire ; absente, 404 sans ligne d'audit. */
  private async photo(
    client: TxClient,
    actor: TenantActor,
    type: Subject,
    id: string,
  ): Promise<ProfilePhotoDto> {
    const join =
      type === 'CUSTOMER'
        ? 'customer_identity o ON o.customer_id = f.owner_id'
        : `app_user o ON o.id = f.owner_id AND o.status = 'ACTIVE'`;
    const { rows } = await client.query<PhotoRow>(
      `SELECT f.media_type, f.ciphertext, f.kid
         FROM profile_photo f
         JOIN ${join} AND o.operator_id = $3
        WHERE f.owner_type = $1 AND f.owner_id = $2`,
      [type, id, actor.operatorId],
    );
    const row = rows[0];
    if (!row) throw new ProblemException('NOT_FOUND');
    const holder: PhotoOwner = { type, id, operatorId: actor.operatorId };
    const clear = this.vault.open(row.ciphertext, row.kid, holder);
    await this.record(client, actor, 'PROFILE_PHOTO_VIEWED', type, id);
    return { media_type: row.media_type, data_base64: clear.toString('base64') };
  }

  private record(
    client: TxClient,
    actor: TenantActor,
    action: 'PROFILE_VIEWED' | 'PROFILE_PHOTO_VIEWED',
    objectType: Subject,
    objectId: string,
  ): Promise<void> {
    return this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action,
      objectType,
      objectId,
    });
  }
}
