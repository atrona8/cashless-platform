// Q-C (FR-026) : le poste du superviseur mène à la sortie de liste noire ; aucun écran dédié (C-007).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

// `can` est la réunion des rôles : aucun profil réel n'a `searchMedia` sans `requestMediaReinstatement` ici ;
// le droit retiré est donc simulé sur `useStaff`.
const denied = { ops: new Set<string>() };
jest.mock('@/lib/staff/staff-context', () => {
  const actual = jest.requireActual('@/lib/staff/staff-context');
  return {
    ...actual,
    useStaff: () => {
      const s = actual.useStaff();
      return { ...s, can: (op: string) => !denied.ops.has(op) && s.can(op) };
    },
  };
});

import { screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { SupervisionScreen } from '@/features/supervision/supervision-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const EVENT = 'eeeeeeee-0000-4000-8000-000000000001';
const page = { data: [], has_more: false, next_cursor: null };

beforeEach(() => {
  jest.clearAllMocks();
  (bffGet as jest.Mock).mockResolvedValue(page);
  denied.ops.clear();
});

const supervisor = {
  user_id: '22222222-2222-4222-8222-222222222222',
  display_name: 'Superviseur',
  operator_id: DEMO_OPERATOR_ID,
  assignments: [{ role: 'SUPERVISOR' as const, scope_type: 'EVENT' as const, scope_id: EVENT }],
};

describe('poste du superviseur : sortie de liste noire', () => {
  it('un lien mène à la recherche de bracelets (la fiche porte l’action)', async () => {
    renderWithShell(<SupervisionScreen />, { profile: supervisor });
    const link = await screen.findByRole('link', {
      name: 'Sortir un bracelet de la liste noire',
    });
    expect(link).toHaveAttribute('href', '/fr/search');
  });

  it('en anglais, et jamais d’écran ni de bouton dédié', async () => {
    const { container } = renderWithShell(<SupervisionScreen />, {
      profile: supervisor,
      locale: 'en',
    });
    expect(
      await screen.findByRole('link', { name: 'Take a wristband off the blacklist' }),
    ).toHaveAttribute('href', '/en/search');
    expect(screen.queryByRole('button')).toBeNull();
    for (const a of container.querySelectorAll('a'))
      expect(a.getAttribute('href')).not.toMatch(/blacklist/);
  });

  it('rôle qui cherche des bracelets sans pouvoir demander la réintégration : lien absent', async () => {
    denied.ops.add('requestMediaReinstatement');
    renderWithShell(<SupervisionScreen />, { profile: supervisor });
    expect(await screen.findByRole('link', { name: 'Rechercher un bracelet' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Sortir un bracelet de la liste noire' })).toBeNull();
  });
});
