'use client';
import type { ReactNode } from 'react';
import { AccessDenied } from '@/components/access-denied';
import { useStaff } from '@/lib/staff/staff-context';

/** Réserve une page ou une action nouvelle à l'organisateur (confort : l'API juge). */
export function OrganizerOnly({ children }: { children: ReactNode }) {
  const { roles } = useStaff();
  return roles.has('ORGANIZER_ADMIN') ? <>{children}</> : <AccessDenied />;
}
