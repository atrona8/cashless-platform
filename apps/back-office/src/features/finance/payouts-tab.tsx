'use client';
import { PlatformModelPayouts } from '@/features/payouts/platform-model';
import type { FinanceEvent } from './use-finance-event';

/** Onglet « Versements » : la plateforme agit, le prestataire lit et demande ; l'API juge. */
export function PayoutsTab({ event }: { event: FinanceEvent }) {
  return <PlatformModelPayouts event={event} />;
}
