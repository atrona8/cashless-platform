// Pagination et forme des notifications du personnel (mission 14m, WP05 ; `StaffNotification` du contrat). Aucun texte
// n'est stocké : la ligne ne porte que le genre, l'événement, l'étape et le numéro du rappel.
import { invalid, isUuid, unprocessable } from '../organization/platform/platform.dto';

/** Rappels sans action avant l'escalade (4e rappel : escalade ; contrat `reminders_before_escalation`). */
export const REMINDERS_BEFORE_ESCALATION = 3;

export interface StaffNotification {
  id: string;
  kind: 'CLOSING_REMINDER' | 'CLOSING_ESCALATION';
  event_id: string;
  event_name: string;
  expected_step: 'CLOSING' | 'RECONCILING' | 'SETTLING' | 'CLOSED';
  reminder_no: number;
  reminders_before_escalation: number;
  created_at: string;
  read_at: string | null;
}

export interface StaffNotificationPage {
  data: StaffNotification[];
  next_cursor: string | null;
  has_more: boolean;
}

export interface NotificationListRequest {
  limit: number;
  after: { at: string; id: string } | null;
}

/** `limit` 1 à 200 (400 sinon, 50 par défaut) ; curseur opaque (422 si illisible). */
export function parseNotificationList(query: {
  cursor?: string;
  limit?: string;
}): NotificationListRequest {
  let limit = 50;
  if (query.limit !== undefined && query.limit !== '') {
    limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200)
      throw invalid('limit : entier de 1 à 200 attendu.');
  }
  let after: NotificationListRequest['after'] = null;
  if (query.cursor !== undefined && query.cursor !== '') {
    try {
      const v = JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8')) as {
        t?: unknown;
        i?: unknown;
      };
      if (typeof v.t === 'string' && !Number.isNaN(Date.parse(v.t)) && isUuid(v.i))
        after = { at: v.t, id: v.i };
    } catch {
      // illisible : refusé ci-dessous
    }
    if (!after) throw unprocessable('cursor : curseur invalide.');
  }
  return { limit, after };
}

export const encodeNotificationCursor = (createdAt: string, id: string): string =>
  Buffer.from(JSON.stringify({ t: createdAt, i: id })).toString('base64url');
