/**
 * Aide de test des écrans (WP06 à WP08 l'utilisent telle quelle).
 *
 *   import { renderWithShell } from '../support/render';
 *   jest.mock('@/lib/api/bff-client');          // simule le relais ; jamais de réseau
 *   renderWithShell(<MonEcran />, { roles: ['SUPERVISOR'], locale: 'en' });
 *
 * `renderWithShell(ui, { locale = 'fr', roles = ['ORGANIZER_ADMIN'], operatorId, profile })` enveloppe `ui` dans :
 *   - `LocaleProvider` (langue donnée) ;
 *   - un `QueryClientProvider` neuf, sans nouvel essai (`retry: false`) ;
 *   - `TestStaffProvider` (de `staff-context.tsx`) : fournit `useStaff()` depuis un profil donné, SANS appel
 *     réseau ni simulation de `bffGet` ; `profile` complet prime sur `roles` et `operatorId`.
 * Navigation : si l'écran lit `useRouter`, `usePathname`, `useSearchParams` ou `notFound`, le fichier de test
 * ajoute en haut (fichier voisin `navigation.ts`, séparé pour éviter une dépendance circulaire) :
 *   jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
 *   import { navigationSpies } from '../support/navigation';   // replace/push/refresh, pathname, search
 *
 * Rend aussi `{ queryClient, onForbidden }` (espion de `onForbidden`) en plus du résultat de Testing Library.
 */
import type { ReactElement, ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LocaleProvider, type Locale } from '@/lib/i18n';
import { TestStaffProvider } from '@/lib/staff/staff-context';
import type { StaffProfile } from '@/lib/api/types';

export interface ShellOptions {
  locale?: Locale;
  roles?: readonly StaffProfile['assignments'][number]['role'][];
  operatorId?: string | null;
  profile?: StaffProfile;
}

export const DEMO_OPERATOR_ID = '11111111-1111-4111-8111-111111111111';

export function makeProfile(
  roles: ShellOptions['roles'] = ['ORGANIZER_ADMIN'],
  operatorId: string | null = DEMO_OPERATOR_ID,
): StaffProfile {
  return {
    user_id: '22222222-2222-4222-8222-222222222222',
    display_name: 'Personne de test',
    operator_id: operatorId,
    assignments: roles.map((role) => ({ role, scope_type: 'OPERATOR', scope_id: operatorId })),
  };
}

export function renderWithShell(
  ui: ReactElement,
  { locale = 'fr', roles, operatorId, profile }: ShellOptions = {},
): RenderResult & { queryClient: QueryClient; onForbidden: jest.Mock } {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onForbidden = jest.fn();
  const staff = profile ?? makeProfile(roles, operatorId);
  const wrap = (node: ReactNode) => (
    <LocaleProvider locale={locale}>
      <QueryClientProvider client={queryClient}>
        <TestStaffProvider profile={staff} onForbidden={onForbidden}>
          {node}
        </TestStaffProvider>
      </QueryClientProvider>
    </LocaleProvider>
  );
  const result = render(wrap(ui));
  // `rerender` garde les fournisseurs.
  const rerender = (node: ReactNode) => result.rerender(wrap(node));
  return { ...result, rerender, queryClient, onForbidden };
}
