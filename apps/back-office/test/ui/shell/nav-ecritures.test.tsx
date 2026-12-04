jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());

import { screen } from '@testing-library/react';
import { Shell } from '@/app/[locale]/(staff)/shell/shell';
import { OPERATION_ROLES } from '@/generated/operation-roles';
import frCommon from '@/i18n/common.fr.json';
import enCommon from '@/i18n/common.en.json';
import { NAV } from '@/lib/nav';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

type Role = 'PLATFORM_ADMIN' | 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' | 'SUPERVISOR' | 'CASHIER';
const ROLES: Role[] = [
  'PLATFORM_ADMIN',
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
  'SUPERVISOR',
  'CASHIER',
];
const NEW = ['media', 'config', 'psp'] as const;
/** Opération qui commande chaque entrée : fixée ici, pas relue de `NAV`, pour détecter une dérive. */
const OP = {
  media: 'listMedia',
  config: 'listOrganizerConfigVersions',
  psp: 'listPspConfigurations',
} as const;

beforeEach(() => {
  navigationSpies.pathname = '/fr/events';
  navigationSpies.search = '';
});

/** Rôles permis pour une entrée : union des rôles de ses opérations (carte `x-roles`). */
function allowedRoles(key: (typeof NEW)[number]): Set<string> {
  return new Set<string>(OPERATION_ROLES[OP[key]]);
}

describe('menus des écrans d écriture (media, config, psp)', () => {
  it('chaque entrée existe, avec son chemin et ses libellés FR et EN', () => {
    for (const key of NEW) {
      const e = NAV.find((n) => n.key === key);
      expect(e).toBeDefined();
      expect(e!.op).toBe(OP[key]);
      expect(e!.href('fr')).toBe(`/fr/${key}`);
      expect(e!.href('en')).toBe(`/en/${key}`);
      expect(frCommon[e!.labelKey as keyof typeof frCommon]).toBeTruthy();
      expect(enCommon[e!.labelKey as keyof typeof enCommon]).toBeTruthy();
    }
  });

  it.each([...ROLES.map((r) => [r] as const), [null] as const])(
    'rôle %s : chaque entrée apparaît exactement pour les rôles de ses opérations',
    (role) => {
      renderWithShell(<Shell>contenu</Shell>, { roles: role ? [role] : [] });
      for (const key of NEW) {
        const e = NAV.find((n) => n.key === key)!;
        const label = frCommon[e.labelKey as keyof typeof frCommon];
        const link = screen.queryByRole('link', { name: label });
        if (role && allowedRoles(key).has(role)) expect(link).toHaveAttribute('href', `/fr/${key}`);
        else expect(link).not.toBeInTheDocument();
      }
    },
  );

  it('configuration : la seule opération de l entrée couvre les trois niveaux (superensemble)', () => {
    const union = new Set([
      ...OPERATION_ROLES.listPlatformConfigVersions,
      ...OPERATION_ROLES.listOperatorConfigVersions,
      ...OPERATION_ROLES.listOrganizerConfigVersions,
    ]);
    expect(allowedRoles('config')).toEqual(union);
  });

  it('en anglais : libellés anglais', () => {
    renderWithShell(<Shell>contenu</Shell>, { roles: ['OPERATOR_ADMIN'], locale: 'en' });
    expect(screen.getByRole('link', { name: 'Wristbands' })).toHaveAttribute('href', '/en/media');
    expect(screen.getByRole('link', { name: 'Configuration' })).toHaveAttribute(
      'href',
      '/en/config',
    );
    expect(screen.getByRole('link', { name: 'Online payments' })).toHaveAttribute(
      'href',
      '/en/psp',
    );
  });
});
