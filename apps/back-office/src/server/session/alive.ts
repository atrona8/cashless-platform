// Sécurité : règle de vie d'une session (inactivité ET durée absolue de 12 h), partagée par les deux magasins.
import { SESSION_ABSOLUTE_HOURS } from '../config';

export const SESSION_ABSOLUTE_MS = SESSION_ABSOLUTE_HOURS * 3_600_000;

export function isSessionAlive(
  s: { createdAt: number; lastSeenAt: number },
  now: number,
  idleMinutes: number,
): boolean {
  return now - s.createdAt < SESSION_ABSOLUTE_MS && now - s.lastSeenAt < idleMinutes * 60_000;
}
