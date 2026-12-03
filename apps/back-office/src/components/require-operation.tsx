'use client';
import type { ReactNode } from 'react';
import type { OperationId } from '@/generated/operation-roles';
import { AccessDenied } from '@/components/access-denied';
import { useStaff } from '@/lib/staff/staff-context';

/** Masque l'écran si `x-roles` n'admet pas l'opération (confort : l'API juge). */
export function RequireOperation({ op, children }: { op: OperationId; children: ReactNode }) {
  const { can } = useStaff();
  return can(op) ? <>{children}</> : <AccessDenied />;
}
