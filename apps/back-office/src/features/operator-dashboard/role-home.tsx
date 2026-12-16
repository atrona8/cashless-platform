'use client';
// Accueil par rôle (FR-005) : `/[locale]` et l'ancien `/config` n'ont plus de contenu propre ; ils mènent à
// l'écran du profil actif. Aucun droit jugé ici : le profil vient de l'espace choisi (affichage), l'API juge.
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useCommonT, useLocale } from '@/lib/i18n';
import { SPACE_STORAGE_KEY, pickSpace, spacesOf, type Profile } from '@/lib/nav';
import { useStaff } from '@/lib/staff/staff-context';

/** Accueil de chaque profil : PLT-01, OPE-01, ORG-01, SUP-01, MCH-01 (le profil de terrain n'en a pas). */
export const HOME_ROUTE: Readonly<Partial<Record<Profile, string>>> = {
  PLT: '/platform',
  OPE: '/dashboard',
  ORG: '/events',
  SUP: '/supervision',
  MCH: '/merchant',
};

/** Écran des réglages de chaque profil : PLT-05, OPE-07, ORG-01 (puis Réglages de l'événement : ORG-04). */
export const SETTINGS_ROUTE: Readonly<Partial<Record<Profile, string>>> = {
  PLT: '/jurisdictions',
  OPE: '/operator-settings',
  ORG: '/events',
};

function storedSpaceKey(): string | null {
  try {
    return window.sessionStorage.getItem(SPACE_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Remplace l'adresse par l'écran du profil actif (`replace`, sans entrée d'historique). Sans écran pour ce profil,
 * rend `fallback` : rien n'est perdu pour les profils sans accueil propre.
 */
export function RoleHomeRedirect({
  routes = HOME_ROUTE,
  fallback = null,
}: {
  routes?: Readonly<Partial<Record<Profile, string>>>;
  fallback?: ReactNode;
}) {
  const tc = useCommonT();
  const locale = useLocale();
  const router = useRouter();
  const { profile } = useStaff();
  const [none, setNone] = useState(false);
  useEffect(() => {
    // Lecture après l'hydratation, comme la coque : la clé de l'espace choisi n'existe pas côté serveur.
    const space = pickSpace(spacesOf(profile.assignments), storedSpaceKey());
    const target = space ? routes[space.profile] : undefined;
    if (target) router.replace(`/${locale}${target}`);
    else setNone(true);
  }, [profile.assignments, routes, locale, router]);
  if (none) return <>{fallback}</>;
  return <p className="text-sm text-ink2">{tc('loading')}</p>;
}
