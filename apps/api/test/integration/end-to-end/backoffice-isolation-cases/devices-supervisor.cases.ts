// Cas d'isolement de `listDevices` et `getDevice` après l'ajout du `SUPERVISOR` (14h, WP03, ADR-326) : le
// personnel de B (dont un superviseur) ne lit ni la liste ni le détail des terminaux de l'événement de A, et aucun
// identifiant ni numéro de série de A n'apparaît dans la réponse. `listDevices` est « selfScoped » : la personne de
// B reçoit SA liste (celle de B), le balayage vérifie qu'aucune donnée de A n'y figure. Le cas du superviseur
// rattaché à un événement (EVENT) de B est dans `device-admin-supervisor.spec.ts`.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.supervisorDeviceId) return;
  const id = randomUUID();
  const serial = `ISO-SUP-${id.slice(0, 8)}`;
  await withOwner((db) =>
    db.query(
      `INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial, status)
       VALUES ($1, $2, 'POS', 'CATALOG_POS', $3, $4, 'ACTIVE')`,
      [id, fx.w.ops.a, fx.w.ids.eventA, serial],
    ),
  );
  fx.data.supervisorDeviceId = id;
  fx.secrets.push(id, serial);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listDevices',
    method: 'GET',
    path: (fx) => `/devices?event_id=${fx.w.ids.eventA}`,
    prepare,
    selfScoped: true,
    note: 'Liste filtrée sur l’événement de A : le personnel de B reçoit 200 et une liste vide, sans donnée de A.',
  },
  {
    operationId: 'getDevice',
    method: 'GET',
    path: (fx) => `/devices/${fx.data.supervisorDeviceId}`,
    prepare,
  },
];
