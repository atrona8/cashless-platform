'use client';
// Enveloppe des trois écritures sur un terminal : corps `{ reason }` (10 à 500 caractères), mise à jour de la
// fiche avec le `DeviceAdminDetail` rendu par l'API (aucun calcul local du statut), invalidation de la liste.
// L'envoi lui-même passe par `WriteDialog` (donc `useWrite` : clé d'idempotence stable, réauthentification).
import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';

export type DeviceActionOp = 'suspendDevice' | 'reactivateDevice' | 'revokeDevice';
export const REASON_MIN = 10;
export const REASON_MAX = 500;

export interface DeviceActionMessages {
  tooShort: string;
  conflict: string;
}

/** Échec porté sous le champ motif (pointeur `/reason`), sans appel au relais. */
export function reasonFailure(status: number, code: string, message: string): ApiFailure {
  return new ApiFailure({ status, code, fieldErrors: [{ pointer: '/reason', message }] });
}

export function useDeviceAction(deviceId: string, op: DeviceActionOp, msg: DeviceActionMessages) {
  const qc = useQueryClient();
  const run = useCallback(
    async (idempotencyKey: string, reason: string): Promise<Ok<'getDevice'>> => {
      // Contrôle avant l'envoi ; l'API juge aussi (`VALIDATION_FAILED`, affiché sous le même champ).
      if (reason.length < REASON_MIN) throw reasonFailure(400, 'VALIDATION_FAILED', msg.tooShort);
      try {
        return await bffPost<Ok<'getDevice'>>(
          op,
          { device_id: deviceId },
          { reason },
          { idempotencyKey },
        );
      } catch (err) {
        if (err instanceof ApiFailure && err.status === 409 && err.code === 'CONFLICT_STATE') {
          // Statut de départ périmé : relire la fiche pour montrer le statut réel.
          void qc.invalidateQueries({ queryKey: ['getDevice', deviceId] });
          throw reasonFailure(409, 'CONFLICT_STATE', msg.conflict);
        }
        throw err;
      }
    },
    [qc, deviceId, op, msg.tooShort, msg.conflict],
  );
  const onDone = useCallback(
    (detail: Ok<'getDevice'>) => {
      qc.setQueryData(['getDevice', deviceId], detail);
      void qc.invalidateQueries({ queryKey: ['listDevices'] });
    },
    [qc, deviceId],
  );
  return { run, onDone };
}
