/**
 * Simulation de `next/navigation` pour les tests d'écrans (voir l'en-tête de `render.tsx`).
 * `navigationSpies.pathname` / `.search` règlent `usePathname` / `useSearchParams` ; remettre à zéro dans un
 * `beforeEach` (`jest.clearAllMocks()` suffit pour les espions).
 */
export const navigationSpies = {
  replace: jest.fn(),
  push: jest.fn(),
  refresh: jest.fn(),
  pathname: '/fr',
  search: '',
};

export function navigationMock() {
  return {
    useRouter: () => ({
      replace: navigationSpies.replace,
      push: navigationSpies.push,
      refresh: navigationSpies.refresh,
    }),
    usePathname: () => navigationSpies.pathname,
    useSearchParams: () => new URLSearchParams(navigationSpies.search),
    notFound: () => {
      throw new Error('NEXT_NOT_FOUND');
    },
  };
}
