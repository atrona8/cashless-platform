jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());

import { screen } from '@testing-library/react';
import { Shell } from '@/app/[locale]/(staff)/shell/shell';
import { OPERATION_ROLES } from '@/generated/operation-roles';
import frCommon from '@/i18n/common.fr.json';
import enCommon from '@/i18n/common.en.json';
import { NAV_LABEL_KEYS, SCREEN_MAP } from '@/lib/nav';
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
const NEW = [
  { key: 'media', id: 'BO-03' },
  { key: 'psp', id: 'BO-09' },
] as const;
/** Opération qui commande chaque entrée : fixée ici, pas relue de la carte, pour détecter une dérive. */
const OP = {
  media: 'listMedia',
  psp: 'listPspConfigurations',
} as const;
/** Profils où chaque entrée figure (carte des écrans) : un rôle voit l'entrée dans sa coque. */
const ROLE_PROFILE: Record<Role, string> = {
  PLATFORM_ADMIN: 'PLT',
  OPERATOR_ADMIN: 'OPE',
  ORGANIZER_ADMIN: 'ORG',
  SUPERVISOR: 'SUP',
  CASHIER: 'STAFF',
};

beforeEach(() => {
  navigationSpies.pathname = '/fr/events';
  navigationSpies.search = '';
});

const allowedRoles = (key: (typeof NEW)[number]['key']) =>
  new Set<string>(OPERATION_ROLES[OP[key]]);

describe('menus des écrans d’écriture (media, config, psp)', () => {
  it('chaque entrée existe, avec son chemin, son opération et ses libellés FR et EN', () => {
    for (const { key, id } of NEW) {
      const e = SCREEN_MAP.find((x) => x.id === id)!;
      expect(e.operations).toEqual([OP[key]]);
      expect(e.route).toBe(key === 'media' ? '/[locale]/media' : `/[locale]/${key}`);
      const labelKey = NAV_LABEL_KEYS[id]!;
      expect(frCommon[labelKey as keyof typeof frCommon]).toBeTruthy();
      expect(enCommon[labelKey as keyof typeof enCommon]).toBeTruthy();
    }
  });

  it.each(ROLES.map((r) => [r] as const))(
    'rôle %s : lien actif seulement si le rôle est dans x-roles, sinon entrée grisée ou absente',
    (role) => {
      renderWithShell(<Shell>contenu</Shell>, { roles: [role] });
      for (const { key, id } of NEW) {
        const label = frCommon[NAV_LABEL_KEYS[id] as keyof typeof frCommon];
        const link = screen.queryByRole('link', { name: label });
        const inProfile = SCREEN_MAP.find((x) => x.id === id)!.nav!.profiles.includes(
          ROLE_PROFILE[role] as never,
        );
        if (allowedRoles(key).has(role) && inProfile) {
          expect(link).toHaveAttribute('href', `/fr/${key}`);
        } else {
          expect(link).not.toBeInTheDocument();
        }
      }
    },
  );

  it('aucun rôle : aucun lien de menu métier, et pas de plantage', () => {
    renderWithShell(<Shell>contenu</Shell>, { roles: [] });
    expect(screen.queryByRole('link', { name: 'Bracelets' })).not.toBeInTheDocument();
    expect(screen.getByText('contenu')).toBeInTheDocument();
  });

  it('en anglais : libellés anglais', () => {
    renderWithShell(<Shell>contenu</Shell>, { roles: ['OPERATOR_ADMIN'], locale: 'en' });
    expect(screen.getByRole('link', { name: 'Wristbands' })).toHaveAttribute('href', '/en/media');
    // Mission AU : `/config` (BO-06) est fondu dans les réglages de chaque rôle, sans entrée de menu.
    expect(screen.queryByRole('link', { name: 'Configuration' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Operator settings' })).toHaveAttribute(
      'href',
      '/en/operator-settings',
    );
    expect(screen.getByRole('link', { name: 'Online payments' })).toHaveAttribute(
      'href',
      '/en/psp',
    );
  });
});
