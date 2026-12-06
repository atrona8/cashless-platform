'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCommonT, useLocale } from '@/lib/i18n';
import {
  SPACE_STORAGE_KEY,
  buildNav,
  pickSpace,
  spacesOf,
  type NavItem,
  type Profile,
  type Space,
} from '@/lib/nav';
import { useStaff } from '@/lib/staff/staff-context';

interface ShellValue {
  spaces: Space[];
  space: Space | undefined;
  chooseSpace(key: string): void;
  eventName: string | undefined;
  setEventName(name: string | undefined): void;
}

const ShellContext = createContext<ShellValue | null>(null);

function readStored(): string | null {
  try {
    return window.sessionStorage.getItem(SPACE_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Espace choisi (affichage seulement : les droits `can(op)` ne dépendent pas de lui) et nom de l'événement. */
export function ShellProvider({ children }: { children: ReactNode }) {
  const { profile } = useStaff();
  const spaces = useMemo(() => spacesOf(profile.assignments), [profile.assignments]);
  const [storedKey, setStoredKey] = useState<string | null>(null);
  const [eventName, setEventName] = useState<string | undefined>(undefined);

  // Lecture après l'hydratation, pour ne pas créer d'écart avec le rendu du serveur.
  useEffect(() => setStoredKey(readStored()), []);

  const space = pickSpace(spaces, storedKey);
  const chooseSpace = useCallback((key: string) => {
    setStoredKey(key);
    try {
      window.sessionStorage.setItem(SPACE_STORAGE_KEY, key); // la clé seulement
    } catch {
      /* stockage indisponible : le choix reste en mémoire */
    }
  }, []);

  const value = useMemo(
    () => ({ spaces, space, chooseSpace, eventName, setEventName }),
    [spaces, space, chooseSpace, eventName],
  );
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

/** Hors de `ShellProvider` (écran rendu seul dans un test), le premier espace sert de coque. */
export function useShell(): ShellValue {
  const value = useContext(ShellContext);
  const { profile } = useStaff();
  const spaces = useMemo(() => spacesOf(profile.assignments), [profile.assignments]);
  if (value) return value;
  return {
    spaces,
    space: spaces[0],
    chooseSpace: () => undefined,
    eventName: undefined,
    setEventName: () => undefined,
  };
}

/** Barre latérale du profil de l'espace choisi, calculée depuis la carte des écrans et `can`. */
export function useNavItems(profileOverride?: Profile): NavItem[] {
  const t = useCommonT();
  const locale = useLocale();
  const pathname = usePathname() ?? `/${locale}`;
  const search = useSearchParams()?.toString() ?? '';
  const { can } = useStaff();
  const { space } = useShell();
  const profile = profileOverride ?? space?.profile;
  return useMemo(
    () => (profile ? buildNav(profile, can, pathname, locale, t, search) : []),
    [profile, can, pathname, locale, t, search],
  );
}
