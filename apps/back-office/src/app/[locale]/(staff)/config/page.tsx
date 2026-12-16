'use client';
import { AccessDenied } from '@/components/access-denied';
import { RoleHomeRedirect, SETTINGS_ROUTE } from '@/features/operator-dashboard/role-home';

// Ancien BO-06 : mène aux réglages du profil actif (PLT-05, OPE-07, ORG-01 puis ORG-04).
export default function ConfigPage() {
  return <RoleHomeRedirect routes={SETTINGS_ROUTE} fallback={<AccessDenied />} />;
}
