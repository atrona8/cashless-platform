'use client';
import { useQueries, useQuery } from '@tanstack/react-query';
import { bffGet } from '@/lib/api/bff-client';
import type { BffOperationId, CursorPage } from '@/lib/api/types';
import { useStaff } from '@/lib/staff/staff-context';
import { NAME_SOURCES } from './sources';
import type { ObjectType } from './types';

const STALE_MS = 5 * 60 * 1000;
const USER_PAGE_SIZE = 100;
const USER_MAX_PAGES = 5;

type Params = Record<string, string>;

/** Paramètres de chemin de la lecture d'un objet ; `null` si le chemin ne peut pas être construit. */
function pathParams(type: ObjectType, id: string, operatorId: string): Params | null {
  switch (type) {
    case 'operator':
      return { operator_id: id };
    case 'jurisdiction':
      return { profile_id: id };
    case 'event':
      return operatorId ? { operator_id: operatorId, event_id: id } : null;
    case 'organizer':
      return operatorId ? { operator_id: operatorId, organizer_id: id } : null;
    case 'merchant':
      return operatorId ? { operator_id: operatorId, merchant_id: id } : null;
    case 'pos':
      return operatorId ? { operator_id: operatorId, pos_id: id } : null;
    case 'participation':
      return operatorId ? { operator_id: operatorId, participation_id: id } : null;
    case 'device':
      return { device_id: id };
    case 'media_batch':
      return operatorId ? { operator_id: operatorId, batch_id: id } : null;
    default:
      return null;
  }
}

/** Seul `display_name` est lu : ni e-mail ni téléphone n'entrent dans la mémoire du résolveur. */
async function readUsers(operatorId: string): Promise<Record<string, string>> {
  const names: Record<string, string> = {};
  let cursor: string | undefined;
  for (let page = 0; page < USER_MAX_PAGES; page += 1) {
    const res = await bffGet<CursorPage<{ user_id: string; display_name?: string | null }>>(
      'listUsers',
      { operator_id: operatorId, cursor, limit: USER_PAGE_SIZE },
    );
    for (const u of res.data) if (u.display_name) names[u.user_id] = u.display_name;
    if (!res.has_more || !res.next_cursor) break;
    cursor = res.next_cursor;
  }
  return names;
}

async function readName(type: ObjectType, id: string, operatorId: string): Promise<string> {
  const source = NAME_SOURCES[type];
  const params = pathParams(type, id, operatorId);
  if (!source.operationId || source.fields.length === 0 || !params) return '';
  const res = await bffGet<Record<string, unknown>>(
    source.operationId as BffOperationId, // toutes les lectures de NAME_SOURCES sont au relais
    params,
  );
  for (const field of source.fields) {
    const value = res[field];
    if (typeof value === 'string' && value.trim() !== '')
      return type === 'participation' ? readName('merchant', value, operatorId) : value;
  }
  return '';
}

/**
 * Nom d'un objet pour `ObjectLabel`. Le droit (`can`) est testé avant toute lecture : sans droit, sans
 * source, sans identifiant, aucun appel. Un échec rend `undefined` (jamais d'exception).
 */
export function useObjectName(type: ObjectType, id: string): string | undefined {
  const { can, operatorId } = useStaff();
  const operationId = NAME_SOURCES[type].operationId;
  const isUser = type === 'user';
  const buildable = isUser ? operatorId !== '' : pathParams(type, id, operatorId) !== null;
  const enabled = operationId !== null && id !== '' && can(operationId) && buildable;

  const query = useQuery<string | Record<string, string>>({
    queryKey: isUser ? ['name', 'user', '*list*'] : ['name', type, id],
    queryFn: () => (isUser ? readUsers(operatorId) : readName(type, id, operatorId)),
    enabled,
    staleTime: STALE_MS,
    retry: false, // 403 et 404 n'ont pas de nouvel essai ; un échec garde simplement l'identifiant seul
  });

  if (!enabled || query.data === undefined) return undefined;
  const name = typeof query.data === 'string' ? query.data : query.data[id];
  return name ? name : undefined;
}

/** Noms de plusieurs objets (libellés d'une liste de choix) : mêmes droits et même mémoire que `useObjectName`. */
export function useObjectNames(
  items: readonly { type: Exclude<ObjectType, 'user'>; id: string }[],
): (string | undefined)[] {
  const { can, operatorId } = useStaff();
  return useQueries({
    queries: items.map(({ type, id }) => {
      const operationId = NAME_SOURCES[type].operationId;
      return {
        queryKey: ['name', type, id],
        queryFn: () => readName(type, id, operatorId),
        enabled:
          operationId !== null && can(operationId) && pathParams(type, id, operatorId) !== null,
        staleTime: STALE_MS,
        retry: false,
      };
    }),
  }).map((q) => q.data || undefined);
}
