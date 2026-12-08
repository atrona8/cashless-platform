// Appels des stands (mission 14i, lot WP03 ; contrat : StandCallCreate, StandCallClose, StandCallDeviceView,
// StandCall). Corps strictes : un champ inconnu est refusé (422), jamais ignoré ; aucun identifiant de terminal,
// de prestataire ni de personne n'est lu dans un corps.
import { objectBody, unprocessable } from '../organization/platform/platform.dto';

export const STAND_CALL_REASONS = [
  'CANCELLATION',
  'WRISTBAND_REFUSED',
  'TERMINAL',
  'CASH',
  'OTHER',
] as const;
/** Issues que le superviseur peut poser (jamais `CANCELLED_BY_STAND`, réservée au terminal). */
export const STAND_CALL_CLOSE_OUTCOMES = [
  'RESOLVED',
  'CANCELLATION_REQUESTED',
  'REFERRED_TO_OPERATOR',
  'NO_ACTION',
] as const;
export const STAND_CALL_STATUSES = ['OPEN', 'TAKEN', 'CLOSED'] as const;

export type StandCallReason = (typeof STAND_CALL_REASONS)[number];
export type StandCallCloseOutcome = (typeof STAND_CALL_CLOSE_OUTCOMES)[number];
export type StandCallStatus = (typeof STAND_CALL_STATUSES)[number];

export interface StandCallCreateInput {
  reason: StandCallReason;
  note: string | null;
}

function onlyKeys(body: Record<string, unknown>, allowed: readonly string[]): void {
  for (const key of Object.keys(body))
    if (!allowed.includes(key)) throw unprocessable(`Champ inconnu : ${key}.`);
}

export function parseStandCallCreate(raw: unknown): StandCallCreateInput {
  const body = objectBody(raw);
  onlyKeys(body, ['reason', 'note']);
  const reason = body.reason;
  if (typeof reason !== 'string' || !(STAND_CALL_REASONS as readonly string[]).includes(reason))
    throw unprocessable('reason : valeur inconnue.');
  const note = body.note;
  if (note === undefined || note === null) return { reason: reason as StandCallReason, note: null };
  if (typeof note !== 'string' || note.length > 140)
    throw unprocessable('note : texte de 140 caractères au plus.');
  return { reason: reason as StandCallReason, note: note.trim() === '' ? null : note };
}

export function parseStandCallClose(raw: unknown): StandCallCloseOutcome {
  const body = objectBody(raw);
  onlyKeys(body, ['outcome']);
  const outcome = body.outcome;
  if (
    typeof outcome !== 'string' ||
    !(STAND_CALL_CLOSE_OUTCOMES as readonly string[]).includes(outcome)
  )
    throw unprocessable('outcome : valeur inconnue ou réservée au terminal.');
  return outcome as StandCallCloseOutcome;
}

export function parseStandCallStatus(raw: unknown): StandCallStatus | undefined {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string' || !(STAND_CALL_STATUSES as readonly string[]).includes(raw))
    throw unprocessable('status : OPEN, TAKEN ou CLOSED attendu.');
  return raw as StandCallStatus;
}

/** Colonnes lues pour `StandCall` ; `taken_by_name` vient de `app_user.display_name`. */
export const STAND_CALL_SELECT = `
  c.id, c.event_id, c.device_id, d.serial AS device_serial, c.pos_id, p.name AS pos_name,
  c.reason, c.note, c.status, c.created_at, c.taken_by, tu.display_name AS taken_by_name, c.taken_at,
  c.closed_by, c.closed_at, c.outcome,
  to_char(c.taken_at AT TIME ZONE ev.timezone, 'HH24:MI') AS taken_hhmm`;
export const STAND_CALL_FROM = `
  FROM stand_call c
  JOIN device d ON d.id = c.device_id
  JOIN point_of_sale p ON p.id = c.pos_id
  JOIN event ev ON ev.id = c.event_id
  LEFT JOIN app_user tu ON tu.id = c.taken_by`;

export interface StandCallRow {
  id: string;
  event_id: string;
  device_id: string;
  device_serial: string;
  pos_id: string;
  pos_name: string;
  reason: StandCallReason;
  note: string | null;
  status: StandCallStatus;
  created_at: Date;
  taken_by: string | null;
  taken_by_name: string | null;
  taken_at: Date | null;
  closed_by: string | null;
  closed_at: Date | null;
  outcome: string | null;
  taken_hhmm: string | null;
}

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);

export function standCallDto(row: StandCallRow) {
  return {
    call_id: row.id,
    event_id: row.event_id,
    device_id: row.device_id,
    device_serial: row.device_serial,
    pos_id: row.pos_id,
    pos_name: row.pos_name,
    reason: row.reason,
    note: row.note,
    status: row.status,
    created_at: row.created_at.toISOString(),
    taken_by: row.taken_by,
    taken_by_name: row.taken_by_name,
    taken_at: iso(row.taken_at),
    closed_by: row.closed_by,
    closed_at: iso(row.closed_at),
    outcome: row.outcome,
  };
}

/** Ce que le terminal voit : ni identifiant de personne, ni numéro de série, ni autre terminal. */
export function standCallDeviceDto(row: StandCallRow) {
  return {
    call_id: row.id,
    status: row.status,
    reason: row.reason,
    created_at: row.created_at.toISOString(),
    taken_at: iso(row.taken_at),
    taken_by_name: row.taken_by_name,
    closed_at: iso(row.closed_at),
    outcome: row.outcome,
  };
}
