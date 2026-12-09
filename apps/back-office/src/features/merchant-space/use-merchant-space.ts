'use client';
import type { Ok } from '@/lib/api/types';
import { useCursorList, type CursorList } from '@/lib/api/use-cursor-list';
import { useShell } from '@/app/[locale]/(staff)/shell/shell-context';

export type MerchantEventRow = Ok<'listMerchantEvents'>['data'][number];

/**
 * Commerçant courant : celui de l'espace `MCH` (espace choisi, sinon le premier espace commerçant de la
 * personne). Jamais lu dans l'adresse : l'API juge de toute façon, mais on n'envoie que ce que la personne détient.
 */
export function useMerchantId(): string | undefined {
  const { space, spaces } = useShell();
  const own = space?.profile === 'MCH' ? space : spaces.find((s) => s.profile === 'MCH');
  return own?.scopeType === 'MERCHANT' && own.scopeId ? own.scopeId : undefined;
}

/**
 * Événements du commerçant. Mêmes paramètres partout (écran, tableau de bord, sélecteur) : même clé de cache,
 * une seule lecture. Sans commerçant, `merchant_id` reste vide et rien n'est demandé par l'appelant.
 */
export function useMerchantEvents(merchantId: string): CursorList<MerchantEventRow> {
  return useCursorList<MerchantEventRow>('listMerchantEvents', {
    merchant_id: merchantId,
    status: undefined,
  });
}
