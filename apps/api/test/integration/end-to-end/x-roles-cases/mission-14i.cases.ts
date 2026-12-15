// Cas de la matrice x-roles : mission 14i (appels des stands, redevance, jours fermés), WP09 ; 19 opérations dont 3 du
// terminal (`DEVICE` seul : `external`, le personnel est seulement refusé par la sonde) et 16 du personnel.
// Chaque cas amorce l'objet que la route désigne (appel, ligne de redevance, jour fermé) pour que le rôle déclaré
// aboutisse (2xx) et que le refus d'un rôle non déclaré vienne du DROIT et non d'un identifiant inconnu.
import { randomUUID } from 'node:crypto';
import { closeEventWithRoyalty } from '../../royalty/royalty-fixtures';
import type { MediaWorld } from '../../../support/media-fixtures';
import type { PreparedCall, XRolesCase, XRolesFixture } from './registry';

const DEVICE_ONLY =
  'DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).';
const REASON = 'Motif de test suffisamment long';

/** Rattachement `SUPERVISOR`/`EVENT` de la personne du rôle (l'écriture du superviseur n'admet que cette portée). */
async function attachSupervisorToEvent(fx: XRolesFixture): Promise<void> {
  await fx.owner((db) =>
    db.query(
      `INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
       SELECT r.user_id, 'SUPERVISOR', 'EVENT', $2::uuid
         FROM role_assignment r
        WHERE r.role = 'SUPERVISOR' AND r.scope_type = 'ORGANIZER' AND r.scope_id = $1::uuid
          AND r.revoked_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM role_assignment e
                           WHERE e.user_id = r.user_id AND e.role = 'SUPERVISOR'
                             AND e.scope_type = 'EVENT' AND e.scope_id = $2::uuid
                             AND e.revoked_at IS NULL)`,
      [fx.ids.organizer_id, fx.ids.event_id],
    ),
  );
}

/** Appel OUVERT neuf (terminal, point de vente et participation neufs : un seul appel ouvert par terminal). */
async function openCall(fx: XRolesFixture): Promise<string> {
  const callId = randomUUID();
  await fx.owner(async (db) => {
    const merchant = randomUUID();
    const part = randomUUID();
    const pos = randomUUID();
    const device = randomUUID();
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id)
       VALUES ($1, 'MERCHANT', $2, 'Commerçant matrice appels', 'SN', $3)`,
      [merchant, fx.ids.operator_id, fx.ids.organizer_id],
    );
    await db.query(
      `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
       VALUES ($1, $2, $3, $4, 'EXTERNAL', $4)`,
      [part, fx.ids.operator_id, fx.ids.event_id, merchant],
    );
    await db.query(
      `INSERT INTO point_of_sale (id, operator_id, participation_id, name) VALUES ($1, $2, $3, $4)`,
      [pos, fx.ids.operator_id, part, `Stand ${pos.slice(0, 8)}`],
    );
    await db.query(
      `INSERT INTO device (id, operator_id, kind, app_mode, event_id, pos_id, serial, status)
       VALUES ($1, $2, 'POS', 'CATALOG_POS', $3, $4, $5, 'ACTIVE')`,
      [device, fx.ids.operator_id, fx.ids.event_id, pos, `XR-CALL-${device.slice(0, 8)}`],
    );
    await db.query(
      `INSERT INTO stand_call (id, operator_id, event_id, device_id, pos_id, reason)
       VALUES ($1, $2, $3, $4, $5, 'CASH')`,
      [callId, fx.ids.operator_id, fx.ids.event_id, device, pos],
    );
  });
  return callId;
}

/** Ligne de redevance neuve, à valider (événement mené au CLOSED ; les identifiants du monde suffisent). */
async function freshLine(fx: XRolesFixture): Promise<string> {
  const world = { ids: { eventA: fx.ids.event_id } } as unknown as MediaWorld;
  const { lineId } = await closeEventWithRoyalty(
    world,
    fx.ids.operator_id!,
    fx.ids.organizer_id!,
    10_000,
    1_800,
  );
  if (!lineId) throw new Error('ligne de redevance non née');
  return lineId;
}

let day = 0;
const call = (method: PreparedCall['method'], path: string, body?: unknown): PreparedCall => ({
  method,
  path,
  body,
});

export const cases: XRolesCase[] = [
  // ----- appels des stands : les trois routes du terminal
  { operationId: 'createStandCall', external: DEVICE_ONLY },
  { operationId: 'getCurrentStandCall', external: DEVICE_ONLY },
  { operationId: 'cancelStandCall', external: DEVICE_ONLY },
  // ----- appels des stands : personnel (lecture SUPERVISOR de l'événement, ORGANIZER_ADMIN, OPERATOR_ADMIN)
  {
    operationId: 'listEventStandCalls',
    prepare: async (fx, role) => {
      if (role === 'SUPERVISOR') await attachSupervisorToEvent(fx);
      return call('GET', `/events/${fx.ids.event_id}/stand-calls`);
    },
  },
  {
    operationId: 'getStandCall',
    prepare: async (fx, role) => {
      if (role === 'SUPERVISOR') await attachSupervisorToEvent(fx);
      return call('GET', `/stand-calls/${await openCall(fx)}`);
    },
  },
  {
    operationId: 'takeStandCall',
    prepare: async (fx, role) => {
      if (role === 'SUPERVISOR') await attachSupervisorToEvent(fx);
      return call('POST', `/stand-calls/${await openCall(fx)}/take`, {});
    },
  },
  {
    operationId: 'closeStandCall',
    prepare: async (fx, role) => {
      const id = await openCall(fx);
      if (role === 'SUPERVISOR') {
        await attachSupervisorToEvent(fx);
        await fx.call('SUPERVISOR', call('POST', `/stand-calls/${id}/take`, {}));
      }
      return call('POST', `/stand-calls/${id}/close`, { outcome: 'NO_ACTION' });
    },
  },
  // ----- redevance : lectures (PLATFORM_ADMIN, OPERATOR_ADMIN)
  { operationId: 'listRoyaltyLines' },
  {
    operationId: 'getRoyaltyLine',
    prepare: async (fx) => call('GET', `/royalty-lines/${await freshLine(fx)}`),
  },
  { operationId: 'getRoyaltyContestDelay' },
  // ----- redevance : écritures de la plateforme
  {
    operationId: 'validateRoyaltyLine',
    prepare: async (fx) => call('POST', `/royalty-lines/${await freshLine(fx)}/validate`, {}),
  },
  {
    operationId: 'blockRoyaltyLine',
    prepare: async (fx) =>
      call('POST', `/royalty-lines/${await freshLine(fx)}/block`, { reason: REASON }),
  },
  {
    operationId: 'unblockRoyaltyLine',
    prepare: async (fx) => {
      const id = await freshLine(fx);
      await fx.call(
        'PLATFORM_ADMIN',
        call('POST', `/royalty-lines/${id}/block`, { reason: REASON }),
      );
      return call('POST', `/royalty-lines/${id}/unblock`);
    },
  },
  {
    operationId: 'setRoyaltyContestDelay',
    prepare: (fx) =>
      call('PUT', `/operators/${fx.ids.operator_id}/royalty-contest-delay`, { days: 15 }),
  },
  // ----- redevance : écritures du prestataire
  {
    operationId: 'confirmRoyaltyPayment',
    prepare: async (fx) => {
      const id = await freshLine(fx);
      await fx.call('PLATFORM_ADMIN', call('POST', `/royalty-lines/${id}/validate`, {}));
      return call('POST', `/royalty-lines/${id}/confirm-payment`, {
        paid_on: '2026-12-05',
        reference: `VIR-XR-${id.slice(0, 8)}`,
      });
    },
  },
  {
    operationId: 'contestRoyaltyLine',
    prepare: async (fx) =>
      call('POST', `/royalty-lines/${await freshLine(fx)}/contest`, { reason: REASON }),
  },
  // ----- jours fermés (PLATFORM_ADMIN seul)
  {
    operationId: 'listClosedDays',
    prepare: () => call('GET', '/platform/closed-days?country_code=SN'),
  },
  {
    operationId: 'addClosedDay',
    // Date fixe unique par appel (an 2100 et suivants : aucun risque de heurter le calendrier de démonstration).
    prepare: () => {
      day += 1;
      const on = new Date(Date.UTC(2100 + Math.floor(day / 360), 0, 1 + (day % 360)));
      return call('POST', '/platform/closed-days', {
        country_code: 'SN',
        kind: 'DATED',
        on_date: on.toISOString().slice(0, 10),
        label: 'Jour de la matrice',
      });
    },
  },
  {
    operationId: 'removeClosedDay',
    prepare: async (fx) => {
      const id = randomUUID();
      await fx.owner((db) =>
        db.query(
          `INSERT INTO closed_day (id, country_code, kind, on_date, label, created_by)
           VALUES ($1, 'ZZ', 'DATED', date '3000-01-01' + $2::int, 'Jour fermé de la matrice', $3)`,
          [id, Math.floor(Math.random() * 3_000_000), randomUUID()],
        ),
      );
      day += 1;
      return call('DELETE', `/platform/closed-days/${id}`);
    },
  },
];
