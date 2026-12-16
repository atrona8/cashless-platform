'use client';
import { RoleHomeRedirect } from '@/features/operator-dashboard/role-home';
import { Dashboard } from './shell/dashboard';

// BO-01 n'a plus de contenu propre : `/[locale]` mène à l'accueil du profil actif (PLT-01, OPE-01, ORG-01,
// SUP-01, MCH-01). Le tableau des accès rapides ne reste que pour un profil sans accueil (terrain).
export default function HomePage() {
  return <RoleHomeRedirect fallback={<Dashboard />} />;
}
