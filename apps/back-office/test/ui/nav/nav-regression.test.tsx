jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());

import { within } from '@testing-library/react';
import { Shell } from '@/app/[locale]/(staff)/shell/shell';
import { OPERATION_ROLES, type OperationId } from '@/generated/operation-roles';
import { buildNav, spacesOf } from '@/lib/nav';
import { canCall } from '@/lib/roles';
import { navigationSpies } from '../support/navigation';
import { makeProfile, renderWithShell } from '../support/render';

/**
 * FR-004 (ratchet) : liste de l'ancienne barre (`lib/nav.ts` des missions 14 et 14b), figée en dur ici :
 * clé, route, opération. Une route de cette liste visible pour un rôle reste un lien actif de la coque.
 */
// Mission AU (FR-005) : `/config` est fondu dans PLT-05, OPE-07 et ORG-04 ; sa route redirige et n'a plus
// d'entrée de menu (décision du porteur du 15/12/2026), donc elle sort de cette liste.
const OLD_NAV: ReadonlyArray<{ key: string; route: string; op: OperationId }> = [
  { key: 'events', route: '/events', op: 'listEvents' },
  { key: 'anomalies', route: '/anomalies', op: 'listAnomalies' },
  { key: 'search', route: '/search', op: 'searchMedia' },
  { key: 'devices', route: '/devices', op: 'listDevices' },
  { key: 'phoneModels', route: '/phone-models', op: 'listPhoneModels' },
  { key: 'approvals', route: '/approvals', op: 'listApprovalRequests' },
  { key: 'media', route: '/media', op: 'listMedia' },
  { key: 'psp', route: '/psp', op: 'listPspConfigurations' },
];
type Role = 'PLATFORM_ADMIN' | 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' | 'SUPERVISOR' | 'CASHIER';
const ROLES: Role[] = [
  'PLATFORM_ADMIN',
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
  'SUPERVISOR',
  'CASHIER',
];
const visibleBefore = (role: string) =>
  OLD_NAV.filter((e) => (OPERATION_ROLES[e.op] as readonly string[]).includes(role));

/** Chaque route visible avant est un lien (pas une entrée grisée) dans la barre latérale rendue. */
function reachableLinks(nav: HTMLElement, routes: readonly string[]): string[] {
  const hrefs = within(nav)
    .queryAllByRole('link')
    .map((a) => a.getAttribute('href'));
  return routes.filter((r) => !hrefs.includes(`/fr${r}`));
}

beforeEach(() => {
  navigationSpies.pathname = '/fr';
  navigationSpies.search = '';
});

describe('FR-004 : aucune route de l’ancienne barre n’est perdue', () => {
  it.each(ROLES)('rôle %s : la coque rendue garde un lien actif vers chaque route', (role) => {
    const { container } = renderWithShell(<Shell>x</Shell>, { roles: [role] });
    const nav = container.querySelector('aside nav') as HTMLElement;
    const wanted = visibleBefore(role).map((e) => e.route);
    expect(reachableLinks(nav, wanted)).toEqual([]);
  });

  it('plusieurs rôles : chaque route est un lien dans au moins un espace de la personne', () => {
    const roles = ['ORGANIZER_ADMIN', 'SUPERVISOR', 'CASHIER'] as const;
    const spaces = spacesOf(makeProfile(roles).assignments);
    expect(spaces.length).toBeGreaterThan(1);
    const can = (op: OperationId) => canCall(new Set(roles), op);
    const linked = new Set(
      spaces.flatMap((s) =>
        buildNav(s.profile, can, '/fr', 'fr', (k) => k)
          .filter((i) => i.href !== null)
          .map((i) => i.href),
      ),
    );
    for (const e of OLD_NAV.filter((e) => roles.some((r) => canCall(new Set([r]), e.op)))) {
      expect(linked).toContain(`/fr${e.route}`);
    }
  });

  it('la liste figée ne vise que des opérations du contrat', () => {
    for (const e of OLD_NAV) expect(OPERATION_ROLES[e.op]).toBeDefined();
    expect(OLD_NAV).toHaveLength(8);
  });

  it('contrôle positif : griser une de ces entrées fait échouer la vérification', () => {
    const { container } = renderWithShell(<Shell>x</Shell>, { roles: ['ORGANIZER_ADMIN'] });
    const nav = container.querySelector('aside nav') as HTMLElement;
    const wanted = visibleBefore('ORGANIZER_ADMIN').map((e) => e.route);
    expect(reachableLinks(nav, wanted)).toEqual([]);
    // On remplace le lien des anomalies par une entrée grisée, comme le ferait un état `soon`.
    const link = nav.querySelector('a[href="/fr/anomalies"]') as HTMLElement;
    const span = document.createElement('span');
    span.setAttribute('aria-disabled', 'true');
    span.textContent = link.textContent;
    link.replaceWith(span);
    expect(reachableLinks(nav, wanted)).toEqual(['/anomalies']);
  });
});
