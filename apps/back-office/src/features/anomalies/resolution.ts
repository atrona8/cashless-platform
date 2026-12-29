import type { components } from '@cashless/contracts';
import type { Anomaly } from './kinds';

export type AnomalyResolution = components['schemas']['AnomalyResolution'];

/** Action de la demande à deux selon le type d'anomalie (ADR-433) ; liste fermée. */
export const RESOLUTION_ACTIONS: Partial<Record<Anomaly['kind'], string>> = {
  OFFLINE_SHORTFALL: 'ANOMALY_RESOLUTION',
  LATE_OFFLINE_SYNC: 'ADJUSTMENT',
  NON_COMPLIANT_OPERATION: 'ADJUSTMENT',
};

export function isResolutionAction(action: string): boolean {
  return action === 'ADJUSTMENT' || action === 'ANOMALY_RESOLUTION';
}
