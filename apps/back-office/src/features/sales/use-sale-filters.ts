'use client';
// Lectures des filtres de la liste des ventes (MCH-02) : points de vente et vendeurs connus de l'événement.
// Toutes les opérations sont déjà au relais et conditionnées par `can(op)` ; les lectures sont bornées (NFR-001).
import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { boundedItems, useBoundedItems, type BoundedItems } from '@/lib/api/bounded-count';
import type { Ok } from '@/lib/api/types';
import { useStaff } from '@/lib/staff/staff-context';

type Participation = Ok<'listParticipations'>['data'][number];
type PointOfSale = Ok<'listPointsOfSale'>['data'][number];
type Vendor = Ok<'listVendors'>['data'][number];

/** Au plus 10 participations (puis 10 commerçants) lues en parallèle. */
export const MAX_PARALLEL = 10;

export interface NamedOption {
  id: string;
  name: string;
}

function toOptions(rows: readonly NamedOption[]): NamedOption[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function mergePages<T>(results: readonly { data?: BoundedItems<T> }[]): {
  items: T[];
  capped: boolean;
} {
  return {
    items: results.flatMap((r) => r.data?.items ?? []),
    capped: results.some((r) => r.data?.capped),
  };
}

export interface SaleFilterData {
  /** Le filtre « Point de vente » s'affiche. */
  posEnabled: boolean;
  /** Le filtre « Vendeur » s'affiche. */
  vendorEnabled: boolean;
  posOptions: NamedOption[];
  vendorOptions: NamedOption[];
  posNames: ReadonlyMap<string, string>;
  vendorNames: ReadonlyMap<string, string>;
  /** Liste des points de vente incomplète (plus de 10 participations ou plafond de pages atteint). */
  posPartial: boolean;
  /** Liste des vendeurs incomplète (plus de 10 commerçants ou plafond de pages atteint). */
  vendorPartial: boolean;
}

export function useSaleFilterData(eventId: string): SaleFilterData {
  const { operatorId, can } = useStaff();
  const posEnabled = can('listParticipations') && can('listPointsOfSale') && operatorId !== '';
  const vendorEnabled = can('listParticipations') && can('listVendors') && operatorId !== '';

  const participations = useBoundedItems<Participation>(
    'listParticipations',
    { operator_id: operatorId, event_id: eventId },
    { enabled: posEnabled || vendorEnabled },
  );
  const all = participations.data?.items ?? [];
  const lot = all.slice(0, MAX_PARALLEL);

  const posResults = useQueries({
    queries: lot.map((p) => ({
      queryKey: [
        'bounded',
        'listPointsOfSale',
        { operator_id: operatorId, participation_id: p.participation_id },
        'items',
      ],
      queryFn: () =>
        boundedItems<PointOfSale>('listPointsOfSale', {
          operator_id: operatorId,
          participation_id: p.participation_id,
        }),
      staleTime: 30_000,
      enabled: posEnabled,
    })),
  });

  const allMerchantIds = [...new Set(all.map((p) => p.merchant_id))];
  const merchantIds = allMerchantIds.slice(0, MAX_PARALLEL);
  const vendorResults = useQueries({
    queries: merchantIds.map((merchantId) => ({
      queryKey: ['bounded', 'listVendors', { merchant_id: merchantId }, 'items'],
      queryFn: () => boundedItems<Vendor>('listVendors', { merchant_id: merchantId }),
      staleTime: 30_000,
      enabled: vendorEnabled,
    })),
  });

  const posData = mergePages<PointOfSale>(posResults);
  const vendorData = mergePages<Vendor>(vendorResults);
  const posKey = posData.items.map((p) => p.pos_id + p.name).join('|');
  const vendorKey = vendorData.items.map((v) => v.vendor_id + v.display_name).join('|');

  return useMemo(() => {
    const posOptions = toOptions(posData.items.map((p) => ({ id: p.pos_id, name: p.name })));
    const vendorOptions = toOptions(
      vendorData.items.map((v) => ({ id: v.vendor_id, name: v.display_name })),
    );
    return {
      posEnabled,
      vendorEnabled,
      posOptions,
      vendorOptions,
      posNames: new Map(posOptions.map((o) => [o.id, o.name])),
      vendorNames: new Map(vendorOptions.map((o) => [o.id, o.name])),
      posPartial:
        all.length > MAX_PARALLEL || Boolean(participations.data?.capped) || posData.capped,
      vendorPartial:
        allMerchantIds.length > MAX_PARALLEL ||
        Boolean(participations.data?.capped) ||
        vendorData.capped,
    };
  }, [
    posEnabled,
    vendorEnabled,
    posKey,
    vendorKey,
    all.length,
    participations.data?.capped,
    posData.capped,
    allMerchantIds.length,
    vendorData.capped,
  ]);
}

/** Nom d'un vendeur pour le détail d'une vente ; aucune lecture si le rôle n'a pas `listVendors`. */
export function useVendorName(
  merchantId: string | null | undefined,
  vendorId: string | null | undefined,
): string | undefined {
  const { can } = useStaff();
  const q = useBoundedItems<Vendor>(
    'listVendors',
    { merchant_id: merchantId ?? '' },
    { enabled: can('listVendors') && Boolean(merchantId) && Boolean(vendorId) },
  );
  return q.data?.items.find((v) => v.vendor_id === vendorId)?.display_name;
}
