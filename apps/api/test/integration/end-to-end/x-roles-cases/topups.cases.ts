// Cas de la matrice x-roles : topups (mission routes-backoffice, WP10 ; interfaces.md §3, research D3).
import { actHash } from '../../../../src/approval/onsite/act-hash';
import { tapBody } from '../../../support/media-fixtures';
import { issueApproval } from '../../../support/terminal-realm-tokens';
import type { XRolesCase } from './registry';
import type { XRolesWorld } from './world';

export const cases: XRolesCase[] = [
  {
    operationId: 'createDeskTopup',
    device: true,
    prepare: (fx) => ({
      method: 'POST',
      path: `/topups/desk`,
      body: {
        tap: fx.tap(),
        amount: 1000,
        currency: 'XOF',
        method: 'CASH',
        occurred_at: new Date().toISOString(),
      },
    }),
  },
  {
    // Jeton d'un superviseur fourni : sans lui, la garde rend `APPROVAL_REQUIRED` avant tout contrôle de rôle.
    operationId: 'correctDeskTopup',
    device: true,
    note: 'La recharge à annuler est faite par le guichet ; le droit de la personne est jugé dans la route.',
    prepare: async (fx) => {
      const { cash } = fx as XRolesWorld;
      const { w } = cash;
      const media = await cash.fresh(cash.batches.plain);
      await cash.activate(media);
      const made = await cash.topup(cash.topupBody(media, 1000));
      if (made.status !== 201) throw new Error(`recharge refusée : ${String(made.body.code)}`);
      const supervisor = await fx.owner(async (db) => {
        const person = await w.idp.createPerson(db, {
          operatorId: w.ops.a,
          roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: w.ids.eventA }],
        });
        return person;
      });
      const path = `/topups/desk/${String(made.body.transaction_id)}/correction`;
      const body = {
        mode: 'CANCEL',
        currency: 'XOF',
        reason: 'CASH_NOT_RECEIVED',
        tap: tapBody(media, 100_000),
        cash_session_id: cash.session.sessionId,
        occurred_at: new Date().toISOString(),
      };
      const approval = await fx.owner((db) =>
        issueApproval(w.idp.terminal, db, {
          approver: supervisor,
          operatorId: w.ops.a,
          deviceId: cash.device.deviceId,
          act: 'correctDeskTopup',
          actHash: actHash('POST', `/v1${path}`, body),
        }),
      );
      return {
        method: 'POST',
        path,
        body,
        headers: { 'X-Approval-Token': approval, 'X-Authority-Epoch': '0' },
      };
    },
  },
  {
    operationId: 'initiatePspTopup',
    unplayable:
      'Le chemin de guichet de la garde PSP exige un marqueur de terminal (certificat client ou Signature) que le faux d’identité en clair ne présente pas : 401 avant tout contrôle de rôle. Preuve : topup-isolation (HTTPS, identité réelle) ; limite reprise en WP11.',
  },
  {
    operationId: 'getPspTopup',
    unplayable:
      'Le chemin de guichet de la garde PSP exige un marqueur de terminal (certificat client ou Signature) que le faux d’identité en clair ne présente pas : 401 avant tout contrôle de rôle. Preuve : topup-isolation (HTTPS, identité réelle) ; limite reprise en WP11.',
  },
  {
    operationId: 'cancelPspTopup',
    unplayable:
      'Le chemin de guichet de la garde PSP exige un marqueur de terminal (certificat client ou Signature) que le faux d’identité en clair ne présente pas : 401 avant tout contrôle de rôle. Preuve : topup-isolation (HTTPS, identité réelle) ; limite reprise en WP11.',
  },
];
