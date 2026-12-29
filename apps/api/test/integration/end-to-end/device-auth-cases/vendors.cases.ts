// Cas de la matrice des preuves pour les routes de terminal des vendeurs (mission 5b, lot WP09,
// T043 ; C-003). Amorçage : le terminal de la matrice est affecté à un point de vente d'un
// commerçant du prestataire A, qui a un vendeur au PIN connu. L'ouverture de session est appelée
// avec le BON PIN (`201`) : un `401` métier se confondrait avec un refus de preuve.
import { testPinDigester } from '../../../support/app';
import { withOwner } from '../../../support/db';
import { asOperator, assignPos, seedPos, seedVendor } from '../../vendors/vendor-fixtures';
import type { CaseContext, CaseFile, RouteCase } from './registry';

const PIN = '246810';

export const controllers: CaseFile['controllers'] = ['VendorSessionsController'];

export function cases(_ctx: CaseContext): Record<string, RouteCase> {
  let vendorId = '';
  const prepare = async (ctx: CaseContext): Promise<void> => {
    if (vendorId !== '') return;
    const hasher = testPinDigester();
    const pinHash = await hasher.hash(PIN);
    vendorId = await withOwner(async (db) => {
      // Terminal déjà affecté (`payments.cases.ts`, session ouverte) : on le laisse où il est. Le
      // déplacer chez un autre commerçant ferait refuser son vendeur (ADR-277, mission AL).
      const held = await db.query<{ merchant_id: string }>(
        `SELECT mp.merchant_id FROM device d
           JOIN point_of_sale p ON p.id = d.pos_id
           JOIN merchant_participation mp ON mp.id = p.participation_id
          WHERE d.id = $1`,
        [ctx.terminal.deviceId],
      );
      let merchantId = held.rows[0]?.merchant_id;
      if (!merchantId) {
        const pos = await seedPos(db, { operatorId: ctx.w.ops.a, eventId: ctx.w.ids.eventA });
        // Compte du commerçant de la participation : sans lui, une vente de ce terminal (lot WP11,
        // `payments.cases.ts`) serait refusée par le moteur.
        await asOperator(db, ctx.w.ops.a, () =>
          db.query('SELECT open_participation_account($1)', [pos.participationId]),
        );
        await assignPos(db, ctx.terminal.deviceId, pos.posId);
        merchantId = pos.merchantId;
      }
      return seedVendor(db, {
        operatorId: ctx.w.ops.a,
        merchantId,
        actorId: ctx.w.operatorAdminA.userId,
        displayName: 'Vendeur de la matrice',
        pinHash,
      });
    });
  };
  return {
    'GET /vendor-sessions/vendors': {
      server: 'api',
      path: () => '/vendor-sessions/vendors',
      ok: 200,
      prepare,
    },
    'POST /vendor-sessions': {
      server: 'api',
      path: () => '/vendor-sessions',
      body: () => ({ vendor_id: vendorId, pin: PIN }),
      ok: 201,
      prepare,
    },
    'DELETE /vendor-sessions/current': {
      server: 'api',
      path: () => '/vendor-sessions/current',
      ok: 204,
      prepare,
    },
  };
}
