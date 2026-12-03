import { ApiFailure } from '@/lib/api/bff-client';

export const EVENT_ID = '33333333-3333-4333-8333-333333333333';
export const ORGANIZER_ID = '44444444-4444-4444-8444-444444444444';
export const LEDGER_ID = '55555555-5555-4555-8555-555555555555';

export const EVENT = {
  event_id: EVENT_ID,
  operator_id: '11111111-1111-4111-8111-111111111111',
  organizer_id: ORGANIZER_ID,
  ledger_id: LEDGER_ID,
  name: 'Festival A',
  currency: 'XOF',
  timezone: 'Africa/Dakar',
  status: 'LIVE',
  starts_at: '2026-12-12T20:00:00Z',
  ends_at: '2026-12-14T01:30:00Z',
};

type Handler = (params: Record<string, unknown> | undefined) => unknown;

/** Réponses simulées par opération ; `ApiFailure` ou promesse rejetée → échec. */
export function routeGet(mockGet: jest.Mock, handlers: Record<string, Handler | unknown>) {
  mockGet.mockImplementation(async (op: string, params?: Record<string, unknown>) => {
    const h = op === 'getEvent' && !(op in handlers) ? EVENT : handlers[op];
    const v = typeof h === 'function' ? (h as Handler)(params) : h;
    if (v instanceof ApiFailure) throw v;
    if (v === undefined) throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
    return v;
  });
}

export const page = <T,>(data: T[], extra: Record<string, unknown> = {}) => ({
  data,
  next_cursor: null,
  has_more: false,
  ...extra,
});
