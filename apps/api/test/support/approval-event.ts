// Événement et terminal minimaux pour les liaisons d'approbation (mission E, WP10) : `staff_role_on_device` exige un
// terminal ACTIF affecté à un événement, et un rôle de portée `EVENT` sur cet événement.
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { createTestDevice } from './fake-device';

export async function seedEventWithDevice(
  db: Client,
  operatorId: string,
  organizerId: string,
): Promise<{ eventId: string; deviceId: string }> {
  const eventId = randomUUID();
  const profile = randomUUID();
  await db.query(
    `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
     VALUES ($1, 'SN', (1000000 + floor(random() * 1000000000))::int, '2026-01-01', 'ORGANIZER')`,
    [profile],
  );
  await db.query(
    `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
     VALUES ($1, $2, $3, 'Événement (test)', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
    [eventId, operatorId, organizerId, profile],
  );
  const device = await createTestDevice(db, { operatorId, eventId, withAgreementKey: false });
  return { eventId, deviceId: device.deviceId };
}
