jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { AccountScreen, accountConsoleUrl } from '@/features/account/account-screen';
import type { StaffProfile } from '@/lib/api/types';
import { renderWithShell } from '../support/render';

const ISSUER = 'https://id.example.test/realms/cashless';
/** Texte coupé par le nom d'un objet (`ObjectLabel`) : le span qui porte le texte entier. */
const spanWith = (text: string) => (_: string, el: Element | null) =>
  el?.tagName === 'SPAN' && el.textContent === text;
const OP = '11111111-1111-4111-8111-111111111111';
const EV = '33333333-3333-4333-8333-333333333333';
const MC = '44444444-4444-4444-8444-444444444444';

const base = { user_id: '22222222-2222-4222-8222-222222222222' };
const plateforme: StaffProfile = {
  ...base,
  display_name: 'Awa Plateforme',
  operator_id: null,
  assignments: [{ role: 'PLATFORM_ADMIN', scope_type: 'PLATFORM', scope_id: null }],
};
const prestataire: StaffProfile = {
  ...base,
  display_name: 'Moussa Prestataire',
  operator_id: OP,
  assignments: [
    { role: 'OPERATOR_ADMIN', scope_type: 'OPERATOR', scope_id: OP },
    { role: 'MERCHANT_ADMIN', scope_type: 'MERCHANT', scope_id: MC },
  ],
};
const superviseur: StaffProfile = {
  ...base,
  display_name: 'Fatou Superviseur',
  operator_id: OP,
  assignments: [{ role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: EV }],
};

beforeEach(() => jest.clearAllMocks());

describe('Mon compte', () => {
  it('plateforme : nom, rôle, périmètre, aucun appel', () => {
    const r = renderWithShell(<AccountScreen issuer={ISSUER} />, { profile: plateforme });
    expect(screen.getByText('Awa Plateforme')).toBeInTheDocument();
    expect(screen.getByText('Plateforme')).toBeInTheDocument();
    expect(screen.getByText('Administrateur plateforme')).toBeInTheDocument();
    expect(bffGet).not.toHaveBeenCalled();
    expect(bffPost).not.toHaveBeenCalled();
    expect(r.container.querySelector('[style]')).toBeNull();
    expect(r.container.querySelectorAll('input:not([type=radio])')).toHaveLength(0);
  });

  it('prestataire : rôles et périmètres avec identifiant court', () => {
    renderWithShell(<AccountScreen issuer={ISSUER} />, { profile: prestataire });
    expect(screen.getByText('Moussa Prestataire')).toBeInTheDocument();
    expect(screen.getByText('Administrateur prestataire')).toBeInTheDocument();
    expect(screen.getByText(spanWith('prestataire 11111111'))).toBeInTheDocument();
    expect(screen.getByText('Administrateur commerçant')).toBeInTheDocument();
    expect(screen.getByText(spanWith('commerçant 44444444'))).toBeInTheDocument();
  });

  it('superviseur, en anglais', () => {
    renderWithShell(<AccountScreen issuer={ISSUER} />, { profile: superviseur, locale: 'en' });
    expect(screen.getByText('My account')).toBeInTheDocument();
    expect(screen.getByText('Supervisor')).toBeInTheDocument();
    expect(screen.getByText(spanWith('event 33333333'))).toBeInTheDocument();
  });

  it('le lien de la console est construit depuis l émetteur donné, en nouvel onglet', () => {
    renderWithShell(<AccountScreen issuer={`${ISSUER}/`} />, { profile: superviseur });
    const link = screen.getByRole('link', { name: /console/i });
    expect(link).toHaveAttribute('href', `${ISSUER}/account`);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(accountConsoleUrl(ISSUER)).toBe(`${ISSUER}/account`);
  });
});
